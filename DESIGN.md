# DESIGN.md — Despedidas Costa Brava

Identidad deliberadamente distinta de la del catamarán: allí es día, sal y
turquesa; aquí es noche, puerto y fiesta contenida. Nada de banderitas, nada de
infantil.

## Paleta

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `--color-paper` | `#0a0713` | fondo | — |
| `--color-panel` | `#140d21` | tarjetas y secciones alternas | — |
| `--color-ink` | `#f6efe6` | texto principal | 16:1 sobre paper |
| `--color-muted` | `#b6a8bd` | texto secundario | 8,4:1 sobre paper |
| `--color-brand-accent` | `#f0b429` | precios, marcadores, CTA | 9,8:1 sobre paper |
| `--color-on-accent` | `#14100a` | texto sobre el ámbar | 9,9:1 |
| `--color-line` | `#2e2340` | bordes | no textual |
| `--color-focus` | `#ffb347` | anillo de foco | visible sobre ambos fondos |

El ámbar nunca se usa como fondo de texto largo: solo relleno de botón y cifras.

## Tipografía

- Texto: pila del sistema (`system-ui`, Segoe UI en Windows; SF en Apple).
  Cero fuentes externas, cero peticiones a Google Fonts.
- Titulares: serif del sistema (Georgia / Times). Da el aire editorial.
- Escala fluida con `clamp()`, de `--font-size-fluid-xs` a `--font-size-fluid-4xl`.

## Componentes

- `.hero` con arte SVG propio: cielo nocturno, luna, silueta de costa y catamarán.
  Todo el color sale de variables `--hero-*`, así que cambiar de marca no exige
  tocar el SVG.
- `.pack-card`: borde superior de 3 px en ámbar, precio destacado a la derecha,
  metadatos en lista de definición y «incluye» en lista con marcadores ámbar.
- `.faq-item` con `<details>/<summary>` nativo: accesible sin JS.
- `.facts` (`dl.grid-4`): los datos que el cliente publica, sin adornos.
- `.booking-actions`: WhatsApp, teléfono y email siempre visibles.

## Reglas de maquetación

- Un solo punto de entrada de ancho: `.container` (máx. 1200 px, 40 px de padding
  lateral en escritorio, 20 px en móvil).
- La cabecera pierde el botón «Reservar» a 640 px y el subtítulo de marca a 900 px
  para no desbordar. El nombre se recorta con elipsis, nunca rompe la barra.
- Rejillas: 2 columnas para packs, 4 para datos y actividades, 1 en móvil.

## Accesibilidad

- Enlace de salto, `main` con `tabindex="-1"`, jerarquía de encabezados sin saltos.
- Foco visible con `--color-focus`; `:focus-visible` conservado de `base.css`.
- `<details>` para las preguntas, con el triángulo nativo como affordance.
- `prefers-reduced-motion`: sin transiciones ni revelados.
- `prefers-contrast: more`: sube el contraste de texto secundario y bordes.
- Sin JS: `<noscript>` fuerza visible todo lo que anima la clase `.reveal`.```

## Rendimiento

Presupuesto medido en `scripts/perf-budget.cjs` sobre gzip real:
HTML ≤ 45 KB, CSS ≤ 14 KB, JS ≤ 8 KB. Estado actual: 7,63 / 7,56 / 2,88.
