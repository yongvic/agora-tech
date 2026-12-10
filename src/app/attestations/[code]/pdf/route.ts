import { attestationParCode, pdfAttestation } from "@/lib/apres";

// PDF de l'attestation. Le code (aléatoire, impossible à deviner) sert de clé d'accès, comme le QR imprimé dessus.
export async function GET(request: Request, { params }: RouteContext<"/attestations/[code]/pdf">) {
  const code = (await params).code;
  const a = /^[A-Z0-9]{6,20}$/i.test(code) ? await attestationParCode(code) : null;
  if (!a || a.evenement.statut === "annule") return new Response("Attestation introuvable ou non valable.", { status: 404 });
  const origine = process.env.BETTER_AUTH_URL ?? new URL(request.url).origin;
  const octets = await pdfAttestation(a, `${origine}/attestations/${a.code}`);
  return new Response(Buffer.from(octets), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="attestation-agora-tech-${a.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
