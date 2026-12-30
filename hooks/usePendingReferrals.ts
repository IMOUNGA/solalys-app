import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAppSelector } from '@/hooks/useRedux';
import { apiService } from '@/services/apiService';

/**
 * Recommandations reçues à traiter (à accepter ou à conclure), par groupe.
 * Relu à chaque retour sur l'écran : on vient peut-être d'en traiter une.
 */
export function usePendingReferrals(): Record<number, number> {
  const { user, status } = useAppSelector((state) => state.auth);
  const [byGroup, setByGroup] = useState<Record<number, number>>({});
  const connected = !!user && status === 'authenticated';

  useFocusEffect(
    useCallback(() => {
      if (!connected) {
        setByGroup({});
        return;
      }
      let active = true;
      apiService.referrals
        .getPending()
        .then((res) => {
          if (active) setByGroup(Object.fromEntries(res.data.map((g) => [g.groupId, g.count])));
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [connected]),
  );

  return byGroup;
}
