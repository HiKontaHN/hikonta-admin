# HiKonta Admin

Panel de administración de plataforma para HiKonta: gestión de usuarios, planes de suscripción y
límites/features por plan, más un resumen de uso de la base de datos. Proyecto **separado** del
app principal (`yelifin-sistema`) y de `hikonta-partners`, pensado para desplegarse en
`admin.hikonta.com`.

La tabla `admins` vive en la base compartida de Neon y ya fue aplicada en el entorno existente.

## Por qué es un repo aparte

- Subdominio propio (`admin.hikonta.com`) con su propio despliegue en Vercel.
- Es el panel de mayor privilegio de toda la plataforma (crea/desactiva cualquier usuario,
  resetea contraseñas, edita cualquier suscripción, ve tamaño de la base de datos) — sacarlo del
  bundle del producto principal reduce lo que un usuario normal puede ver en el JS que se le sirve.
- Conexión **directa** a la misma base de datos de Neon (mismo `DATABASE_URL`) — sin pasar por la
  API del app principal.
- Mismo proyecto de Firebase — un administrador inicia sesión igual que cualquier usuario de
  HiKonta; su fila en `users` se vincula a `admins` vía `admins.user_id` (mismo patrón que
  `partners.user_id` en `hikonta-partners`).
- **Sin registro público.** A diferencia de `hikonta-partners`, acá no hay `/register` — un
  administrador se vincula a mano en Neon (`INSERT INTO admins (user_id) VALUES (...)`), nunca por
  auto-alta. Ver sección de seguridad más abajo.

## Identidad administrativa

El acceso se resuelve exclusivamente contra la tabla `admins`, vinculada con `users.user_id`.
Yelifin Sistema ya no contiene rutas ni privilegios de administrador de plataforma.

## Stack

Next.js 16 (App Router) + React 19 + TypeScript, SQL directo sobre Postgres/Neon
(`@neondatabase/serverless`), Firebase Auth, Tailwind CSS v4 + **shadcn/ui + Radix + lucide-react
+ recharts** (a diferencia de `hikonta-partners`, que deliberadamente no usa shadcn — este panel
es mucho más pesado en formularios/diálogos/toggles que patrocinar meses o ver una tabla de solo
lectura, así que portar el mismo kit que ya usaban estas pantallas en `yelifin-sistema` reduce
riesgo de reescritura).

## Setup local

```bash
npm install
npm run dev
```

Este repo no versiona `.env.local`. Copiar `.env.example` a `.env.local` y completar las mismas
credenciales que usa `yelifin-sistema`, más la conexión interna de monitoreo:

```
# Neon — misma base de datos que yelifin-sistema/hikonta-partners
DATABASE_URL=

# Firebase client SDK — mismo proyecto que yelifin-sistema/hikonta-partners
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=

# Firebase Admin SDK (service account) — mismo proyecto
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

# Monitoreo — Next.js por defecto, variables de conexión solo para Nest
MONITORING_SOURCE=next
HIKONTA_BACKEND_URL=
MONITORING_ADMIN_TOKEN=

```

## Autenticación

Usa el mismo patrón de Yelifin y Partners: el login obtiene un ID token de Firebase una sola vez,
el servidor lo intercambia por la cookie HTTP-only `hikonta_admin_auth` y el SDK cliente cierra su
sesión. Las APIs verifican la cookie y la fila activa en `admins`; no existe bypass de desarrollo.

## Estructura

```
app/
  login/                       login (Firebase email+password) — sin /register
  (admin)/                     layout con sidebar, protegido por proxy.ts
    dashboard/                 stats de la plataforma + uso de BD (gráfico de tamaño por tabla)
    users/                     lista + detalle ([id]) — crear usuario, resetear contraseña,
                                editar suscripción, activar/desactivar
    plans/                     lista + detalle ([id]) — CRUD de planes, límites, matriz de
                                features por categoría
    admins/                    gestión de la tabla `admins` — agregar por email, activar/
                                desactivar, eliminar
    monitoring/                telemetría operativa del backend y presencia de usuarios
  api/admin/
    me/                        identidad del administrador autenticado
    stats/                     conteos de usuarios/suscripciones + planes con más usuarios
    storage/                   tamaño de BD, tablas más grandes, orgs con más filas, imágenes
    monitoring/                lectura autenticada de la telemetría de Next.js o Nest
    users/                     lista (búsqueda + filtro + paginación) + POST crear usuario completo
    users/[id]/                detalle (actividad + almacenamiento) + PATCH (suscripción,
                                contraseña, activo/inactivo)
    plans/                     lista + POST crear plan
    plans/[id]/                PATCH (límites) + DELETE (solo si ningún org lo usa)
    plans/[id]/features/       GET matriz de features + PUT guardar toggles
    admins/                    GET listar + POST vincular usuario existente como admin
    admins/[id]/                PATCH (activar/desactivar) + DELETE (quitar acceso)
lib/
  auth.ts                      verifyAdmin() (contra `admins`) + ensureOrgExists() (portado de
                                yelifin-sistema, usado al crear un usuario nuevo desde el panel)
  db.ts                        cliente Neon compartido
proxy.ts                       middleware (convención Next 16) — protege todo excepto /login
```

## Seguridad

- Es el único panel con capacidad de resetear la contraseña de cualquier usuario de la
  plataforma y de ver el tamaño/contenido agregado de toda la base de datos — tratarlo como
  god-mode.
- Sin auto-registro: un administrador se agrega desde `/admins` (requiere ya ser admin) — el email
  tiene que corresponder a un usuario existente de HiKonta, nunca crea una cuenta nueva. El primer
  administrador de un ambiente nuevo sí se agrega a mano en Neon
  (`INSERT INTO admins (user_id) VALUES (<id>)`), porque hace falta uno para poder entrar y usar la UI.
- La sesión vive en una cookie HTTP-only, `Secure` en producción y `SameSite=Lax`; los tokens de
  Firebase no se guardan ni se adjuntan desde JavaScript.
- Pendiente evaluar: 2FA o allowlist de IP antes de desplegar a producción (ver
  la planificación de seguridad del despliegue).

## Deploy (pendiente de hacer)

1. Nuevo proyecto en Vercel apuntando a este repo.
2. Dominio: `admin.hikonta.com` (agregar CNAME en el DNS de `hikonta.com`).
3. Env vars en Vercel: las mismas de `.env.local` (Settings → Environment Variables).

La infraestructura de `admins` ya existe en Neon y tiene al menos un administrador activo.

## Pendiente

- Deploy en Vercel + dominio `admin.hikonta.com`.
- Evaluar 2FA o allowlist de IP antes de producción.

## No migrado (no existía en las páginas originales de `yelifin-sistema`)

- Filtros adicionales, exportar a Excel.
