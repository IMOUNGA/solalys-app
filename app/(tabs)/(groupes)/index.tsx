import React, { useCallback, useState } from 'react';
import { useReconnected } from '@/lib/connectivity';
import { View, Text, ScrollView, Pressable, RefreshControl, ActivityIndicator, SafeAreaView } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { fetchMyGroupsThunk } from '@/store/thunks/groupsThunks';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { GroupCover } from '@/components/group/GroupCover';
import { usePendingReferrals } from '@/hooks/usePendingReferrals';
import { apiService } from '@/services/apiService';
import { BRAND } from '@/lib/brand';
import { weeklyRhythm } from '@/lib/rhythm';
import { shortDateTime } from '@/lib/myEvents';
import type { Group } from '@/types/group';

const FACES = 3;

function GroupCard({ group, isCreator, todo }: { group: Group; isCreator: boolean; todo: number }) {
  const members = group.groupMemberships ?? [];
  const count = group.memberCount ?? members.length;
  const meeting = group.meetings?.[0];
  const rhythm = meeting ? weeklyRhythm(meeting.dayOfWeek, meeting.startTime) : null;
  // Le serveur renvoie aussi les réunions des dernières 24 h : on garde la prochaine.
  const next = (group.events ?? []).find((e) => new Date(e.hours).getTime() >= Date.now());

  return (
    <Pressable
      onPress={() => router.push(`/(tabs)/(groupes)/${group.id}` as any)}
      className="bg-white rounded-2xl mx-3 mt-3 overflow-hidden active:opacity-90"
    >
      <View>
        <GroupCover name={group.name} image={group.images?.[0]} height={84} showBadge={false} />
        {isCreator && (
          <View className="absolute left-3 top-3 rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}>
            <Text className="text-xs font-semibold text-white">{"Vous l'avez créé"}</Text>
          </View>
        )}
        {todo > 0 && (
          <View className="absolute right-3 top-3 rounded-full px-2.5 py-1 bg-red-500">
            <Text className="text-xs font-semibold text-white">{`${todo} reco${todo > 1 ? 's' : ''} à traiter`}</Text>
          </View>
        )}
      </View>
      <View className="p-4">
        <Text className="text-lg font-bold text-gray-900" numberOfLines={1}>
          {group.name}
        </Text>
        <Text className="text-sm text-gray-500 mt-0.5" numberOfLines={1}>
          {[group.city, rhythm].filter(Boolean).join(' · ')}
        </Text>

        <View className="flex-row items-center justify-between mt-3">
          <View className="flex-row" style={{ paddingLeft: 6 }}>
            {members.slice(0, FACES).map((m) => (
              <View key={m.id} style={{ marginLeft: -6, padding: 2, borderRadius: 15, backgroundColor: '#fff' }}>
                <Avatar name={m.user ? `${m.user.firstname} ${m.user.lastname}` : '?'} uri={m.user?.avatar} size={26} />
              </View>
            ))}
            {count > FACES && (
              <View
                className="rounded-full border-2 border-white items-center justify-center"
                style={{ marginLeft: -6, width: 30, height: 30, backgroundColor: BRAND.blue }}
              >
                <Text className="text-white text-[10px] font-bold">{`+${count - FACES}`}</Text>
              </View>
            )}
          </View>
          <Text className="text-sm text-gray-500">{`${count} membre${count > 1 ? 's' : ''}`}</Text>
        </View>

        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-gray-100">
          <Text className="text-sm text-gray-500">Prochaine réunion</Text>
          <Text className="text-sm font-semibold" style={{ color: next ? BRAND.blue : '#9CA3AF' }}>
            {next ? shortDateTime(next.hours) : 'Pas encore prévue'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export default function GroupesScreen() {
  const dispatch = useAppDispatch();
  const { myGroups, status } = useAppSelector((state) => state.groups);
  const { user, status: authStatus } = useAppSelector((state) => state.auth);
  const [refreshing, setRefreshing] = useState(false);
  const pendingReferrals = usePendingReferrals();
  const [pendingInvitations, setPendingInvitations] = useState(0);

  const loadInvitations = () =>
    apiService.invitations
      .getMine()
      .then((res) => setPendingInvitations(res.data?.length || 0))
      .catch(() => {});

  // À chaque retour sur l'écran : une invitation vient peut-être d'être acceptée.
  useFocusEffect(
    useCallback(() => {
      if (user && authStatus === 'authenticated') {
        dispatch(fetchMyGroupsThunk());
        loadInvitations();
      }
    }, [dispatch, user, authStatus]),
  );

  const onRefresh = async () => {
    if (!user || authStatus !== 'authenticated') return;
    setRefreshing(true);
    await Promise.all([dispatch(fetchMyGroupsThunk()), loadInvitations()]);
    setRefreshing(false);
  };
  useReconnected(onRefresh);

  // Mes groupes d'abord, puis ceux dont je suis membre (ordre alphabétique conservé).
  const groups = [...myGroups].sort(
    (a, b) => Number(b.groupcreator === user?.id) - Number(a.groupcreator === user?.id),
  );

  const header = (
    <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <SafeAreaView>
        <View className="px-5 pt-3 pb-5 flex-row items-center justify-between">
          <Text className="text-white text-3xl font-bold">Mes groupes</Text>
          {user && (
            <Pressable
              onPress={() => router.push('/(tabs)/(groupes)/create' as any)}
              className="w-10 h-10 rounded-full items-center justify-center active:opacity-80"
              style={{ backgroundColor: BRAND.gold }}
              accessibilityLabel="Créer un groupe"
              hitSlop={6}
            >
              <IconSymbol name="plus" size={20} color="#5A3D00" />
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );

  if (!user) {
    return (
      <View className="flex-1 bg-gray-100">
        {header}
        <View className="flex-1 items-center justify-center px-8">
          <View className="bg-brand-50 rounded-full p-5 mb-4">
            <IconSymbol name="person.3.fill" size={40} color={BRAND.blue} />
          </View>
          <Text className="text-xl font-bold text-gray-900 text-center mb-2">Votre réseau d&apos;affaires</Text>
          <Text className="text-base text-gray-500 text-center mb-6">
            Connectez-vous pour retrouver vos groupes et vos invitations.
          </Text>
          <Pressable onPress={() => router.push('/(auth)')} className="rounded-2xl px-8 py-3.5 active:opacity-90" style={{ backgroundColor: BRAND.blue }}>
            <Text className="text-white font-bold text-base">Se connecter</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-100">
      {header}
      {status === 'loading' && myGroups.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Toujours accessible ; en doré quand une réponse est attendue. */}
          <Pressable
            onPress={() => router.push('/(tabs)/(groupes)/invitations' as any)}
            className={`mx-3 mt-3 rounded-2xl px-4 py-3 flex-row items-center active:opacity-80 ${pendingInvitations > 0 ? 'bg-gold-50' : 'bg-white'}`}
          >
            <IconSymbol name="envelope.fill" size={18} color={pendingInvitations > 0 ? '#9A6A00' : BRAND.blue} />
            <Text className="flex-1 ml-3 text-sm font-semibold" style={{ color: pendingInvitations > 0 ? '#7A5300' : '#111827' }}>
              {pendingInvitations > 0
                ? `${pendingInvitations} invitation${pendingInvitations > 1 ? 's' : ''} en attente`
                : 'Invitations'}
            </Text>
            {pendingInvitations > 0 ? (
              <Text className="text-sm font-semibold text-gold-600">Voir</Text>
            ) : (
              <IconSymbol name="chevron.right" size={14} color="#9CA3AF" />
            )}
          </Pressable>

          {groups.length === 0 ? (
            <View className="bg-white rounded-2xl mx-3 mt-3 p-6 items-center">
              <View className="bg-brand-50 rounded-full p-4 mb-3">
                <IconSymbol name="person.3.fill" size={32} color={BRAND.blue} />
              </View>
              <Text className="text-lg font-bold text-gray-900 text-center mb-1">Rejoignez votre premier groupe</Text>
              <Text className="text-sm text-gray-500 text-center mb-5">
                Les groupes fonctionnent sur invitation : demandez à un membre de vous inviter, ou créez le vôtre.
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/(trouver)' as any)}
                className="self-stretch rounded-2xl py-3.5 active:opacity-90"
                style={{ backgroundColor: BRAND.blue }}
              >
                <Text className="text-white text-center font-bold text-base">Découvrir des groupes</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/(tabs)/(groupes)/create' as any)} className="mt-3 py-1">
                <Text className="text-sm font-semibold text-brand">Créer un groupe</Text>
              </Pressable>
            </View>
          ) : (
            groups.map((g) => <GroupCard key={g.id} group={g} isCreator={g.groupcreator === user.id} todo={pendingReferrals[g.id] ?? 0} />)
          )}
        </ScrollView>
      )}
    </View>
  );
}
