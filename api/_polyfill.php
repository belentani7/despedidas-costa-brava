<?php
/**
 * Compatibilidad sin mbstring.
 * Algunos hostings compartidos no tienen la extensión mbstring activada. En
 * lugar de fallar en producción, se ofrecen equivalentes con preg_* (que sí
 * está siempre presente y trabaja en UTF-8 con el modificador /u).
 */

declare(strict_types=1);

if (!function_exists('mb_strlen')) {
    function mb_strlen(string $text, ?string $encoding = null): int
    {
        $chars = preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY);
        return is_array($chars) ? count($chars) : strlen($text);
    }
}

if (!function_exists('mb_substr')) {
    function mb_substr(string $text, int $start, ?int $length = null, ?string $encoding = null): string
    {
        $chars = preg_split('//u', $text, -1, PREG_SPLIT_NO_EMPTY);
        if (!is_array($chars)) {
            return $length === null ? substr($text, $start) : substr($text, $start, $length);
        }
        $slice = $length === null ? array_slice($chars, $start) : array_slice($chars, $start, $length);
        return implode('', $slice);
    }
}

if (!function_exists('mb_strtolower')) {
    function mb_strtolower(string $text, ?string $encoding = null): string
    {
        return strtolower($text);
    }
}
/**
 * POST HTTP con cURL si existe y, si no, con el envoltorio de flujos.
 * Devuelve ['status'=>int,'body'=>string] o null si no hubo respuesta.
 */
function http_post(string $url, array $headers, string $payload, int $timeout): ?array
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_POSTFIELDS => $payload,
        ]);
        $body = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return is_string($body) ? ['status' => $status, 'body' => $body] : null;
    }

    if (!filter_var(ini_get('allow_url_fopen'), FILTER_VALIDATE_BOOLEAN)) {
        return null;
    }

    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => implode("\r\n", $headers),
            'content' => $payload,
            'timeout' => $timeout,
            'ignore_errors' => true,
        ],
    ]);

    $body = @file_get_contents($url, false, $context);
    if (!is_string($body)) {
        return null;
    }

    $status = 0;
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
        $status = (int) $m[1];
    }

    return ['status' => $status, 'body' => $body];
}
