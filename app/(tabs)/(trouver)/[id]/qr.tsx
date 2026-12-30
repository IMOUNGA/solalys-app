import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useKeepAwake } from 'expo-keep-awake';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { QrCode } from '@/components/QrCode';
import { useSmartBack } from '@/hooks/useSmartBack';
import { apiService } from '@/services/apiService';
import { BRAND } from '@/lib/brand';
import type { AttendanceSheet } from '@/types/event';

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * QR code de présence affiché par un responsable à l'entrée de la réunion.
 * Il change toutes les 30 s : une photo envoyée à un absent ne sert à rien.
 */
export default function AttendanceQrScreen() {
  useKeepAwake();
  const { id } = useLocalSearchParams();
  const eventId = Number(id);
  const goBack = useSmartBack();
  const { width } = useWindowDimensions();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msLeft, setMsLeft] = useState(30000);
  const [period, setPeriod] = useState(30000);
  const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
  const [closesAt, setClosesAt] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextAt = useRef(0);

  const loadCode = useCallback(async () => {
    try {
      const res = await apiService.attendance.qr(eventId);
      setUrl(res.data.url);
      setClosesAt(res.data.closesAt);
      setError(null);
      // Un peu avant le changement côté serveur, au moins toutes les 5 s en cas de décalage.
      const delay = Math.max(1000, res.data.refreshInMs + 300);
      nextAt.current = Date.now() + delay;
      setPeriod(Math.max(delay, 30000));
      timer.current = setTimeout(loadCode, delay);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Impossible d’afficher le QR code');
      setUrl(null);
    }
  }, [eventId]);

  useEffect(() => {
    loadCode();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [loadCode]);

  // Compte à rebours et compteur de présents (rafraîchi toutes les 5 s).
  useEffect(() => {
    const tick = setInterval(() => setMsLeft(Math.max(0, nextAt.current - Date.now())), 500);
    const loadSheet = () =>
      apiService.attendance
        .sheet(eventId)
        .then((res) => setSheet(res.data))
        .catch(() => {});
    loadSheet();
    const poll = setInterval(loadSheet, 5000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [eventId]);

  const qrSize = Math.min(width - 112, 320);
  const summary = sheet?.summary;
  const arrived = summary ? summary.present + summary.late : 0;
  const extras = summary
    ? [
        summary.excused ? `${summary.excused} prévenu${summary.excused > 1 ? 's' : ''}` : null,
        summary.guests ? `${summary.guests} invité${summary.guests > 1 ? 's' : ''}` : null,
      ].filter(Boolean)
    : [];

  return (
    <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View className="flex-row items-center justify-between px-5 pt-2">
          <Pressable
            onPress={goBack}
            className="bg-white/20 rounded-full w-9 h-9 items-center justify-center"
            accessibilityLabel="Fermer"
          >
            <IconSymbol name="xmark" size={18} color="#fff" />
          </Pressable>
          {closesAt && (
            <Text className="text-sm" style={{ color: BRAND.blueMuted }}>
              {`Pointage ouvert jusqu'à ${hhmm(closesAt)}`}
            </Text>
          )}
        </View>

        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-white text-3xl font-bold">Bienvenue !</Text>
          {sheet && (
            <Text className="text-base mt-1 text-center" style={{ color: BRAND.blueMuted }} numberOfLines={1}>
              {sheet.event.name}
            </Text>
          )}

          <View className="bg-white rounded-3xl p-6 mt-6 items-center" style={{ minWidth: qrSize + 48, minHeight: qrSize + 48 }}>
            {error ? (
              <View className="items-center justify-center" style={{ width: qrSize, minHeight: qrSize }}>
                <IconSymbol name="exclamationmark.triangle.fill" size={40} color="#F59E0B" />
                <Text className="text-base font-semibold text-gray-900 mt-4 text-center">{error}</Text>
                <Pressable onPress={loadCode} className="mt-6 px-6 py-3 rounded-xl bg-brand active:opacity-80">
                  <Text className="text-white font-semibold">Réessayer</Text>
                </Pressable>
              </View>
            ) : !url ? (
              <View className="items-center justify-center" style={{ width: qrSize, height: qrSize }}>
                <ActivityIndicator size="large" color={BRAND.blue} />
              </View>
            ) : (
              <>
                <QrCode value={url} size={qrSize} />
                <Text className="text-base text-gray-700 mt-4">{"Scannez avec l'appareil photo"}</Text>
                <View className="h-1 bg-brand-50 rounded-full overflow-hidden mt-3 self-stretch">
                  <View
                    className="h-full bg-brand rounded-full"
                    style={{ width: `${Math.min(100, (msLeft / period) * 100)}%` }}
                  />
                </View>
                <Text className="text-xs text-gray-400 mt-1.5">{`Nouveau code dans ${Math.ceil(msLeft / 1000)} s`}</Text>
              </>
            )}
          </View>

          {summary && (
            <View className="items-center mt-6">
              <Text className="text-white text-lg">
                <Text className="text-4xl font-bold" style={{ color: BRAND.gold }}>{arrived}</Text>
                {` arrivé${arrived > 1 ? 's' : ''} sur ${summary.total}`}
              </Text>
              {extras.length > 0 && (
                <Text className="text-sm mt-0.5" style={{ color: BRAND.blueMuted }}>
                  {extras.join(' · ')}
                </Text>
              )}
            </View>
          )}
        </View>

        <View className="px-6 pb-4">
          <Pressable
            onPress={() => router.push(`/(tabs)/(trouver)/${eventId}/presence` as any)}
            className="rounded-2xl border border-white/50 py-4 active:bg-white/10"
          >
            <Text className="text-center font-semibold text-white text-base">Liste de présence</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
