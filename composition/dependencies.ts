/**
 * Point de composition : le seul endroit qui choisit quel adaptateur réalise
 * chaque port. Pour changer de fournisseur, on ne modifie que ce fichier.
 */
import { ApiModeration } from '@/adapters/moderation/apiModeration';
import { GeoplateformePlaceSearch } from '@/adapters/places/geoplateformePlaceSearch';
import type { Moderation } from '@/core/moderation/moderation';
import type { PlaceSearch } from '@/core/places/placeSearch';

export const placeSearch: PlaceSearch = new GeoplateformePlaceSearch();
export const moderation: Moderation = new ApiModeration();
