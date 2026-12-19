# Club Eltec

## Centro de notificaciones

Los avisos se muestran dentro de Mi cuenta. Incluyen el estado actual de los últimos 30 pedidos, ofertas activas, cupones y novedades publicadas. El cliente puede marcarlos como leídos. No se envían notificaciones al teléfono.

Para publicar una novedad, en Firebase Console → Firestore → Datos creá un documento en la colección `storeNews`. Agregá `active` (booleano, true), `title` (string), `body` (string) y `updatedAt` (timestamp). Para ocultarla cambiá `active` a false. Las reglas nuevas de `firestore.rules` permiten leer novedades activas a usuarios registrados. Compará y publicá las reglas como se indica en Activación.

El botón Compartir de cada producto crea un enlace directo a su tarjeta. El modo oscuro se guarda en el navegador de cada visitante.

## Qué incluye

- Mi cuenta, disponible después de iniciar sesión con Google.
- Favoritos por cuenta, sincronizados mediante Firestore.
- Ofertas por producto para usuarios registrados.
- Cupones personales asignados desde Firebase. Se marcan como usados al guardar el pedido pendiente.
- El 5% se aplica automáticamente a todas las compras con sesión iniciada. Se conserva el descuento de bienvenida.

Se aplica el mayor porcentaje disponible entre el 5% de cuenta, bienvenida y cupón personal sobre el subtotal, incluidos los precios Club. Los porcentajes no se suman. Ya no hay un código público.

## Activación

1. Hacé una copia de las reglas actuales de Firestore desde Firebase Console → Firestore Database → Reglas.
2. Compará las reglas actuales con `firestore.rules`. El archivo conserva los permisos de usuarios y pedidos que tenía Eltec y agrega permisos para ofertas y cupones. Si las reglas actuales cambiaron, incorporá los bloques nuevos antes de publicar.
3. En la pestaña Reglas pegá el contenido revisado de `firestore.rules` y publicá. Las reglas del repositorio por sí solas no se publican con Vercel.
4. Publicá los cambios del proyecto en Vercel mediante Git.
5. Probá con dos cuentas distintas y comprobá que cada una vea sus propios favoritos y cupones.

## Crear una oferta

En Firebase Console → Firestore Database → Datos, creá la colección `memberOffers` si no existe. Usá como ID del documento un identificador de `catalog-ids.csv`, por ejemplo `p001`.

Agregá estos campos al documento.

| Campo | Tipo | Valor |
| --- | --- | --- |
| active | booleano | true |
| memberPrice | número | Precio Club elegido, menor al precio normal |

Para desactivar la oferta cambiá `active` a false. No se crearon ofertas reales automáticamente.

## Asignar un cupón personal

En Firestore → Datos creá `memberCoupons` → ID de usuario de Firebase → subcolección `codes` → documento con un ID único. El ID del usuario aparece en Authentication → Usuarios.

Agregá los campos siguientes.

| Campo | Tipo | Valor |
| --- | --- | --- |
| code | string | Código que verá el cliente |
| percent | number | Porcentaje entero elegido, entre 1 y 100 |
| active | boolean | true |
| usedAt | null | null |
| expiresAt | timestamp | Fecha de vencimiento opcional |

Un cupón solo se puede usar si supera el 5% de cuenta y el descuento de bienvenida disponible. La app lo marca como usado cuando guarda el pedido pendiente en Firestore. Si el pedido se cancela, el administrador puede asignar un cupón nuevo.

## Alcance de seguridad

Las reglas nuevas impiden que los clientes creen ofertas o cupones y limitan la modificación de cupones a su marca de uso. El sistema anterior de pedidos y precios sigue calculando importes en el navegador y permite que el propietario edite sus documentos. Antes de cobrar automáticamente, hace falta validar precios, descuentos y pedidos en un servidor confiable. Revisá el importe en WhatsApp mientras se mantenga ese flujo.
