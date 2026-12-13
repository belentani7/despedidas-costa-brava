/* Presupuesto de rendimiento sobre el build: mide gzip real de lo que se
   descarga en la primera visita a la portada (HTML + 3 CSS + 2 JS). */

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const SITE = path.join(__dirname, '..', '_site');

const BUDGET_KB = {
  html: 45,
  css: 14,
  js: 8,
};

function gzipKb(file) {
  const full = path.join(SITE, file);
  if (!fs.existsSync(full)) return null;
  return zlib.gzipSync(fs.readFileSync(full)).length / 1024;
}

const groups = {
  html: ['es/index.html'],
  css: ['assets/css/tokens.css', 'assets/css/base.css', 'assets/css/widgets.css'],
  js: ['assets/js/main.js', 'assets/js/components/FareHarbor.js', 'assets/js/config.js'],
};

let failed = false;
for (const [group, files] of Object.entries(groups)) {
  let total = 0;
  let missing = 0;
  for (const file of files) {
    const kb = gzipKb(file);
    if (kb === null) {
      missing += 1;
      continue;
    }
    total += kb;
  }
  const budget = BUDGET_KB[group];
  const status = total <= budget && missing === 0 ? 'OK' : 'FALLA';
  if (status === 'FALLA') failed = true;
  console.log(
    `${group.padEnd(5)} ${total.toFixed(2)} KB gz / ${budget} KB  ${status}${missing ? ` (${missing} archivos no encontrados)` : ''}`
  );
}

process.exit(failed ? 1 : 0);
