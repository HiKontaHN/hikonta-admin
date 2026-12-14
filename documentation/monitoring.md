# Monitoreo operativo de HiKonta

El panel `/monitoring` usa por defecto la API de Next.js de Yelifin Sistema.
Muestra presencia, solicitudes, errores 5xx, latencia y carga por endpoint.
Las métricas de host, SQL lento y carga por usuario están disponibles en el modo Nest.

## Activación

1. Ejecutar `database/migrations/Monitoreo/v4.39-system-monitoring.sql` desde el repositorio
   `yelifin-sistema` usando una conexión directa de Neon. Probar primero en una
   rama de la base; no usar la URL pooled para migraciones.
2. Desplegar Yelifin Sistema y Admin con acceso a la misma base donde se aplicó
   la migración. Next.js guarda las muestras en segundo plano y Admin las
   consulta directamente con su conexión a la base de datos.

## Origen alternativo Nest

1. Configurar `MONITORING_SOURCE=nest` en Admin.
2. Generar un secreto aleatorio largo y configurar el mismo valor como
   `MONITORING_ADMIN_TOKEN` en `hikonta-backend` y `hikonta-admin`.
3. Configurar `HIKONTA_BACKEND_URL` en Admin con la raíz del backend, sin `/api`.
4. Dejar `MONITORING_ENABLED=true` en Nest y enrutar los pulsos de presencia a
   ese backend si Nest está sirviendo la API del producto.

El secreto nunca se envía al navegador. El navegador de Admin consulta su ruta
autenticada `/api/admin/monitoring`; esa ruta servidor-a-servidor agrega el
Bearer interno al hablar con Nest.

## Retención y privacidad

- Los snapshots se consolidan por minuto e instancia y se conservan unas 25
  horas. La limpieza es oportunista cada diez minutos mientras el backend está
  activo.
- No se guardan cuerpos HTTP, parámetros SQL, cookies, tokens, IP, pulsaciones
  ni valores de formularios.
- La presencia conserva únicamente usuario, organización, nombre visible,
  pantalla y las últimas horas de señal/actividad.
- Los pulsos salen cada 90 segundos desde una pestaña visible coordinada por
  `localStorage`; el servidor deduplica por usuario.
- Si la migración aún no está instalada, el backend sigue operando y el panel
  avisa que la cobertura está limitada a la instancia consultada.

## Interpretación

La CPU de proceso se expresa respecto de un núcleo y puede superar 100 %. La
CPU/RAM de servidor son métricas globales del host. P95 se estima por intervalos
de histograma. Una coincidencia temporal entre CPU, tráfico o SQL lento aporta
evidencia, pero no prueba por sí sola la causa de una lentitud.
