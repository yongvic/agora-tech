// Stub de next/cache : hors de Next, le cache et ses invalidations n'ont pas d'effet.
const rien = (...args: unknown[]) => void args;
export const cacheTag = rien;
export const cacheLife = rien;
export const updateTag = rien;
export const revalidateTag = rien;
export const revalidatePath = rien;
export const io = async () => {};
