/** « www.monclub.fr » devient « https://www.monclub.fr ». Vide = pas de lien (null). */
export function normalizeWebLink(input: string): string | null {
  const link = input.trim();
  if (!link) return null;
  return /^https?:\/\//i.test(link) ? link : `https://${link}`;
}
