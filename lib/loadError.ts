/** Le contenu demandé n'existe plus (404), à distinguer d'un problème de réseau. */
export function isGone(error: { message?: string } | string | null | undefined): boolean {
  const message = typeof error === 'string' ? error : error?.message;
  return /\b404\b/.test(message ?? '');
}
