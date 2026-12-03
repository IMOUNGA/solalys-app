import { useEffect, useState } from 'react';
import { placeSearch as defaultPlaceSearch } from '@/composition/dependencies';
import { PLACE_QUERY_MIN_LENGTH, type Place, type PlaceSearch } from '@/core/places/placeSearch';

const DEBOUNCE_MS = 300;

/**
 * Suggestions de lieux pendant la saisie : attend une courte pause avant de
 * chercher, et annule la recherche précédente si la personne continue de taper.
 * Ne dépend que du port `PlaceSearch`.
 */
export function usePlaceSuggestions(query: string, search: PlaceSearch = defaultPlaceSearch) {
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const text = query.trim();
    if (text.length < PLACE_QUERY_MIN_LENGTH) {
      setSuggestions([]);
      setLoading(false);
      setFailed(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const places = await search.suggest(text, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setSuggestions(places);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
          setFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, search]);

  return { suggestions, loading, failed };
}
