/* ==========================================================================
   Traducción de locales con NVIDIA NIM
   Traduce el locale español clave por clave, valida la estructura y no toca
   nunca los campos que no deben traducirse (ids, precios, URLs, emails).

   Uso:
     node scripts/translate-locales.cjs --langs fr,it,nl,pt,pl,ru,sv
     node scripts/translate-locales.cjs --langs ca,en,de --keys assistant
     node scripts/translate-locales.cjs --langs fr --dry

   Requiere NVIDIA_API_KEY en el entorno. No escribe nunca la clave.
   ========================================================================== */

const fs = require('node:fs');
const path = require('node:path');

const LOCALES = path.join(__dirname, '..', 'src', 'locales');
const SOURCE = 'es';
const ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';
const MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';

/* Campos que jamás se traducen: identificadores, importes, contacto y URLs. */
const FROZEN = new Set([
  'id', 'url', 'email', 'cif', 'whatsapp', 'phone', 'phoneAlt', 'companyId',
  'flowId', 'scriptUrl', 'code', 'anchor', 'slug',
]);

/* Importes y monedas viajan intactos aunque la clave no esté en FROZEN. */
const MONEY = /^[\d.,\s]+\s*(€|EUR|RUB|руб\.?)?$/;

const LANG_NAMES = {
  ca: 'Catalan', en: 'English', fr: 'French', de: 'German', nl: 'Dutch',
  it: 'Italian', pt: 'Portuguese', pl: 'Polish', ru: 'Russian', sv: 'Swedish',
  es: 'Spanish',
};

const args = process.argv.slice(2);
const flag = (name, fallback = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const LANGS = (flag('langs') || 'fr,it,nl,pt,pl,ru,sv').split(',').map(s => s.trim()).filter(Boolean);
const ONLY_KEYS = flag('keys') ? flag('keys').split(',').map(s => s.trim()) : null;
const DRY = args.includes('--dry');

const apiKey = process.env.NVIDIA_API_KEY;
if (!apiKey) {
  console.error('Falta NVIDIA_API_KEY en el entorno.');
  process.exit(1);
}

const source = JSON.parse(fs.readFileSync(path.join(LOCALES, `${SOURCE}.json`), 'utf8'));

function sameShape(a, b, trail = '') {
  const problems = [];
  if (Array.isArray(a)) {
    if (!Array.isArray(b)) return [`${trail}: se esperaba array`];
    if (a.length !== b.length) problems.push(`${trail}: ${a.length} elementos vs ${b.length}`);
    a.forEach((item, i) => problems.push(...sameShape(item, b[i], `${trail}[${i}]`)));
    return problems;
  }
  if (a && typeof a === 'object') {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return [`${trail}: se esperaba objeto`];
    for (const key of Object.keys(a)) {
      if (!(key in b)) problems.push(`${trail}.${key}: falta`);
      else problems.push(...sameShape(a[key], b[key], `${trail}.${key}`));
    }
    for (const key of Object.keys(b)) {
      if (!(key in a)) problems.push(`${trail}.${key}: sobra`);
    }
    return problems;
  }
  if (typeof a === 'string' && typeof b !== 'string') return [`${trail}: se esperaba texto`];
  if (typeof a === 'string' && MONEY.test(a.trim()) && a !== b) {
    return [`${trail}: importe alterado`];
  }
  return problems;
}

/* Los datos que no se traducen deben llegar intactos. */
function frozenDrift(node, translated, trail = '', key = '') {
  if (FROZEN.has(key)) {
    if (JSON.stringify(node) !== JSON.stringify(translated)) {
      return [`${trail}: campo protegido alterado`];
    }
    return [];
  }
  if (Array.isArray(node)) {
    return node.flatMap((item, i) => frozenDrift(item, translated?.[i] ?? null, `${trail}[${i}]`));
  }
  if (node && typeof node === 'object') {
    return Object.keys(node).flatMap(k => frozenDrift(node[k], translated?.[k] ?? null, `${trail}.${k}`, k));
  }
  return [];
}

/* El modelo a veces añade comentarios tras el JSON: se toma el primer objeto
   equilibrado y se ignora el resto. */
function extractJson(text) {
  const start = text.indexOf('{');
  if (start < 0) throw new Error('sin JSON en la respuesta');
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  throw new Error('JSON incompleto');
}

/* Repara una traducción cuyo árbol no coincide: conserva las hojas traducidas
   y deja el original donde el modelo renombró u omitió claves. Los importes
   mantienen siempre el formato con el que los publica el negocio. */
function repair(node, translated) {
  if (Array.isArray(node)) {
    if (!Array.isArray(translated)) return node;
    return node.map((item, i) => repair(item, translated[i]));
  }
  if (node && typeof node === 'object') {
    if (!translated || typeof translated !== 'object') return node;
    const out = {};
    for (const key of Object.keys(node)) {
      out[key] = key in translated ? repair(node[key], translated[key]) : node[key];
    }
    return out;
  }
  if (typeof node === 'string' && MONEY.test(node.trim())) return node;
  return typeof translated === 'string' ? translated : node;
}

/* Los modelos a veces dejan una coma final o un salto suelto: se limpia antes
   de darse por vencido, en lugar de descartar la traducción entera. */
function lenientParse(text) {
  try {
    return JSON.parse(text);
  } catch (first) {
    const cleaned = text
      .replace(/,\s*([}\]])/g, '$1')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ');
    try {
      return JSON.parse(cleaned);
    } catch {
      throw first;
    }
  }
}

async function translateChunk(lang, key, value, attempt = 1) {
  const body = {
    model: MODEL,
    temperature: 0.15,
    max_tokens: 6000,
    top_p: 0.9,
    chat_template_kwargs: { enable_thinking: false },
    messages: [
      {
        role: 'system',
        content:
          `You are a professional translator for a boat-tour company website (Costa Brava, Spain). ` +
          `Translate the JSON values from Spanish into ${LANG_NAMES[lang]}. ` +
          `Rules: keep the exact JSON structure and every key; translate only the string values; ` +
          `never translate values of keys named ${[...FROZEN].join(', ')}; ` +
          `keep placeholders like {packs} {season} {people} {fits} {whatsapp} {phone} {email} {address} {boarding} {route} unchanged; ` +
          `keep the typographic register sober and natural, no flags, no emojis; ` +
          `reply with the JSON object only, no commentary, no code fences.`,
      },
      { role: 'user', content: JSON.stringify({ [key]: value }) },
    ],
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const raw = (json.choices?.[0]?.message?.content || '').trim();
    const parsed = lenientParse(extractJson(raw));
    return parsed[key];
  } catch (err) {
    if (attempt < 3) {
      await new Promise(r => setTimeout(r, 800 * attempt));
      return translateChunk(lang, key, value, attempt + 1);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

(async () => {
  const report = [];

  for (const lang of LANGS) {
    if (lang === SOURCE) continue;
    const targetPath = path.join(LOCALES, `${lang}.json`);
    let base;
    if (ONLY_KEYS && fs.existsSync(targetPath)) {
      base = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
    } else {
      base = JSON.parse(JSON.stringify(source));
    }

    const keys = ONLY_KEYS || Object.keys(source);
    const notes = [];
    let failed = 0;

    for (const key of keys) {
      if (!(key in source)) continue;
      try {
        const translated = await translateChunk(lang, key, source[key]);
        let problems = [
          ...sameShape(source[key], translated, key),
          ...frozenDrift(source[key], translated, key, key),
        ];
        if (problems.length) {
          const fixed = repair(source[key], translated);
          const after = sameShape(source[key], fixed, key);
          if (after.length === 0) {
            base[key] = fixed;
            notes.push(`${key}: reparado (${problems.length} desajustes)`);
            continue;
          }
          failed += 1;
          notes.push(`${key}: ${problems.slice(0, 3).join(' | ')}`);
          continue;
        }
        base[key] = translated;
        notes.push(`${key}: ok`);
      } catch (err) {
        failed += 1;
        notes.push(`${key}: error ${err.message}`);
      }
    }

    if (!DRY) {
      fs.writeFileSync(targetPath, `${JSON.stringify(base, null, 2)}\n`, 'utf8');
    }
    report.push({ lang, keys: keys.length, failed, notes });
  }

  for (const entry of report) {
    console.log(`\n${DRY ? '[dry] ' : ''}${entry.lang} — ${entry.keys - entry.failed}/${entry.keys} bloques traducidos`);
    for (const note of entry.notes) console.log(`  ${note}`);
  }

  const totalFailed = report.reduce((sum, e) => sum + e.failed, 0);
  process.exit(totalFailed > 0 ? 1 : 0);
})();
