import { neon } from "@neondatabase/serverless";

// Cliente único de Neon, compartido por todas las rutas API. Apunta a la
// MISMA base de datos que yelifin-sistema y hikonta-partners — este proyecto
// lee/escribe directo sobre users, organizations, subscription_plans,
// org_subscriptions, plan_features y la tabla nueva `admins`. Ver
// La aplicación usa la misma base compartida de Neon que Yelifin y Partners.
export const sql = neon(process.env.DATABASE_URL!);
