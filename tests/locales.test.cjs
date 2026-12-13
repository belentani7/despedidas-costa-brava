/* Paridad de contenido entre idiomas y campos obligatorios de cada pack. */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const LOCALES = path.join(__dirname, '..', 'src', 'locales');
const CODES = ['es', 'ca', 'en', 'de'];
const data = Object.fromEntries(
  CODES.map(code => [code, JSON.parse(fs.readFileSync(path.join(LOCALES, `${code}.json`), 'utf8'))])
);

function shape(value, prefix = '') {
  if (Array.isArray(value)) return [`${prefix}[]`];
  if (value && typeof value === 'object') {
    return Object.keys(value).flatMap(key => shape(value[key], prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

test('todos los idiomas declaran el mismo conjunto de claves', () => {
  const reference = shape(data.es).sort();
  for (const code of CODES.slice(1)) {
    assert.deepEqual(shape(data[code]).sort(), reference, `claves distintas en ${code}`);
  }
});

test('cada pack conserva el mismo id en todos los idiomas', () => {
  const ids = data.es.packs.items.map(item => item.id);
  assert.equal(ids.length, 4);
  for (const code of CODES.slice(1)) {
    assert.deepEqual(data[code].packs.items.map(item => item.id), ids, `ids distintos en ${code}`);
  }
});

test('los packs publican precio en euros o explican que se consulta', () => {
  for (const code of CODES) {
    for (const item of data[code].packs.items) {
      if (item.price) {
        assert.match(item.price, /€/, `${code}/${item.id} con precio sin moneda`);
      } else {
        assert.ok(item.priceNote.length > 0, `${code}/${item.id} sin precio ni nota`);
      }
      assert.ok(item.includes.length >= 4, `${code}/${item.id} con menos de cuatro inclusiones`);
      assert.ok(item.boarding.length > 0, `${code}/${item.id} sin punto de embarque`);
    }
  }
});

test('los datos legales del operador están en los cuatro idiomas', () => {
  for (const code of CODES) {
    assert.equal(data[code].site.cif, 'B-55098347');
    assert.equal(data[code].site.email, 'info@bluesailcostabrava.com');
    assert.match(data[code].site.address, /17300 Blanes/);
  }
});

test('no hay reseñas inventadas ni afirmaciones de aforo sin fuente', () => {
  for (const code of CODES) {
    assert.equal(data[code].testimonials, undefined, `${code} trae testimonios`);
    assert.ok(!JSON.stringify(data[code]).includes('5.000 clientes'), `${code} afirma clientes sin fuente`);
  }
});
