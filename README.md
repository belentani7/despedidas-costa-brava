# Despedidas Costa Brava

> **BlueSails Fleet OS:** [https://bluesails-phone.vercel.app](https://bluesails-phone.vercel.app) — menú de todas las webs de la flota · **Web:** https://despedidas-costa-brava.vercel.app · **Repositorio:** belentani7/despedidas-costa-brava · © 2026 Todos los derechos reservados (UNLICENSED, sin licencia libre)


Sitio estático multiidioma de **Bluesail Costa Brava SL** para
`despedidascostabrava.com`: packs de despedida en barco, la Ruta del Contrabando y
actividades acuáticas en Blanes, Lloret de Mar y Tossa de Mar.

## Arranque

```powershell
npm install
npm run dev        # eleventy --serve
npm run build      # genera _site/
npm run preview    # sirve _site/
```

## Verificación

```powershell
npm run lint:css
npm run lint:js
npm run lint:html      # necesita _site/ construido
npm test               # paridad de locales + comprobaciones del build
npm run perf:budget
```

## Estructura

```
src/
  _includes/       header.njk, footer.njk
  _layouts/        base.njk
  assets/css/      tokens.css (marca) · base.css (compartido) · widgets.css (propio)
  assets/js/       main.js · config.js · components/FareHarbor.js
  locales/         es.json · ca.json · en.json · de.json
  pages/           index.njk · 404.njk · sitemap.njk
tests/             locales.test.cjs · build.test.cjs
scripts/           perf-budget.cjs
```

Una página por idioma en `_site/<lang>/index.html`; el español también en la raíz.

## Motor de reservas

`src/assets/js/config.js`:

```js
fareharbor: {
  companyId: 'bluesailcostabrava',   // lo facilita el operador
  flowId: '',
  items: { 'party-11': '123456', 'catamaran-party': '234567', ... },
}
```

Con `companyId` e `items` rellenos, cada `data-book-item` abre el producto en un
lightframe de FareHarbor. Sin ellos, el botón lleva a WhatsApp con el mensaje
redactado en el idioma de la página. El marcado nunca queda muerto.

## Despliegue

No hay servidor ni base de datos: basta con servir `_site/` desde cualquier
hosting estático o desde el propio hosting PHP del cliente (el `.htaccess` que ya
tienen sirve). No requiere PHP ni WordPress, que es justamente el punto: deja de
haber plugins que actualizar.

## Contenido

Todo precio y condición sale de las webs publicadas del operador
(`catamaran-costabrava.com`, `despedidascostabrava.com`). Lo que el operador no
publica aparece como «consultar»; no se rellena a ojo. Ver `CLIENTE-LLUIS.md`.

## Licencia

Todos los derechos reservados © 2026 Pedro Belentani. No se concede ninguna licencia de código abierto: copiar, modificar, distribuir o usar comercialmente esta obra requiere permiso previo por escrito, salvo lo exigido por ley. Los componentes de terceros conservan sus licencias y las licencias concedidas anteriormente no se ven afectadas. Ver `LICENSE`.


## 🌌 Módulo Integrado BELENTANI MAX+ (Tutor IA, Voz Humana y Terminal Win)
- **Tutor IA Adaptativo**: Asistencia pedagógica y técnica integrada.
- **Voz Humana de Artista**: Síntesis de voz con perfil Belentani (andrógino sutil, close-mic, -14 LUFS).
- **Terminal Windows 11 Simulada**: Interfaz de comandos interactiva integrada.
