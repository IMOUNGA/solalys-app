import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { FormBlock } from '@/components/event/form/FormBlock';
import { GradientHeader, eventSubtitle } from '@/components/ui/GradientHeader';
import { apiService } from '@/services/apiService';
import { useAlert, useErrorAlert } from '@/hooks/useAlert';
import { ATTENDANCE_COLOR, ATTENDANCE_LABEL } from '@/lib/attendance';
import { BRAND } from '@/lib/brand';
import type { AttendanceSheet, AttendanceStatus } from '@/types/event';

type Member = AttendanceSheet['members'][number];

const GUEST_COLOR = '#DB2777';
const SEGMENT = {
  present: '#16A34A',
  late: BRAND.gold,
  excused: '#6366F1',
} as const;

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Feuille de présence d'une réunion ; les responsables peuvent pointer à la main. */
export default function AttendanceSheetScreen() {
  const { id } = useLocalSearchParams();
  const eventId = Number(id);
  const [sheet, setSheet] = useState<AttendanceSheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const { showAlert } = useAlert();
  const showError = useErrorAlert();

  const load = useCallback(async () => {
    try {
      const res = await apiService.attendance.sheet(eventId);
      setSheet(res.data);
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Impossible de charger la liste de présence');
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const canMarkNow = sheet ? sheet.canManage && Date.now() >= new Date(sheet.opensAt).getTime() : false;

  const setStatus = async (userId: number, status: AttendanceStatus | null) => {
    setBusyId(userId);
    try {
      if (status) await apiService.attendance.mark(eventId, userId, status);
      else await apiService.attendance.reset(eventId, userId);
      await load();
    } catch (err: any) {
      showError(err?.response?.data?.message || 'Impossible de modifier le pointage');
    } finally {
      setBusyId(null);
    }
  };

  const openMenu = (member: Member) => {
    if (!canMarkNow) return;
    const statuses: AttendanceStatus[] = ['present', 'late', 'excused', 'absent'];
    showAlert({
      title: `${member.user.firstname} ${member.user.lastname}`,
      message: 'Pointer à la main',
      buttons: [
        ...statuses.map((s) => ({ text: ATTENDANCE_LABEL[s], style: 'default' as const, onPress: () => setStatus(member.user.id, s) })),
        ...(member.status ? [{ text: 'Effacer', style: 'destructive' as const, onPress: () => setStatus(member.user.id, null) }] : []),
        { text: 'Annuler', style: 'cancel' as const },
      ],
    });
  };

  const qrButton = sheet?.canManage ? (
    <Pressable
      onPress={() => router.push(`/(tabs)/(trouver)/${eventId}/qr` as any)}
      hitSlop={8}
      className="flex-row items-center bg-white/20 rounded-full px-3 py-2 active:opacity-80"
      accessibilityLabel="Afficher le QR code"
    >
      <IconSymbol name="qrcode" size={15} color="#fff" />
      <Text className="text-white text-sm font-semibold ml-1.5">QR code</Text>
    </Pressable>
  ) : undefined;

  if (error || !sheet) {
    return (
      <View className="flex-1 bg-gray-100">
        <GradientHeader title="Présence" />
        <View className="flex-1 items-center justify-center px-8">
          {error ? (
            <Text className="text-base text-gray-700 text-center">{error}</Text>
          ) : (
            <ActivityIndicator size="large" color={BRAND.blue} />
          )}
        </View>
      </View>
    );
  }

  const { summary } = sheet;
  const arrived = summary.present + summary.late;
  const notYet = sheet.members.filter((m) => !m.status);
  const here = sheet.members.filter((m) => m.status === 'present' || m.status === 'late');
  const excused = sheet.members.filter((m) => m.status === 'excused');
  const absent = sheet.members.filter((m) => m.status === 'absent');
  const pct = (n: number) => (summary.total ? (n / summary.total) * 100 : 0);

  const renderMember = (m: Member, i: number, withQuickMark = false) => {
    const color = m.status ? ATTENDANCE_COLOR[m.status] : null;
    const detail =
      m.status === 'excused' && m.note
        ? `Remplacé(e) par ${m.note}`
        : m.checkedInAt
          ? `Arrivé(e) à ${hhmm(m.checkedInAt)}`
          : m.user.metier || '';
    return (
      <Pressable
        key={m.user.id}
        onPress={() => openMenu(m)}
        disabled={!canMarkNow}
        className={`flex-row items-center py-2.5 active:opacity-70 ${i > 0 ? 'border-t border-gray-100' : ''}`}
      >
        <Avatar uri={m.user.avatar} name={`${m.user.firstname} ${m.user.lastname}`} size={40} />
        <View className="flex-1 ml-3">
          <Text className="text-base font-semibold text-gray-900">{`${m.user.firstname} ${m.user.lastname}`}</Text>
          {!!detail && (
            <Text className="text-sm text-gray-500" numberOfLines={1}>
              {detail}
            </Text>
          )}
        </View>
        {busyId === m.user.id ? (
          <ActivityIndicator size="small" color={BRAND.blue} />
        ) : withQuickMark && canMarkNow ? (
          <Pressable
            onPress={() => setStatus(m.user.id, 'present')}
            hitSlop={6}
            className="border border-green-600 rounded-full px-3 py-1.5 active:bg-green-50"
            accessibilityLabel={`Pointer ${m.user.firstname} présent`}
          >
            <Text className="text-sm font-semibold text-green-700">Pointer</Text>
          </Pressable>
        ) : color ? (
          <View style={{ backgroundColor: color.bg }} className="rounded-full px-2.5 py-1">
            <Text style={{ color: color.text }} className="text-xs font-semibold">
              {ATTENDANCE_LABEL[m.status!]}
            </Text>
          </View>
        ) : null}
      </Pressable>
    );
  };

  const Legend = ({ color, label }: { color: string; label: string }) => (
    <View className="flex-row items-center mr-3 mt-1">
      <View style={{ backgroundColor: color }} className="w-2 h-2 rounded-full mr-1.5" />
      <Text className="text-xs text-gray-500">{label}</Text>
    </View>
  );

  return (
    <View className="flex-1 bg-gray-100">
      <GradientHeader title="Présence" subtitle={eventSubtitle(sheet.event.name, sheet.event.hours)} right={qrButton} />

      <ScrollView
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {/* Bilan */}
        <FormBlock title="Bilan">
          <View className="flex-row items-baseline">
            <Text className="text-3xl font-bold text-brand">{arrived}</Text>
            <Text className="text-base text-gray-500 ml-2">
              {`arrivé${arrived > 1 ? 's' : ''} sur ${summary.total} membre${summary.total > 1 ? 's' : ''}`}
            </Text>
          </View>
          <View className="flex-row h-2 rounded-full overflow-hidden bg-brand-50 mt-3">
            <View style={{ width: `${pct(summary.present)}%`, backgroundColor: SEGMENT.present }} />
            <View style={{ width: `${pct(summary.late)}%`, backgroundColor: SEGMENT.late }} />
            <View style={{ width: `${pct(summary.excused)}%`, backgroundColor: SEGMENT.excused }} />
          </View>
          <View className="flex-row flex-wrap mt-2">
            <Legend color={SEGMENT.present} label={`${summary.present} à l'heure`} />
            {summary.late > 0 && <Legend color={SEGMENT.late} label={`${summary.late} en retard`} />}
            {summary.excused > 0 && <Legend color={SEGMENT.excused} label={`${summary.excused} prévenu${summary.excused > 1 ? 's' : ''}`} />}
            <Legend
              color="#D1D5DB"
              label={`${summary.absent + summary.unknown} ${sheet.finalized ? 'absent' : 'pas là'}${sheet.finalized && summary.absent + summary.unknown > 1 ? 's' : ''}`}
            />
            {summary.guests > 0 && <Legend color={GUEST_COLOR} label={`${summary.guests} invité${summary.guests > 1 ? 's' : ''}`} />}
          </View>
          {sheet.canManage && !canMarkNow && (
            <Text className="text-sm text-gray-500 mt-3">
              {`Le pointage ouvre à ${hhmm(sheet.opensAt)}, 30 minutes avant le début.`}
            </Text>
          )}
        </FormBlock>

        {notYet.length > 0 && (
          <FormBlock title={`${sheet.finalized ? 'Non pointés' : 'Pas encore là'} · ${notYet.length}`}>
            {notYet.map((m, i) => renderMember(m, i, true))}
            {canMarkNow && (
              <Text className="text-xs text-gray-400 mt-2">
                Touchez un nom pour les autres choix : en retard, prévenu, absent.
              </Text>
            )}
          </FormBlock>
        )}

        {here.length > 0 && (
          <FormBlock title={`Arrivés · ${here.length}`}>{here.map((m, i) => renderMember(m, i))}</FormBlock>
        )}

        {excused.length > 0 && (
          <FormBlock title={`Absences prévenues · ${excused.length}`}>{excused.map((m, i) => renderMember(m, i))}</FormBlock>
        )}

        {absent.length > 0 && (
          <FormBlock title={`Absents · ${absent.length}`}>{absent.map((m, i) => renderMember(m, i))}</FormBlock>
        )}

        {sheet.guests.length > 0 && (
          <FormBlock title={`Invités venus · ${sheet.guests.length}`}>
            {sheet.guests.map((g, i) => (
              <View key={g.id} className={`flex-row items-center py-2.5 ${i > 0 ? 'border-t border-gray-100' : ''}`}>
                <View className="w-10 h-10 rounded-full bg-pink-100 items-center justify-center">
                  <Text className="text-sm font-semibold text-pink-700">
                    {`${g.firstname[0] ?? ''}${g.lastname[0] ?? ''}`.toUpperCase()}
                  </Text>
                </View>
                <View className="flex-1 ml-3">
                  <Text className="text-base font-semibold text-gray-900">{`${g.firstname} ${g.lastname}`}</Text>
                  {!!g.metier && <Text className="text-sm text-gray-500">{g.metier}</Text>}
                </View>
              </View>
            ))}
          </FormBlock>
        )}

        {sheet.members.length === 0 && (
          <FormBlock title="Membres">
            <Text className="text-base text-gray-500 py-2">Aucun membre dans ce groupe.</Text>
          </FormBlock>
        )}
      </ScrollView>
    </View>
  );
}

