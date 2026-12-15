import "server-only";
import { demanderIA, iaActive } from "@/lib/ia/gemini";
import {
  SCHEMA_ECLAIRCISSEMENT,
  consigneEclaircissement,
  interpreterEclaircissement,
  joindreEclaircissement,
  meriteEclaircissement,
  retenirPhrase,
} from "./eclaircir";

// Une phrase de plus, ou les réponses telles quelles si l'IA est absente, trop lente, ou peu sûre.
export async function avecEclaircissement(dit: string, reponses: string[]): Promise<string[]> {
  if (!iaActive || !meriteEclaircissement(dit, reponses)) return reponses;
  const lu = await demanderIA({
    parties: [consigneEclaircissement(dit, reponses.join("\n"))],
    schema: SCHEMA_ECLAIRCISSEMENT,
    interpreter: interpreterEclaircissement,
    delaiTotalMs: 8_000,
    delaiModeleMs: 6_000,
    temperature: 0,
  });
  const phrase = lu ? retenirPhrase(lu.phrase, dit, reponses) : null;
  return joindreEclaircissement(reponses, phrase);
}
