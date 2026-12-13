# Despedidas Costa Brava — Development Status

Sitio estático de Bluesail Costa Brava SL para `despedidascostabrava.com`.
Sustituye la web WordPress/PHP actual manteniendo los precios y condiciones que
el operador ya publica.

## Qué hace este sitio

- Cuatro packs con **precio publicado o marca de «consultar»**: Ruta Party Boat
  11 pax (desde 350 €), Ruta Party Boat 13–24 pax, Catamaran Party (45 €/persona)
  y Full Weekend Party (1.250 €/grupo).
- La Ruta del Contrabando con paradas reales (Giverola, Bona, Futadera, Cueva de
  Napoleón, Castillo de Tossa, Cuevas del Contrabando) y el fondeo con paddle surf.
- Actividades acuáticas con precio unitario (banana 20 €, Fly-Fish 25 €, Slyder 20 €,
  parasailing a consultar).
- Cuatro idiomas: `es`, `ca`, `en`, `de`, con `hreflang` y `x-default`.
- Datos fiscales y de contacto reales en cabecera, reservas y pie.
- **Sin cookies, sin analítica, sin terceros en la carga inicial**: no necesita
  banner de consentimiento.
- Motor de reservas **FareHarbor** por progresión: si no hay `companyId`, cada
  botón «Reservar» lleva a WhatsApp con el mensaje ya redactado.

## Verificado (comandos ejecutados en esta máquina)

| Puerta | Comando | Resultado |
|---|---|---|
| Build | `npm run build` | exit 0 — 9 archivos, 4 idiomas + sitemap + robots |
| HTML | `npx htmlhint "_site/**/*.html"` | 8 archivos, 0 errores |
| CSS | `npx stylelint src/assets/css` | 0 errores |
| JS | `npx eslint src/assets/js` | 0 errores |
| Pruebas | `node --test tests/*.test.cjs` | **10/10 pass** |
| Presupuesto | `node scripts/perf-budget.cjs` | HTML 7,63 / 45 KB gz · CSS 7,56 / 14 KB gz · JS 2,88 / 8 KB gz |
| Navegador real | Chrome vía extensión browse | sin desbordamiento horizontal, 4 packs, 15/15 bloques revelados, menú móvil operable, `lang` y `hreflang` correctos en `/es/` y `/de/` |
| Móvil 390 px | medición de `scrollWidth` | 375 = viewport, sin scroll lateral |

## Pendiente (depende del cliente, no del código)

1. **Identificador de FareHarbor.** Rellenar `companyId` e `items` en
   `src/assets/js/config.js`. Hasta entonces los botones van a WhatsApp, que
   funciona.
2. **Fotos.** No hay fotografía del operador en el repositorio: el sitio se
   apoya en arte SVG y en la tipografía. Con material real se añade `src/assets/img/`.
3. **Precio del pack 13–24 pax y del parasailing**: el operador no los publica.
   El sitio dice «consultar»; no se ha inventado una cifra.
4. **Política de cancelación y condiciones de reserva**: la web actual no las
   publica. Falta el texto del cliente para las páginas legales (los enlaces del
   pie están preparados pero sin destino).
5. **Aviso legal / privacidad / cookies** como páginas propias.

## Decisiones

- Se reutiliza la arquitectura Eleventy y el CSS del proyecto hermano
  `catamaran-costa-brava` (tokens, componentes, rejilla) con **paleta e identidad
  propias**: noche mediterránea, ámbar y coral. No se comparte ni un valor de color
  con el sitio del catamarán.
- `base.css` traía dos defectos que se corrigen en `widgets.css` sin tocar el
  original: `--container-padding: 0.92` invalida el `width` del contenedor, y
  `.card-body` está pensado como fila de acciones, no como cuerpo de contenido.
- `.reveal` aparece con la clase `revealed`; el JS se ajustó a la clase que el CSS
  ya esperaba. Sin JS, el contenido se muestra igual (`<noscript>` lo fuerza).
