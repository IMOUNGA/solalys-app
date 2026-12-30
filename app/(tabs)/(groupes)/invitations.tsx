import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, RefreshControl, Image } from 'react-native';
import { router } from 'expo-router';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { GroupBadge } from '@/components/group/GroupCover';
import { useAppDispatch } from '@/hooks/useRedux';
import { fetchMyGroupsThunk } from '@/store/thunks/groupsThunks';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { ReportButton } from '@/components/moderation/ReportButton';
import { useBlocksChanged } from '@/hooks/useBlocksChanged';
import { apiService } from '@/services/apiService';
import { BRAND } from '@/lib/brand';
import { weeklyRhythm } from '@/lib/rhythm';

interface PendingInvitation {
  id: number;
  group: {
    id: number;
    name: string;
    city: string;
    country: string;
    images?: string[];
    memberCount?: number;
    meetings?: { dayOfWeek: number; startTime: string }[];
  };
  invitedBy: { id: number; firstname: string; lastname: string };
  createdat: string;
}

/** « aujourd'hui », « hier », « il y a 3 jours », « il y a 2 semaines » */
function since(iso: string, now = new Date()): string {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(new Date(iso))) / 86_400_000);
  if (diff <= 0) return "aujourd'hui";
  if (diff === 1) return 'hier';
  if (diff < 14) return `il y a ${diff} jours`;
  return `il y a ${Math.round(diff / 7)} semaines`;
}

/** « Paris · Mardis à 8h00 · 7 membres » */
function groupLine(group: PendingInvitation['group']): string {
  const m = group.meetings?.[0];
  const rhythm = m ? weeklyRhythm(m.dayOfWeek, m.startTime)?.replace('Tous les ', '') : null;
  const count = group.memberCount;
  return [
    group.city,
    rhythm ? rhythm.charAt(0).toUpperCase() + rhythm.slice(1) : null,
    count !== undefined ? `${count} membre${count > 1 ? 's' : ''}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export default function InvitationsScreen() {
  const [invitations, setInvitations] = useState<PendingInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const dispatch = useAppDispatch();
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();

  const load = useCallback(async () => {
    try {
      const response = await apiService.invitations.getMine();
      setInvitations(response.data || []);
    } catch {
      // silencieux : l'écran affichera juste une liste vide
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await load();
      setLoading(false);
    })();
  }, [load]);

  useBlocksChanged(load);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleAccept = async (invitation: PendingInvitation) => {
    setProcessingId(invitation.id);
    try {
      await apiService.invitations.accept(invitation.id);
      showSuccess(`Vous avez rejoint ${invitation.group.name} !`);
      setInvitations((prev) => prev.filter((i) => i.id !== invitation.id));
      dispatch(fetchMyGroupsThunk());
      router.replace(`/(tabs)/(groupes)/${invitation.group.id}` as any);
    } catch (error: any) {
      showError(error?.response?.data?.message || "Impossible d'accepter cette invitation");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDecline = async (invitation: PendingInvitation) => {
    setProcessingId(invitation.id);
    try {
      await apiService.invitations.decline(invitation.id);
      setInvitations((prev) => prev.filter((i) => i.id !== invitation.id));
    } catch (error: any) {
      showError(error?.response?.data?.message || 'Impossible de refuser cette invitation');
    } finally {
      setProcessingId(null);
    }
  };

  const renderInvitation = ({ item }: { item: PendingInvitation }) => {
    const isProcessing = processingId === item.id;
    const image = item.group.images?.[0];

    return (
      <View className="bg-white rounded-2xl mx-4 mb-3 p-4">
        <Pressable
          onPress={() => router.push(`/(tabs)/(groupes)/${item.group.id}` as any)}
          className="flex-row items-center gap-3 active:opacity-70"
        >
          {image ? (
            <Image source={{ uri: image }} style={{ width: 44, height: 44, borderRadius: 12 }} />
          ) : (
            <GroupBadge name={item.group.name} size={44} inverted />
          )}
          <View className="flex-1">
            <Text className="text-base font-bold text-gray-900" numberOfLines={1}>
              {item.group.name}
            </Text>
            <Text className="text-sm text-gray-500 mt-0.5" numberOfLines={1}>
              {groupLine(item.group)}
            </Text>
          </View>
          <IconSymbol name="chevron.right" size={14} color="#9CA3AF" />
        </Pressable>

        <View className="flex-row items-center gap-2 mt-3">
          <Text className="flex-1 text-sm text-gray-600">
            {'Invité par '}
            <Text className="font-semibold text-gray-900">{`${item.invitedBy.firstname} ${item.invitedBy.lastname}`}</Text>
            {` · ${since(item.createdat)}`}
          </Text>
          <ReportButton
            variant="dots"
            target={{ type: 'invitation', id: item.id }}
            title={`Invitation de ${item.group.name}`}
            author={`${item.invitedBy.firstname} ${item.invitedBy.lastname}`}
          />
        </View>

        <View className="flex-row gap-2 mt-3">
          <Pressable
            onPress={() => handleDecline(item)}
            disabled={isProcessing}
            className={`flex-1 py-3 rounded-xl border border-gray-200 items-center ${isProcessing ? 'opacity-50' : 'active:bg-gray-50'}`}
          >
            <Text className="text-gray-600 font-semibold">Refuser</Text>
          </Pressable>
          <Pressable
            onPress={() => handleAccept(item)}
            disabled={isProcessing}
            className={`flex-1 py-3 rounded-xl items-center ${isProcessing ? 'opacity-50' : 'active:opacity-80'}`}
            style={{ backgroundColor: BRAND.blue }}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text className="text-white font-semibold">Rejoindre</Text>
            )}
          </Pressable>
        </View>
      </View>
    );
  };

  const count = invitations.length;

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader
        title="Invitations"
        subtitle={loading ? undefined : count > 0 ? `${count} en attente` : 'Aucune invitation en attente'}
      />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <FlatList
          data={invitations}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderInvitation}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={BRAND.blue} />}
          ListFooterComponent={
            count > 0 ? (
              <Text className="text-sm text-gray-500 text-center px-8 mt-1">
                Appuyez sur un groupe pour voir sa fiche avant de répondre.
              </Text>
            ) : null
          }
          ListEmptyComponent={
            <View className="bg-white rounded-2xl mx-4 p-6 items-center">
              <View className="bg-brand-50 rounded-full p-4 mb-3">
                <IconSymbol name="envelope.fill" size={28} color={BRAND.blue} />
              </View>
              <Text className="text-lg font-bold text-gray-900 text-center mb-1">Pas d&apos;invitation pour l&apos;instant</Text>
              <Text className="text-sm text-gray-500 text-center">
                Quand un membre vous invitera dans son groupe, l&apos;invitation apparaîtra ici.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
