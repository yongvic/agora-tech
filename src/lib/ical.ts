// Fichiers iCalendar (RFC 5545), sans dépendance : un événement, ou le flux de l'agenda.

export type EvenementIcs = { slug: string; titre: string; description: string; debut: Date; fin: Date; lieu: string; statut?: string; maj?: Date };

const date = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// Échappement des textes, puis pliage des lignes à 75 octets (continuation : une espace en début de ligne).
export function echapper(texte: string) {
  return texte.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function plier(ligne: string) {
  const octets = new TextEncoder();
  if (octets.encode(ligne).length <= 75) return ligne;
  const morceaux: string[] = [];
  let courant = "";
  for (const car of ligne) {
    const limite = morceaux.length ? 74 : 75;
    if (octets.encode(courant + car).length > limite) {
      morceaux.push(courant);
      courant = car;
    } else courant += car;
  }
  morceaux.push(courant);
  return morceaux.join("\r\n ");
}

export function calendrier(evenements: EvenementIcs[], origine: string, nom = "Agora Tech") {
  const lignes = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Agora Tech//Institut francais du Togo//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${echapper(nom)}`, "X-WR-TIMEZONE:Africa/Lome"];
  for (const e of evenements) {
    const url = `${origine}/evenements/${e.slug}`;
    lignes.push(
      "BEGIN:VEVENT",
      `UID:${e.slug}@agora-tech`,
      `DTSTAMP:${date(e.maj ?? new Date())}`,
      `DTSTART:${date(e.debut)}`,
      `DTEND:${date(e.fin)}`,
      `SUMMARY:${echapper(e.titre)}`,
      `DESCRIPTION:${echapper(`${e.description.slice(0, 1500)}\n\n${url}`)}`,
      `LOCATION:${echapper(e.lieu)}`,
      `URL:${url}`,
      `STATUS:${e.statut === "annule" ? "CANCELLED" : "CONFIRMED"}`,
      "END:VEVENT",
    );
  }
  lignes.push("END:VCALENDAR");
  return lignes.map(plier).join("\r\n") + "\r\n";
}
