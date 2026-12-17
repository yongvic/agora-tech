import { describe, expect, it } from "vitest";
import { calendrier, echapper, plier } from "@/lib/ical";
import { dureeRestante } from "@/components/compte-a-rebours";

describe("iCalendar", () => {
  it("échappe les caractères réservés", () => {
    expect(echapper("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });
  it("plie les lignes longues à 75 octets, accents compris", () => {
    const l = plier(`DESCRIPTION:${"é".repeat(60)}`);
    for (const morceau of l.split("\r\n")) expect(new TextEncoder().encode(morceau).length).toBeLessThanOrEqual(75);
    expect(l.split("\r\n").slice(1).every((m) => m.startsWith(" "))).toBe(true);
  });
  it("produit un VEVENT en UTC, annulé si besoin", () => {
    const ics = calendrier(
      [{ slug: "atelier", titre: "Atelier, Flutter", description: "x", debut: new Date("2026-12-20T17:00:00Z"), fin: new Date("2026-12-20T19:00:00Z"), lieu: "IFT", statut: "annule" }],
      "https://exemple.test",
    );
    expect(ics).toContain("DTSTART:20261220T170000Z");
    expect(ics).toContain("SUMMARY:Atelier\\, Flutter");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});

describe("compte à rebours", () => {
  it("dit la durée comme on la dit", () => {
    expect(dureeRestante(0)).toBeNull();
    expect(dureeRestante(5 * 60_000)).toBe("5 min");
    expect(dureeRestante((2 * 60 + 30) * 60_000)).toBe("2 h 30 min");
    expect(dureeRestante((26 * 60) * 60_000)).toBe("1 j 2 h");
    expect(dureeRestante(3 * 86_400_000 + 3_600_000)).toBe("3 jours 1 h");
  });
});
