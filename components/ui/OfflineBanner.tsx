import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsOffline } from '@/lib/connectivity';
import { apiService } from '@/services/apiService';

const RETRY_EVERY_MS = 10_000;

/** Prévient que les écrans peuvent être vides ou anciens, faute de connexion. */
export function OfflineBanner() {
  const offline = useIsOffline();
  const insets = useSafeAreaInsets();
  const [checking, setChecking] = useState(false);

  // Le résultat est lu par le client API, qui met à jour l'état de connexion.
  const check = useCallback(() => apiService.events.getAll(1, 1).catch(() => {}), []);

  useEffect(() => {
    if (!offline) return;
    const timer = setInterval(check, RETRY_EVERY_MS);
    return () => clearInterval(timer);
  }, [offline, check]);

  if (!offline) return null;

  const retry = async () => {
    setChecking(true);
    await check();
    setChecking(false);
  };

  return (
    <View
      className="bg-gray-900 flex-row items-center px-5 pt-3"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
      accessibilityLiveRegion="polite"
    >
      <View className="flex-1 mr-3">
        <Text className="text-white text-sm font-semibold">Pas de connexion</Text>
        <Text className="text-gray-300 text-xs mt-0.5">Les informations affichées peuvent être incomplètes.</Text>
      </View>
      <Pressable onPress={retry} disabled={checking} hitSlop={8} accessibilityRole="button" className="bg-white/20 rounded-lg px-3 py-2">
        {checking ? <ActivityIndicator size="small" color="#fff" /> : <Text className="text-white text-sm font-semibold">Réessayer</Text>}
      </Pressable>
    </View>
  );
}
