import { Logo } from "@/components/ui";

// Mise en page des écrans de connexion et d'inscription : bloc encre à gauche (ordinateur), formulaire à droite.
export default function MiseEnPageAuth({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-bloc p-12 text-sur-bloc lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgb(226_87_43/.45),transparent_70%)]"
        />
        <Logo surBloc />
        <div className="relative">
          <p className="etiquette !text-sur-bloc/60">Lomé · Communautés tech</p>
          {/* Accroche décorative : le titre de la page (h1) est celui du formulaire, à droite. */}
          <p className="titre mt-3 text-6xl">
            La place des communautés <em>tech</em> de Lomé
          </p>
          <p className="mt-5 max-w-md text-sur-bloc/75">
            Un passeport pour suivre tes événements, garder tes attestations et donner ton avis sur ce que tu as vécu.
          </p>
        </div>
        <p className="etiquette !text-sur-bloc/50">Institut français du Togo</p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="mx-auto my-auto w-full max-w-md py-10">{children}</div>
      </main>
    </div>
  );
}
