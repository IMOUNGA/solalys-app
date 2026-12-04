import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { Avatar } from '@/components/Avatar';
import { apiService } from '@/services/apiService';
import type { AttendanceHistory } from '@/types/group';

/** Historique de présence (6 mois) : tous les membres pour un responsable, soi-même sinon. */
export default function GroupAttendanceScreen() {
  const { id } = useLocalSearchParams();
  const [data, setData] = useState<AttendanceHistory | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiService.attendance
      .groupHistory(Number(id))
      .then((res) => setData(res.data))
      .catch((err) => setError(err?.response?.data?.message || "Impossible de charger l'historique"));
  }, [id]);

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader title="Présence aux réunions" subtitle="Les 6 derniers mois" />


      {error ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-base text-gray-700 dark:text-gray-300 text-center">{error}</Text>
        </View>
      ) : !data ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 }}>
          <Text className="text-sm text-gray-500 mb-3 px-1">
            {data.meetings === 0
              ? "Aucune réunion avec présence prise ces 6 derniers mois. Affichez le QR code de présence lors de la prochaine réunion."
              : `${data.meetings} réunion${data.meetings > 1 ? 's' : ''} sur ${data.months} mois. Les absences prévenues ne comptent pas dans le taux.`}
          </Text>
          <View className="bg-white rounded-2xl px-4">
          {data.members.map((m, i) => (
            <View key={m.user.id} className={`flex-row items-center gap-3 py-3 ${i > 0 ? 'border-t border-gray-100' : ''}`}>
              <Avatar uri={m.user.avatar} name={`${m.user.firstname} ${m.user.lastname}`} size={40} />
              <View className="flex-1">
                <Text className="text-sm font-semibold text-gray-900 dark:text-white">
                  {`${m.user.firstname} ${m.user.lastname}`}
                </Text>
                <Text className="text-xs text-gray-500 dark:text-gray-400">
                  {`${m.present} présent · ${m.late} retard · ${m.excused} excusé · ${m.absent} absent`}
                </Text>
              </View>
              <Text
                className="text-lg font-extrabold"
                style={{ color: m.rate === null ? '#9CA3AF' : m.rate >= 80 ? BRAND.blue : m.rate >= 50 ? '#B45309' : '#B91C1C' }}
              >
                {m.rate === null ? '—' : `${m.rate} %`}
              </Text>
            </View>
          ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
