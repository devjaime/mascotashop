# MascotasShop

Ecommerce de accesorios para mascotas construido con Next.js, TypeScript y Checkout Pro de Mercado Pago Chile. Incluye catálogo real importado desde el inventario entregado, carrito persistente, pedido por WhatsApp y enlaces a Instagram.

## Funcionalidades

- 35 productos con fotografías, precio, stock, categoría y página individual.
- Filtro por categoría y búsqueda por nombre.
- Carrito persistente en `localStorage`, con límite por stock.
- Pedido por WhatsApp con resumen y total precargados.
- Teléfono de contacto compartido para WhatsApp y llamadas, configurable en `/admin/configuracion`; enlaces no aparecen si falta un número válido.
- Mercado Pago Checkout Pro en CLP mediante una ruta segura del servidor.
- Retornos para pagos aprobados, pendientes y fallidos.
- Diseño responsive y optimización de imágenes de Next.js.
- Panel privado `/admin` para crear, editar, dar de baja y reactivar productos.
- Actualización rápida de stock e imágenes almacenadas en Supabase Storage.
- Registro de pedidos, datos de entrega, estado de pago y seguimiento de despacho.
- Mantenedor administrativo de redes sociales, correo y tarifas de envío.
- Webhook seguro para confirmar pagos y descontar stock una sola vez.

## Desarrollo local

Requiere Node.js 20 o superior y pnpm.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Configuración

Completa estas variables en `.env.local` y en Vercel (Project Settings → Environment Variables):

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Dominio público del sitio, por ejemplo `https://mascotashop.vercel.app` |
| `NEXT_PUBLIC_INSTAGRAM_USERNAME` | Usuario de Instagram, sin `@` |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Variable heredada; el teléfono publicado se administra desde `/admin/configuracion` y no tiene un número de respaldo visible. |
| `MERCADOPAGO_ACCESS_TOKEN` | Access Token privado de la aplicación de Mercado Pago |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública `anon` del proyecto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave privada para registrar pedidos y confirmar pagos |
| `MERCADOPAGO_WEBHOOK_SECRET` | Firma privada de Webhooks de Mercado Pago |

El `MERCADOPAGO_ACCESS_TOKEN` nunca debe usar el prefijo `NEXT_PUBLIC_` ni subirse al repositorio.

## Activar el catálogo administrable

1. Crea un proyecto en Supabase y copia sus variables públicas al entorno.
2. Vincula el proyecto y aplica la migración:

```bash
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase db push
```

3. En Supabase Authentication crea el usuario administrador con correo y contraseña.
4. Copia su UUID y regístralo como administrador desde el SQL Editor:

```sql
insert into public.admin_users (user_id)
values ('UUID_DEL_USUARIO');
```

5. Ingresa en `/admin`. Si la tabla está vacía, usa **Importar catálogo inicial** para cargar los 35 productos entregados.

La migración activa Row Level Security: visitantes sólo pueden leer productos activos y únicamente los UUID registrados en `admin_users` pueden modificar catálogo o imágenes. Dar de baja es reversible y conserva la información del producto.

## Mercado Pago Chile (operadores y administradores)

La misma lista está disponible solo para usuarios autenticados en `/admin/configuracion`. **No se activa con un botón del panel:** el responsable técnico debe completar y verificar estos pasos.

1. En **Mercado Pago → Tus integraciones**, crea o selecciona una aplicación de Checkout Pro. Obtén credenciales de prueba y compártelas por un canal seguro; nunca las pegues en el repositorio ni en el panel.
2. En Vercel → Project Settings → Environment Variables, configura `MERCADOPAGO_ACCESS_TOKEN` y `MERCADOPAGO_WEBHOOK_SECRET` solo en el servidor y en el ambiente correspondiente. No uses el prefijo `NEXT_PUBLIC_` para secretos. Mantén prueba y producción separadas.
3. Despliega y verifica el dominio HTTPS canónico. Configura `NEXT_PUBLIC_SITE_URL` con ese dominio real, sin barra final. En **Webhooks** de la aplicación, suscribe notificaciones de pagos a `https://DOMINIO-REAL/api/mercadopago/webhook`; reemplaza el ejemplo por el dominio verificado. No uses una URL temporal.
4. En modo de prueba, realiza compras con cuentas de prueba y verifica los resultados aprobado, pendiente y fallido, el pedido registrado y la notificación firmada. La ruta de webhook rechaza la confirmación si falta el secreto o la firma válida; no consideres suficiente la pantalla de retorno del comprador.
5. Solo tras completar las pruebas, instala las credenciales productivas en el ambiente **Production** de Vercel y realiza una compra controlada. Si hay una discrepancia, deja producción sin activar hasta resolverla.

Documentación oficial: [Checkout Pro y preferencias](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/overview) y [notificaciones de pago](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/payment-notifications).

La API del checkout recibe sólo IDs y cantidades. Los nombres, precios y stock se vuelven a resolver en el servidor antes de crear cada preferencia, evitando confiar en valores manipulables desde el navegador.

## Despliegue en Vercel

1. Importa `devjaime/mascotashop` en Vercel.
2. Agrega las variables necesarias de la tabla anterior, separando credenciales de prueba y producción.
3. Despliega y actualiza `NEXT_PUBLIC_SITE_URL` con el dominio definitivo.
4. Prueba Instagram, WhatsApp y una compra completa en Mercado Pago antes de activar credenciales productivas.

## Verificación

```bash
pnpm lint
pnpm test
pnpm build
```

## Actualizar el catálogo

Los datos están en `src/data/products.ts` y las fotografías en `public/products/<id>/`. El archivo Excel entregado se conserva como fuente externa y no se publica porque contiene el costo neto de los productos.
