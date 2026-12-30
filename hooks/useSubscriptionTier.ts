import { useCallback, useEffect, useState } from 'react';
import { useAppSelector } from '@/hooks/useRedux';
import { useReconnected } from '@/lib/connectivity';
import { apiService } from '@/services/apiService';

export type SubscriptionTier = 'gratuit' | 'pro' | 'organisateur';

// Dernier palier connu : une coupure réseau ne doit pas faire passer un abonné
// pour un compte gratuit. Null = pas encore lu.
const lastKnown = new Map<number, SubscriptionTier>();

async function readTier(userId: number | undefined): Promise<SubscriptionTier | null> {
  if (!userId) return 'gratuit';
  try {
    const res = await apiService.users.getSubscription();
    const tier: SubscriptionTier = res.data?.subscriptionTier ?? 'gratuit';
    lastKnown.set(userId, tier);
    return tier;
  } catch {
    return lastKnown.get(userId) ?? null;
  }
}

/**
 * Vérifie le palier d'abonnement côté client, pour bloquer l'accès à un
 * écran/formulaire AVANT que l'utilisateur perde du temps à le remplir —
 * plutôt que de le laisser soumettre et découvrir le 403 après coup.
 */
export function useSubscriptionTier() {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const [tier, setTier] = useState<SubscriptionTier | null>(null);
  const [loading, setLoading] = useState(true);

  // Relu à chaque changement de compte : l'écran peut être déjà ouvert au
  // moment de la connexion.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    readTier(userId).then((value) => {
      if (cancelled) return;
      setTier(value);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  /** Relit le palier (après un achat, ou en tirant pour actualiser). */
  const refresh = useCallback(async () => {
    const value = await readTier(userId);
    setTier(value);
    return value;
  }, [userId]);

  useReconnected(refresh);

  return {
    tier,
    loading,
    refresh,
    hasPro: tier === 'pro' || tier === 'organisateur',
    hasOrganisateur: tier === 'organisateur',
  };
}
