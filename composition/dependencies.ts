/**
 * Point de composition : le seul endroit qui choisit quel adaptateur réalise
 * chaque port. Pour changer de fournisseur, on ne modifie que ce fichier.
 */
import { GeoplateformePlaceSearch } from '@/adapters/places/geoplateformePlaceSearch';
import type { PlaceSearch } from '@/core/places/placeSearch';

export const placeSearch: PlaceSearch = new GeoplateformePlaceSearch();
