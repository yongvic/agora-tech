// « Ajouter à mon agenda » : fichier .ics (téléphone, Outlook, Apple) ou lien direct Google Agenda.
const dateGoogle = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function AjoutAgenda({ slug, titre, debut, fin, lieu, url }: { slug: string; titre: string; debut: Date; fin: Date; lieu: string; url: string }) {
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: titre, dates: `${dateGoogle(debut)}/${dateGoogle(fin)}`, location: lieu, details: url })}`;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      <a href={`/evenements/${slug}/ics`} className="inline-flex min-h-11 items-center font-bold text-lien">
        Ajouter à mon agenda (.ics)
      </a>
      <a href={google} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-lien">
        Google Agenda ↗
      </a>
    </div>
  );
}
