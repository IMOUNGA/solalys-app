import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { BRAND } from '@/lib/brand';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppSelector } from '@/hooks/useRedux';
import { apiService } from '@/services/apiService';
import { setPostAuthRedirect, clearPostAuthRedirect } from '@/lib/postAuthRedirect';
import { ATTENDANCE_LABEL } from '@/lib/attendance';
import type { AttendanceStatus } from '@/types/event';

/**
 * Ouvert en scannant le QR code de présence avec l'appareil photo
 * (lien universel https://solalys.com/presence/<réunion>/<code>).
 */
export default function CheckInScreen() {
  const { eventId, code } = useLocalSearchParams<{ eventId: string; code: string }>();
  const { user, status: authStatus } = useAppSelector((state) => state.auth);
  const [result, setResult] = useState<{ status: AttendanceStatus; already: boolean; eventName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (!eventId || !code || sent.current) return;
    if (!user) {
      // Pas connecté : on garde le lien pour pointer juste après la connexion.
      if (authStatus !== 'loading') {
        setPostAuthRedirect(`/presence/${eventId}/${code}`);
        router.replace('/(auth)/sign-in' as any);
      }
      return;
    }
    sent.current = true;
    clearPostAuthRedirect();
    apiService.attendance
      .checkIn(Number(eventId), String(code))
      .then((res) => {
        setResult({ status: res.data.status, already: res.data.alreadyCheckedIn, eventName: res.data.eventName });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      })
      .catch((err) => {
        setError(err?.response?.data?.message || "Impossible d'enregistrer votre présence");
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      });
  }, [eventId, code, user, authStatus]);

  const goToEvent = () => router.replace(`/(tabs)/(trouver)/${eventId}` as any, { withAnchor: true });

  // Même univers que l'écran du QR code : dégradé bleu, carte blanche au centre.
  return (
    <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View className="flex-1 items-center justify-center px-6">
          <View className="bg-white rounded-3xl p-8 items-center self-stretch">
            {!result && !error && (
              <>
                <ActivityIndicator size="large" color={BRAND.blue} />
                <Text className="text-gray-500 mt-4 text-center">Enregistrement de votre présence…</Text>
              </>
            )}
            {result && (
              <>
                <View className="rounded-full p-5" style={{ backgroundColor: result.status === 'late' ? '#FFF6E0' : '#EEF2FF' }}>
                  <IconSymbol
                    name="checkmark.circle.fill"
                    size={56}
                    color={result.status === 'late' ? BRAND.gold : BRAND.blue}
                  />
                </View>
                <Text className="text-2xl font-extrabold text-gray-900 mt-5 text-center">
                  {result.already ? 'Présence déjà enregistrée' : 'Bienvenue !'}
                </Text>
                <Text className="text-base text-gray-600 mt-2 text-center">
                  {`${ATTENDANCE_LABEL[result.status]} · ${result.eventName}`}
                </Text>
              </>
            )}
            {error && (
              <>
                <View className="rounded-full p-5 bg-red-50">
                  <IconSymbol name="xmark.circle.fill" size={56} color="#DC2626" />
                </View>
                <Text className="text-lg font-bold text-gray-900 mt-5 text-center">{error}</Text>
              </>
            )}
            {(result || error) && (
              <Pressable
                onPress={goToEvent}
                className="mt-6 self-stretch rounded-2xl py-3.5 active:opacity-90"
                style={{ backgroundColor: BRAND.blue }}
              >
                <Text className="text-white text-center font-bold text-base">Voir la réunion</Text>
              </Pressable>
            )}
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
