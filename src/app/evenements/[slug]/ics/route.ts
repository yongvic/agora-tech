import { evenementPublic, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { calendrier } from "@/lib/ical";
import { LIEU_IFT } from "@/lib/lieu";
import { origineSite } from "@/lib/site";

// « Ajouter à mon agenda » : fichier .ics lu par Google Agenda, Outlook et le calendrier du téléphone.
export async function GET(_r: Request, { params }: RouteContext<"/evenements/[slug]/ics">) {
  const e = await evenementPublic((await params).slug);
  if (!e || !STATUTS_ORGANISATRICE.includes(e.communaute.statut) || (e.statut !== "publie" && e.statut !== "annule")) {
    return new Response("Événement introuvable", { status: 404 });
  }
  const lieu = `${e.salle?.nom ? `${e.salle.nom}, ` : ""}${LIEU_IFT}`;
  return new Response(calendrier([{ ...e, lieu }], origineSite(), e.titre), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${e.slug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
