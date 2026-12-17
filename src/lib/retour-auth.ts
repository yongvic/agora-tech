export function cheminSur(suite: FormDataEntryValue | string | null | undefined) {
  if (typeof suite !== "string" || !/^\/(?!\/)/.test(suite) || /[\\\s\u0000-\u001f]/u.test(suite)) return null;
  const origine = "https://agora.invalid";
  const url = new URL(suite, origine);
  return url.origin === origine && !url.pathname.startsWith("//") ? url.pathname + url.search + url.hash : null;
}

export function avecSuite(page: string, suite?: string | null) {
  return suite ? `${page}?suite=${encodeURIComponent(suite)}` : page;
}
