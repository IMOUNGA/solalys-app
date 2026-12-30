/**
 * Lit un montant saisi à la main : « 1500 », « 1 500 », « 1500,50 », « 1 500 € ».
 * Renvoie null si l'écriture est ambiguë (« 1.500 », « 1500,555 ») : mieux vaut
 * redemander que d'enregistrer un mauvais montant sans prévenir.
 */
export function parseAmount(input: string): number | null {
  const clean = input.replace(/[\s\u00A0\u202F€]/g, '');
  if (!/^\d+([.,]\d{1,2})?$/.test(clean)) return null;
  const amount = Number(clean.replace(',', '.'));
  return amount > 0 ? amount : null;
}

/** Pendant la saisie : seuls les chiffres et le séparateur décimal passent. */
export const amountInputOnly = (text: string) => text.replace(/[^\d.,]/g, '');

export const AMOUNT_ERROR = 'Merci de saisir un montant valide, par exemple 1500 ou 1500,50';

/** « 1 500 € » pour un montant rond, « 1 500,50 € » sinon. */
export function formatMoney(amount: number): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  const text = amount.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${text} €`;
}
