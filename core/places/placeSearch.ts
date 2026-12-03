/**
 * Port « recherche de lieux » (architecture hexagonale).
 *
 * Le cœur de l'app et les écrans ne connaissent que ce contrat. Le fournisseur
 * réel (service d'adresses de l'État, Photon, Google…) est un adaptateur
 * branché dans `composition/dependencies.ts`, interchangeable sans toucher aux écrans.
 */

/** Une ville seule, ou une adresse précise (rue, numéro). */
export type PlaceKind = 'city' | 'address';

export interface Place {
  kind: PlaceKind;
  /** Libellé complet à afficher dans une suggestion. */
  label: string;
  /** Rue et numéro, uniquement pour une adresse. */
  street?: string;
  postcode?: string;
  city: string;
  country: string;
  /** Département, région… pour distinguer deux villes homonymes. */
  context?: string;
  latitude: number;
  longitude: number;
}

export interface PlaceSearch {
  /**
   * Suggestions pour un texte en cours de saisie. Rend une liste vide si rien
   * ne correspond ; lève une erreur si le service est injoignable.
   */
  suggest(query: string, options?: { signal?: AbortSignal; limit?: number }): Promise<Place[]>;
}

/** En dessous de ce nombre de caractères, on ne lance pas de recherche. */
export const PLACE_QUERY_MIN_LENGTH = 3;
