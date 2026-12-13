/* Comprueba el HTML construido: secciones, enlaces de reserva y ausencia de
   marcado sin resolver. Se ejecuta después de `npm run build`. */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const SITE = path.join(__dirname, '..', '_site');
const CODES = ['es', 'ca', 'en', 'de'];

const REQUIRED_IDS = ['packs', 'ruta', 'actividades', 'datos', 'faq', 'reservas'];

test('el build existe para los cuatro idiomas', () => {
  for (const code of CODES) {
    assert.ok(fs.existsSync(path.join(SITE, code, 'index.html')), `falta ${code}/index.html`);
  }
  assert.ok(fs.existsSync(path.join(SITE, 'sitemap.xml')));
  assert.ok(fs.existsSync(path.join(SITE, 'robots.txt')));
});

test('cada página tiene las secciones y los anclajes internos', () => {
  for (const code of CODES) {
    const html = fs.readFileSync(path.join(SITE, code, 'index.html'), 'utf8');
    assert.equal(/\{\{|\{%/.test(html), false, `${code} tiene plantilla sin resolver`);
    for (const id of REQUIRED_IDS) {
      assert.ok(html.includes(`id="${id}"`), `${code} sin sección #${id}`);
    }
    for (const [, href] of html.matchAll(/href="#([\w-]+)"/g)) {
      assert.ok(html.includes(`id="${href}"`), `${code} enlaza a #${href} inexistente`);
    }
  }
});

test('los cuatro packs tienen botón de reserva', () => {
  const html = fs.readFileSync(path.join(SITE, 'es', 'index.html'), 'utf8');
  const buttons = [...html.matchAll(/data-book-item="([\w-]+)"/g)].map(m => m[1]);
  assert.deepEqual(buttons, ['party-11', 'party-25', 'catamaran-party', 'full-weekend']);
});

test('el pie muestra los datos fiscales del operador', () => {
  const html = fs.readFileSync(path.join(SITE, 'es', 'index.html'), 'utf8');
  assert.ok(html.includes('B-55098347'));
  assert.ok(html.includes('Esplanada del port s/n'));
});

test('no queda rastro de los productos ni reseñas retirados', () => {
  for (const code of CODES) {
    const html = fs.readFileSync(path.join(SITE, code, 'index.html'), 'utf8');
    assert.equal(/Sunset & Chill/i.test(html), false, `${code} mantiene el producto inventado`);
    assert.equal(/data-testimonials/.test(html), false, `${code} mantiene el carrusel de reseñas`);
  }
});
