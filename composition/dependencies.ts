/**
 * Point de composition : le seul endroit qui choisit quel adaptateur réalise
 * chaque port. Pour changer de fournisseur, on ne modifie que ce fichier.
 */
import { ApiAccountAccess } from '@/adapters/account/apiAccountAccess';
import { ApiModeration } from '@/adapters/moderation/apiModeration';
import { GeoplateformePlaceSearch } from '@/adapters/places/geoplateformePlaceSearch';
import type { AccountAccess } from '@/core/account/accountAccess';
import type { Moderation } from '@/core/moderation/moderation';
import type { PlaceSearch } from '@/core/places/placeSearch';

export const placeSearch: PlaceSearch = new GeoplateformePlaceSearch();
export const accountAccess: AccountAccess = new ApiAccountAccess();
export const moderation: Moderation = new ApiModeration();
