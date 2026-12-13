# Entrega — Lluís Patricia (Bluesail Costa Brava SL)

Documento de trabajo interno. Recoge lo hecho, lo acordado y lo que falta por
parte del cliente. La fuente del encargo es la conversación de WhatsApp del
11–12/12/2026 (`Desktop\lluis.txt`).

## Lo que pidió Lluís

1. Refit completo de las dos webs, en WordPress y PHP antiguo:
   `despedidascostabrava.com` y `catamaran-costabrava.com`.
2. Actualizar el PHP además del diseño.
3. Diseño limpio: fuera el tono infantil y las banderitas de idioma de la demo
   que le enseñó la otra agencia (`origamistudio.es`).
4. Motor de reservas nuevo (deja Mr Plan). Irá **FareHarbor** y otra plataforma
   (reunión con `helisocde.io`). Se integra con un script y un botón «Reservar».
5. En la web de Patricia, el botón «No soy mayor de edad» debe llevar a
   `despedidascostabrava.com` en vez de a Google, para captar ese tráfico.
6. Precio que él maneja: **150 € por web**, 300 € las dos. Necesita cifra cerrada
   para justificarla ante los socios.

## Estado real

| Punto | Estado |
|---|---|
| Botón de edad de El Racó | **Hecho.** Apunta a `despedidascostabrava.com` en las 4 copias: módulo PrestaShop v4.2, espejo `experiencia-4.2`, app React y el bundle de producción `app2026/index.html` (con copia de seguridad `.bak-agegate`). |
| Web de despedidas | **Hecha en local**, lista para revisar: 4 packs con precio, 4 idiomas, sin cookies, motor de reservas preparado. Ver `DEV_STATUS.md`. |
| Web del catamarán | Ya existía; se ha saneado el contenido y se le ha añadido el mismo módulo de reservas. Ver `..\catamaran-costa-brava\FIDELITY.md`. |
| PHP actualizado | **No ejecutado**: hace falta acceso al hosting. La propuesta es sustituir la capa WordPress por sitio estático + el script de FareHarbor, que elimina el mantenimiento de PHP y plugins. |
| Acceso al hosting | Pendiente del cliente. |
| Código de FareHarbor | Pendiente del cliente (empresa y productos). |
| Fotos | Pendiente. El sitio no usa fotos de stock ni inventadas. |

## Mensaje para Lluís

> Hola Lluís, perdona la tardanza en cerrarte la cifra. Confirmo los 150 € por web
> (300 € las dos), con rediseño completo, sin el estilo infantil ni banderitas,
> la parte técnica actualizada y los botones de reserva de FareHarbor y la nueva
> plataforma integrados. El botón de «No soy mayor de edad» de la web de Patricia
> ya apunta a despedidascostabrava.com.
>
> Te he preparado ya una versión de las despedidas para que la veas antes de tocar
> el hosting, con los precios que tenéis publicados (Ruta Party Boat desde 350 €,
> Catamaran Party 45 €/persona, Full Weekend 1.250 €). Cuando puedas, pásame:
> acceso al hosting, el código de FareHarbor con los productos, y si quieres cambiar
> alguna foto o precio.
>
> Sobre el PHP: al pasar las webs a estático con el script de reservas deja de haber
> PHP que actualizar y de haber plugins de WordPress que mantener. Si prefieres
> mantener WordPress, dímelo y lo enfocamos de otra manera.

## Aviso de contenido

En la versión anterior del proyecto del catamarán había reseñas con nombre y
apellido, precios de productos que el operador no vende y una política de
cancelación que no aparece en ninguna web suya. Todo eso se ha retirado: no se
publica una reseña sin consentimiento ni un precio sin fuente. Si Lluís quiere
reseñas reales, que las aporte él con permiso de sus autores.
