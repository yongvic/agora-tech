import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte, MessageSucces } from "@/components/ui";
import { lireJeton } from "@/lib/canaux/jetons";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Lettre d'info", robots: { index: false } };

async function desabonner(formData: FormData) {
  "use server";
  const jeton = String(formData.get("jeton") ?? "");
  const id = lireJeton("desabonner", jeton);
  if (!id) return;
  await db.user.updateMany({ where: { id }, data: { lettreInfo: false } });
  revalidatePath(`/desabonner/${jeton}`);
}

export default function PageDesabonner(props: PageProps<"/desabonner/[jeton]">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-lg flex-1 px-5 py-12">
        <h1 className="titre text-4xl">
          Lettre <em>d&apos;info</em>
        </h1>
        <Suspense fallback={<Chargement />}>
          <Contenu params={props.params} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: { params: PageProps<"/desabonner/[jeton]">["params"] }) {
  const jeton = (await params).jeton;
  const id = lireJeton("desabonner", jeton);
  const u = id ? await db.user.findUnique({ where: { id }, select: { lettreInfo: true } }) : null;
  if (!u) return <p className="mt-4 text-sm">Ce lien n&apos;est pas valable.</p>;
  if (!u.lettreInfo) {
    return (
      <div className="mt-6">
        <MessageSucces>Tu ne reçois plus la lettre d&apos;info. Tu peux t&apos;y réabonner depuis ton passeport.</MessageSucces>
      </div>
    );
  }
  return (
    <Carte className="mt-6 p-5">
      <p className="text-sm">Tu ne recevras plus la lettre d&apos;info hebdomadaire. Les messages liés à tes inscriptions continueront d&apos;arriver.</p>
      <form action={desabonner} className="mt-4">
        <input type="hidden" name="jeton" value={jeton} />
        <button type="submit" className="min-h-12 rounded-full bg-bloc px-5 font-bold text-sur-bloc">
          Me désabonner
        </button>
      </form>
    </Carte>
  );
}
