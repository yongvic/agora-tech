import { resumeConventions } from "@/lib/conventions";
import { maintenantMs } from "@/lib/evenements";
import { anneesDisponibles, calculerImpact } from "@/lib/impact";
import { pdfRapportAnnuel } from "@/lib/rapport";
import { lireSession } from "@/lib/session";

// A-09 Rapport annuel en PDF, réservé à l'admin IFT.
export async function GET(request: Request) {
  const session = await lireSession();
  if (session?.user.role !== "admin_ift") return new Response("Accès réservé à l'IFT.", { status: 403 });
  const maintenant = maintenantMs();
  const anneeCourante = new Date(maintenant).getUTCFullYear();
  const demandee = Number(new URL(request.url).searchParams.get("annee"));
  const annee = (await anneesDisponibles(anneeCourante)).includes(demandee) ? demandee : anneeCourante;
  const [impact, conventions] = await Promise.all([calculerImpact({ annee }, maintenant), resumeConventions(maintenant)]);
  const octets = await pdfRapportAnnuel(impact, conventions);
  return new Response(Buffer.from(octets), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="agora-tech-rapport-impact-${annee}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
