import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Vérification rapide : sans cookie de session, inutile d'afficher un espace connecté.
// Ce n'est PAS le contrôle d'accès : chaque page vérifie le rôle côté serveur (lib/session.ts).
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = new URL("/connexion", request.url);
    url.searchParams.set("suite", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/mon-espace/:path*", "/communaute/:path*", "/partenaire/:path*"],
};
