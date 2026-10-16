// proxy.ts — Next.js 16 middleware convention (reemplaza a middleware.ts).
// Protege las páginas con la cookie de sesión HTTP-only emitida por
// /api/auth/session. Cada endpoint vuelve a validar el acceso con
// verifyAdmin(); esta capa evita servir el panel a una sesión ausente o
// expirada.

import { NextRequest, NextResponse } from "next/server";
import { rateLimit, getClientIP } from "@/lib/rate-limit";
import { adminAuth } from "@/lib/firebase-admin";

const PUBLIC_PATHS = ["/login"];
const SESSION_COOKIE = "hikonta_admin_auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── Rate limit global para toda la API ─────────────────────────────
  // Mismo patrón que proxy.ts en yelifin-sistema: 300 solicitudes por
  // minuto por IP, antes de que la request llegue a ninguna route
  // (que hace su propia verifyAdmin() aparte, esto no la reemplaza).
  // Endpoints puntuales especialmente sensibles (resetear contraseña,
  // elevar un usuario a admin, registrar un pago) tienen además su propio
  // límite más estricto dentro del route handler — ver lib/rate-limit.ts.
  if (pathname.startsWith("/api")) {
    const { allowed, retryAfterSec } = rateLimit(
      `api:${getClientIP(request)}`,
      300,
      60 * 1000,
    );
    if (!allowed) {
      return NextResponse.json(
        { error: "Demasiadas solicitudes. Intentá de nuevo en unos segundos." },
        { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
      );
    }
    const response = NextResponse.next();
    if (request.cookies.has("token")) {
      response.cookies.set("token", "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
    }
    return response;
  }

  if (
    pathname.startsWith("/_next") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  if (!sessionCookie) {
    return isPublic
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    await adminAuth.verifySessionCookie(sessionCookie);
  } catch {
    const response = isPublic
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete(SESSION_COOKIE);
    response.cookies.delete("token");
    return response;
  }

  // Sesión válida + ruta pública (/login) → mandar directo al dashboard.
  if (isPublic) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
