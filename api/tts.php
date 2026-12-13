<?php
/**
 * Voz neuronal del asistente — Bluesail Costa Brava
 *
 * Devuelve audio (MP3) por POST { text, lang }. Un voice id por idioma.
 * Nunca se usa la voz del sistema: si no hay proveedor configurado responde
 * 501 y el navegador cae a su propia selección de voces, que descarta las de
 * Microsoft por calidad.
 *
 * Variables de entorno (panel del hosting, nunca en el repositorio):
 *   TTS_PROVIDER   elevenlabs | google | openai
 *   TTS_API_KEY    clave del proveedor
 *   TTS_MODEL      opcional (por defecto eleven_multilingual_v2 / gpt-4o-mini-tts)
 *   TTS_VOICES     JSON {"es":"voiceId","ca":"...","en":"...", ...}
 *
 * Ejemplo TTS_VOICES:
 *   {"es":"Xb7hH8MSUJpSbSDYk0k2","ca":"Xb7hH8MSUJpSbSDYk0k2","en":"...","fr":"...",
 *    "de":"...","nl":"...","it":"...","pt":"...","pl":"...","ru":"...","sv":"..."}
 */

declare(strict_types=1);

require_once __DIR__ . '/_polyfill.php';

const MAX_TEXT = 600;
const RATE_LIMIT = 40;
const RATE_WINDOW = 600;
const TIMEOUT = 20;

const LANGS = ['es', 'ca', 'en', 'fr', 'de', 'nl', 'it', 'pt', 'pl', 'ru', 'sv'];

/* Voz de respaldo por idioma si TTS_VOICES no define una concreta.
   Son identificadores públicos de voces multilingües; se sustituyen por los
   del proveedor contratado. */
const DEFAULT_GOOGLE_VOICES = [
    'es' => 'es-ES-Neural2-F', 'ca' => 'ca-ES-Standard-A', 'en' => 'en-GB-Neural2-A',
    'fr' => 'fr-FR-Neural2-A', 'de' => 'de-DE-Neural2-A', 'nl' => 'nl-NL-Neural2-A',
    'it' => 'it-IT-Neural2-A', 'pt' => 'pt-PT-Neural2-A', 'pl' => 'pl-PL-Standard-A',
    'ru' => 'ru-RU-Standard-A', 'sv' => 'sv-SE-Standard-A',
];

function jsonOut(array $payload, int $status): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function clientIp(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

function rateLimited(): bool
{
    $bucket = sys_get_temp_dir() . '/bstts-' . sha1(clientIp()) . '.json';
    $now = time();
    $hits = [];
    if (is_file($bucket)) {
        $raw = json_decode((string) file_get_contents($bucket), true);
        if (is_array($raw)) {
            $hits = array_values(array_filter($raw, static fn($t) => is_int($t) && $t > $now - RATE_WINDOW));
        }
    }
    if (count($hits) >= RATE_LIMIT) {
        return true;
    }
    $hits[] = $now;
    @file_put_contents($bucket, json_encode($hits), LOCK_EX);
    return false;
}

function env(string $name): string
{
    $value = getenv($name);
    return is_string($value) ? trim($value) : '';
}

function voices(): array
{
    $raw = env('TTS_VOICES');
    if ($raw === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

header('Access-Control-Allow-Origin: same-origin');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    jsonOut(['error' => 'method_not_allowed'], 405);
}

$provider = env('TTS_PROVIDER');
$apiKey = env('TTS_API_KEY');

if ($provider === '' || $apiKey === '') {
    jsonOut(['error' => 'not_configured', 'detail' => 'Sin proveedor de voz configurado.'], 501);
}

if (rateLimited()) {
    jsonOut(['error' => 'rate_limited'], 429);
}

$body = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($body)) {
    jsonOut(['error' => 'bad_json'], 400);
}

$text = trim((string) ($body['text'] ?? ''));
$lang = (string) ($body['lang'] ?? 'es');

if ($text === '') {
    jsonOut(['error' => 'empty_text'], 400);
}
if (!in_array($lang, LANGS, true)) {
    $lang = 'es';
}

$text = mb_substr($text, 0, MAX_TEXT, 'UTF-8');
$voiceMap = voices();
$voice = (string) ($voiceMap[$lang] ?? '');

$ch = null;

if ($provider === 'elevenlabs') {
    if ($voice === '') {
        jsonOut(['error' => 'missing_voice', 'detail' => 'TTS_VOICES no define voz para ' . $lang], 501);
    }
    $model = env('TTS_MODEL') !== '' ? env('TTS_MODEL') : 'eleven_multilingual_v2';
    $ch = curl_init('https://api.elevenlabs.io/v1/text-to-speech/' . rawurlencode($voice));
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => TIMEOUT,
        CURLOPT_HTTPHEADER => [
            'xi-api-key: ' . $apiKey,
            'Content-Type: application/json',
            'Accept: audio/mpeg',
        ],
        CURLOPT_POSTFIELDS => json_encode([
            'text' => $text,
            'model_id' => $model,
            'voice_settings' => ['stability' => 0.45, 'similarity_boost' => 0.75, 'style' => 0.2, 'use_speaker_boost' => true],
        ], JSON_UNESCAPED_UNICODE),
    ]);
} elseif ($provider === 'google') {
    $name = $voice !== '' ? $voice : (DEFAULT_GOOGLE_VOICES[$lang] ?? DEFAULT_GOOGLE_VOICES['es']);
    $languageCode = substr($name, 0, 5);
    $ch = curl_init('https://texttospeech.googleapis.com/v1/text:synthesize?key=' . rawurlencode($apiKey));
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => TIMEOUT,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'input' => ['text' => $text],
            'voice' => ['languageCode' => $languageCode, 'name' => $name],
            'audioConfig' => ['audioEncoding' => 'MP3', 'speakingRate' => 0.98, 'pitch' => 0],
        ], JSON_UNESCAPED_UNICODE),
    ]);
} elseif ($provider === 'openai') {
    $model = env('TTS_MODEL') !== '' ? env('TTS_MODEL') : 'gpt-4o-mini-tts';
    $voiceName = $voice !== '' ? $voice : 'alloy';
    $ch = curl_init('https://api.openai.com/v1/audio/speech');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => TIMEOUT,
        CURLOPT_HTTPHEADER => [
            'Authorization: Bearer ' . $apiKey,
            'Content-Type: application/json',
        ],
        CURLOPT_POSTFIELDS => json_encode([
            'model' => $model,
            'voice' => $voiceName,
            'input' => $text,
            'response_format' => 'mp3',
        ], JSON_UNESCAPED_UNICODE),
    ]);
} else {
    jsonOut(['error' => 'unknown_provider', 'detail' => $provider], 501);
}

$raw = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if (!is_string($raw) || $status !== 200 || $raw === '') {
    jsonOut(['error' => 'upstream_failed', 'status' => $status], 502);
}

/* Google devuelve el MP3 en base64 dentro del JSON. */
if ($provider === 'google') {
    $decoded = json_decode($raw, true);
    $audio = base64_decode((string) ($decoded['audioContent'] ?? ''), true);
    if (!is_string($audio) || $audio === '') {
        jsonOut(['error' => 'upstream_empty'], 502);
    }
    $raw = $audio;
}

header('Content-Type: audio/mpeg');
header('Content-Length: ' . strlen($raw));
header('Cache-Control: private, max-age=300');
echo $raw;
