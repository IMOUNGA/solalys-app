import type { Place, PlaceSearch } from '@/core/places/placeSearch';

/**
 * Adaptateur du port `PlaceSearch` vers le service d'adresses de l'État
 * (Géoplateforme de l'IGN, ex « API Adresse »). Gratuit, sans clé, prévu pour
 * l'autocomplétion ; couvre la France, DOM compris, et rien d'autre.
 * https://geoservices.ign.fr/documentation/services/services-geoplateforme/geocodage
 */
const ENDPOINT = 'https://data.geopf.fr/geocodage/search';
const TIMEOUT_MS = 5000;

type GeoplateformeType = 'housenumber' | 'street' | 'locality' | 'municipality';

interface GeoplateformeFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    type: GeoplateformeType;
    label: string;
    name: string;
    postcode?: string;
    city: string;
    context?: string;
  };
}

export class GeoplateformePlaceSearch implements PlaceSearch {
  constructor(private readonly fetchFn: typeof fetch = fetch) {}

  async suggest(query: string, options: { signal?: AbortSignal; limit?: number } = {}): Promise<Place[]> {
    const params = new URLSearchParams({
      q: query.trim(),
      autocomplete: '1',
      limit: String(options.limit ?? 6),
    });

    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
    const onAbort = () => timeout.abort();
    options.signal?.addEventListener('abort', onAbort);

    try {
      const response = await this.fetchFn(`${ENDPOINT}?${params}`, { signal: timeout.signal });
      if (!response.ok) throw new Error(`Recherche d'adresses indisponible (${response.status})`);
      const data = (await response.json()) as { features?: GeoplateformeFeature[] };
      return (data.features ?? []).map(toPlace);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
    }
  }
}

function toPlace(feature: GeoplateformeFeature): Place {
  const { type, label, name, postcode, city, context } = feature.properties;
  const [longitude, latitude] = feature.geometry.coordinates;
  const isAddress = type === 'housenumber' || type === 'street';
  return {
    kind: isAddress ? 'address' : 'city',
    label,
    street: isAddress ? name : undefined,
    postcode,
    city,
    country: 'France',
    context,
    latitude,
    longitude,
  };
}
