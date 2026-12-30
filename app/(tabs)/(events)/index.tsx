import React, { useCallback, useMemo, useState } from 'react';
import { useReconnected } from '@/lib/connectivity';
import { View, Text, ScrollView, Pressable, RefreshControl, ActivityIndicator, SafeAreaView, Image, Linking, Platform } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { fetchMyParticipationsThunk, fetchMyEventsThunk, deleteEventThunk } from '@/store/thunks/eventsThunks';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { EventThumb } from '@/components/event/EventThumb';
import { useAlert, useErrorAlert, useSuccessAlert } from '@/hooks/useAlert';
import { apiService } from '@/services/apiService';
import { BRAND } from '@/lib/brand';
import { groupSeries, relativeDay, seriesRhythm, shortDateTime, splitByTime, type SeriesSummary } from '@/lib/myEvents';
import type { Event } from '@/types/event';

type TabType = 'participations' | 'invitations' | 'creations';

const countOf = (e: Event) => e.participantCount ?? e.participants?.length ?? 0;
const openCreate = () =>
  router.push({ pathname: '/(tabs)/(trouver)/create' as any, params: { returnTo: '/(tabs)/(events)' } });
const openEvent = (id: number) => router.push(`/(tabs)/(events)/${id}` as any);

function SectionTitle({ children }: { children: string }) {
  return <Text className="text-xs font-semibold tracking-wider text-gray-500 uppercase mx-5 mt-5 mb-2">{children}</Text>;
}

function MoreButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} className="w-8 h-8 items-center justify-center -mr-1 -mt-1" accessibilityLabel="Plus d'actions">
      <IconSymbol name="ellipsis" size={20} color="#9CA3AF" />
    </Pressable>
  );
}

/** Carte compacte : vignette, titre, groupe, date et ville. */
function EventRow({ event, right, footer }: { event: Event; right?: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <Pressable onPress={() => openEvent(event.id)} className="bg-white rounded-2xl mx-3 mb-2 p-3 active:opacity-80">
      <View className="flex-row">
        <EventThumb image={event.images?.[0] ?? null} name={event.group?.name ?? event.name} size={56} />
        <View className="flex-1 ml-3">
          <Text className="text-base font-semibold text-gray-900" numberOfLines={2}>
            {event.name}
          </Text>
          {event.group && <Text className="text-xs font-semibold text-brand mt-0.5">{event.group.name}</Text>}
          <Text className="text-sm text-gray-500 mt-1">{`${shortDateTime(event.hours)} · ${event.city}`}</Text>
        </View>
        {right}
      </View>
      {footer}
    </Pressable>
  );
}

/** Grande carte du prochain événement auquel je vais. */
function NextEventCard({ event }: { event: Event }) {
  const image = event.images?.[0];
  const count = countOf(event);
  const place = event.adress ? `${event.adress}, ${event.city}` : `${event.city}, ${event.country}`;
  const openDirections = () => {
    const query = encodeURIComponent(place);
    Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${query}` : `geo:0,0?q=${query}`);
  };
  const end = event.endTime ? new Date(event.endTime) : null;
  const when = end
    ? `${shortDateTime(event.hours)} – ${end.getHours()}h${String(end.getMinutes()).padStart(2, '0')}`
    : shortDateTime(event.hours);

  return (
    <Pressable onPress={() => openEvent(event.id)} className="bg-white rounded-2xl mx-3 overflow-hidden active:opacity-90">
      <View style={{ height: 110, backgroundColor: BRAND.blue }}>
        {image ? (
          <Image source={{ uri: image }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        ) : (
          <>
            <View style={{ position: 'absolute', right: -40, top: -40, width: 150, height: 150, borderRadius: 75, backgroundColor: BRAND.blueLight }} />
            <View style={{ position: 'absolute', right: 30, top: 24, width: 9, height: 9, borderRadius: 5, backgroundColor: BRAND.gold }} />
          </>
        )}
        <View className="absolute left-3 top-3 rounded-full px-2.5 py-1" style={{ backgroundColor: BRAND.gold }}>
          <Text className="text-xs font-bold" style={{ color: '#5A3D00' }}>
            {relativeDay(event.hours)}
          </Text>
        </View>
      </View>
      <View className="p-4">
        <Text className="text-lg font-bold text-gray-900">{event.name}</Text>
        {event.group && <Text className="text-xs font-semibold text-brand mt-0.5">{event.group.name}</Text>}
        <View className="flex-row items-center mt-2">
          <IconSymbol name="calendar" size={14} color="#6B7280" />
          <Text className="text-sm text-gray-600 ml-1.5">{when}</Text>
        </View>
        <View className="flex-row items-center mt-1">
          <IconSymbol name="mappin" size={14} color="#6B7280" />
          <Text className="text-sm text-gray-600 ml-1.5 flex-1" numberOfLines={1}>
            {place}
          </Text>
        </View>
        <View className="flex-row gap-2 mt-3">
          <Pressable onPress={openDirections} className="flex-1 bg-brand-50 rounded-xl py-2.5 active:opacity-70">
            <Text className="text-center text-sm font-semibold text-brand">Itinéraire</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push(`/(tabs)/(events)/${event.id}/participants` as any)}
            className="flex-1 bg-brand-50 rounded-xl py-2.5 active:opacity-70"
          >
            <Text className="text-center text-sm font-semibold text-brand">
              {`${count} inscrit${count > 1 ? 's' : ''}`}
            </Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

function SeatsBar({ event }: { event: Event }) {
  const count = countOf(event);
  const max = event.maxParticipants;
  if (!max) {
    return (
      <Text className="text-xs text-gray-500 mt-3">{`${count} inscrit${count > 1 ? 's' : ''} · places illimitées`}</Text>
    );
  }
  const left = Math.max(0, max - count);
  return (
    <View className="mt-3">
      <View className="flex-row justify-between mb-1">
        <Text className="text-xs text-gray-500">{`${count} inscrit${count > 1 ? 's' : ''} sur ${max}`}</Text>
        <Text className={`text-xs ${left === 0 ? 'text-red-500 font-semibold' : 'text-gray-500'}`}>
          {left === 0 ? 'Complet' : `Encore ${left}`}
        </Text>
      </View>
      <View className="h-1.5 bg-brand-50 rounded-full overflow-hidden">
        <View style={{ width: `${Math.min(100, (count / max) * 100)}%`, backgroundColor: BRAND.gold }} className="h-full rounded-full" />
      </View>
    </View>
  );
}

function PastToggle({ count, open, onPress }: { count: number; open: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="mx-3 mt-4 mb-2 px-4 py-3 rounded-2xl border border-dashed border-gray-300 flex-row items-center justify-between active:opacity-70"
    >
      <Text className="text-sm text-gray-700">{`Passés · ${count}`}</Text>
      <IconSymbol name={open ? 'chevron.up' : 'chevron.down'} size={16} color="#9CA3AF" />
    </Pressable>
  );
}

export default function MyEventsScreen() {
  const dispatch = useAppDispatch();
  const { myParticipations, myEvents, status } = useAppSelector((state) => state.events);
  const { user, status: authStatus } = useAppSelector((state) => state.auth);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('participations');
  const [showPast, setShowPast] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const { showAlert } = useAlert();
  const showError = useErrorAlert();
  const showSuccess = useSuccessAlert();
  // Réunions de mes groupes qui attendent ma réponse.
  const [invitations, setInvitations] = useState<Event[]>([]);

  const loadInvitations = useCallback(
    () =>
      apiService.events
        .getMyInvitations()
        .then((res) => setInvitations(res.data || []))
        .catch(() => {}),
    [],
  );

  // À chaque retour sur l'écran : on a pu répondre depuis la fiche d'une réunion.
  useFocusEffect(
    useCallback(() => {
      if (user && authStatus === 'authenticated') {
        dispatch(fetchMyParticipationsThunk());
        dispatch(fetchMyEventsThunk());
        loadInvitations();
      }
    }, [dispatch, user, authStatus, loadInvitations]),
  );

  const answer = async (event: Event, coming: boolean) => {
    setBusyId(event.id);
    try {
      await (coming ? apiService.events.join(event.id) : apiService.attendance.excuse(event.id));
      setInvitations((prev) => prev.filter((e) => e.id !== event.id));
      if (coming) dispatch(fetchMyParticipationsThunk());
      showSuccess(coming ? `Vous êtes inscrit à « ${event.name} ».` : 'Les responsables du groupe sont prévenus de votre absence.');
    } catch (error: any) {
      showError(error?.response?.data?.message || "Impossible d'enregistrer votre réponse");
    } finally {
      setBusyId(null);
    }
  };

  const going = useMemo(() => splitByTime(myParticipations), [myParticipations]);
  const created = useMemo(() => splitByTime(myEvents), [myEvents]);
  const createdGroups = useMemo(() => groupSeries(created.upcoming), [created.upcoming]);
  // Une série compte pour une seule création.
  const creationsCount = createdGroups.series.length + createdGroups.singles.length;

  const onRefresh = async () => {
    if (!user || authStatus !== 'authenticated') return;
    setRefreshing(true);
    await Promise.all([dispatch(fetchMyParticipationsThunk()), dispatch(fetchMyEventsThunk()), loadInvitations()]);
    setRefreshing(false);
  };
  useReconnected(onRefresh);

  const switchTab = (tab: TabType) => {
    setActiveTab(tab);
    setShowPast(false);
  };

  const deleteEvent = (event: Event) => {
    const count = countOf(event);
    showAlert({
      title: "Supprimer l'événement ?",
      message:
        count > 0
          ? `${count} personne${count > 1 ? 's sont inscrites' : ' est inscrite'} à « ${event.name} ». Cette action est irréversible.`
          : `« ${event.name} » sera supprimé. Cette action est irréversible.`,
      buttons: [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setBusyId(event.id);
            try {
              await dispatch(deleteEventThunk(event.id)).unwrap();
              await dispatch(fetchMyEventsThunk());
            } catch (error: any) {
              showError(error?.message || 'Impossible de supprimer cet événement');
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    });
  };

  const eventMenu = (event: Event) =>
    showAlert({
      title: event.name,
      message: shortDateTime(event.hours),
      buttons: [
        { text: 'Modifier', style: 'default', onPress: () => router.push(`/(tabs)/(events)/${event.id}/edit` as any) },
        { text: 'Participants', style: 'default', onPress: () => router.push(`/(tabs)/(events)/${event.id}/participants` as any) },
        { text: 'Supprimer', style: 'destructive', onPress: () => deleteEvent(event) },
        { text: 'Annuler', style: 'cancel' },
      ],
    });

  const stopSeries = (s: SeriesSummary) =>
    showAlert({
      title: 'Arrêter la série ?',
      message:
        'Les prochaines dates ne seront plus créées automatiquement. Les dates déjà prévues restent en place : vous pouvez les supprimer une à une.',
      buttons: [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Arrêter',
          style: 'destructive',
          onPress: async () => {
            setBusyId(s.next.id);
            try {
              await apiService.recurringEvents.update(s.seriesId, { active: false });
              await dispatch(fetchMyEventsThunk());
            } catch (error: any) {
              showError(error?.response?.data?.message || "Impossible d'arrêter la série");
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    });

  const seriesMenu = (s: SeriesSummary) =>
    showAlert({
      title: s.next.name,
      message: s.next.series ? seriesRhythm(s.next.series) : undefined,
      buttons: [
        { text: 'Modifier la prochaine date', style: 'default', onPress: () => router.push(`/(tabs)/(events)/${s.next.id}/edit` as any) },
        { text: 'Participants', style: 'default', onPress: () => router.push(`/(tabs)/(events)/${s.next.id}/participants` as any) },
        ...(s.next.series?.active !== false
          ? [{ text: 'Arrêter la série', style: 'destructive' as const, onPress: () => stopSeries(s) }]
          : []),
        { text: 'Annuler', style: 'cancel' },
      ],
    });

  const header = (
    <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <SafeAreaView>
        <View className="px-5 pt-3 pb-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-white text-3xl font-bold">Mes événements</Text>
            {user && (
              <Pressable
                onPress={() => openCreate()}
                className="w-10 h-10 rounded-full items-center justify-center active:opacity-80"
                style={{ backgroundColor: BRAND.gold }}
                accessibilityLabel="Créer un événement"
                hitSlop={6}
              >
                <IconSymbol name="plus" size={20} color="#5A3D00" />
              </Pressable>
            )}
          </View>
          {user && (
            <View className="flex-row bg-white/20 rounded-xl p-1 mt-4">
              {(
                [
                  ['participations', `J'y vais · ${going.upcoming.length}`],
                  ['invitations', `Invitations · ${invitations.length}`],
                  ['creations', `Créations · ${creationsCount}`],
                ] as const
              ).map(([tab, label]) => (
                <Pressable
                  key={tab}
                  onPress={() => switchTab(tab)}
                  className={`flex-1 py-2.5 rounded-lg ${activeTab === tab ? 'bg-white' : ''}`}
                >
                  <Text className={`text-center text-sm font-semibold ${activeTab === tab ? 'text-brand' : 'text-white'}`}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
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
            <IconSymbol name="calendar" size={40} color={BRAND.blue} />
          </View>
          <Text className="text-xl font-bold text-gray-900 text-center mb-2">Vos réunions au même endroit</Text>
          <Text className="text-base text-gray-500 text-center mb-6">
            Connectez-vous pour retrouver les événements où vous allez et ceux que vous organisez.
          </Text>
          <Pressable onPress={() => router.push('/(auth)')} className="rounded-2xl px-8 py-3.5 active:opacity-90" style={{ backgroundColor: BRAND.blue }}>
            <Text className="text-white font-bold text-base">Se connecter</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const loading = status === 'loading' && myParticipations.length === 0 && myEvents.length === 0;
  const sections = activeTab === 'participations' ? going : created;
  const isEmpty = activeTab !== 'invitations' && sections.upcoming.length === 0 && sections.past.length === 0;

  const emptyState = (
    <View className="bg-white rounded-2xl mx-3 mt-4 p-6 items-center">
      <View className="bg-brand-50 rounded-full p-4 mb-3">
        <IconSymbol name="calendar" size={32} color={BRAND.blue} />
      </View>
      <Text className="text-lg font-bold text-gray-900 text-center mb-1">
        {activeTab === 'participations' ? 'Rien de prévu pour le moment' : 'Lancez votre première réunion'}
      </Text>
      <Text className="text-sm text-gray-500 text-center mb-5">
        {activeTab === 'participations'
          ? 'Trouvez une réunion près de chez vous dans Découvrir.'
          : 'Créez un événement ponctuel ou une réunion chaque semaine.'}
      </Text>
      <Pressable
        onPress={() => (activeTab === 'participations' ? router.push('/(tabs)/(trouver)' as any) : openCreate())}
        className="self-stretch rounded-2xl py-3.5 active:opacity-90"
        style={{ backgroundColor: BRAND.blue }}
      >
        <Text className="text-white text-center font-bold text-base">
          {activeTab === 'participations' ? 'Découvrir des réunions' : 'Créer un événement'}
        </Text>
      </Pressable>
    </View>
  );

  const invitationsList =
    invitations.length === 0 ? (
      <View className="bg-white rounded-2xl mx-3 mt-4 p-6 items-center">
        <View className="bg-brand-50 rounded-full p-4 mb-3">
          <IconSymbol name="envelope.fill" size={28} color={BRAND.blue} />
        </View>
        <Text className="text-lg font-bold text-gray-900 text-center mb-1">Vous avez répondu à tout</Text>
        <Text className="text-sm text-gray-500 text-center">
          Les prochaines réunions de vos groupes apparaîtront ici tant que vous n&apos;aurez pas répondu.
        </Text>
      </View>
    ) : (
      <>
        <SectionTitle>En attente de votre réponse</SectionTitle>
        {invitations.map((e) => (
          <EventRow
            key={e.id}
            event={e}
            footer={
              <View className={`flex-row gap-2 mt-3 ${busyId !== null ? 'opacity-50' : ''}`}>
                <Pressable
                  onPress={() => answer(e, false)}
                  disabled={busyId !== null}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 items-center active:bg-gray-50"
                >
                  <Text className="text-sm font-semibold text-gray-600">Absent</Text>
                </Pressable>
                <Pressable
                  onPress={() => answer(e, true)}
                  disabled={busyId !== null}
                  className="flex-1 py-2.5 rounded-xl items-center active:opacity-80"
                  style={{ backgroundColor: BRAND.blue }}
                >
                  <Text className="text-sm font-semibold text-white">Je viens</Text>
                </Pressable>
              </View>
            }
          />
        ))}
      </>
    );

  const upcomingNoneNote = (text: string) => (
    <View className="bg-white rounded-2xl mx-3 mt-4 p-4">
      <Text className="text-sm text-gray-500">{text}</Text>
    </View>
  );

  const pastList = sections.past.length > 0 && (
    <>
      <PastToggle count={sections.past.length} open={showPast} onPress={() => setShowPast((v) => !v)} />
      {showPast && sections.past.map((e) => <EventRow key={e.id} event={e} />)}
    </>
  );

  return (
    <View className="flex-1 bg-gray-100">
      {header}
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {activeTab === 'invitations' ? (
            invitationsList
          ) : isEmpty ? (
            emptyState
          ) : activeTab === 'participations' ? (
            <>
              {going.upcoming.length > 0 ? (
                <>
                  <SectionTitle>Prochain</SectionTitle>
                  <NextEventCard event={going.upcoming[0]} />
                  {going.upcoming.length > 1 && <SectionTitle>Ensuite</SectionTitle>}
                  {going.upcoming.slice(1).map((e) => (
                    <EventRow key={e.id} event={e} />
                  ))}
                </>
              ) : (
                upcomingNoneNote('Aucun événement à venir. Vos réunions passées sont ci-dessous.')
              )}
              {pastList}
            </>
          ) : (
            <>
              {createdGroups.series.length > 0 && <SectionTitle>Séries</SectionTitle>}
              {createdGroups.series.map((s) => (
                <Pressable key={s.seriesId} onPress={() => openEvent(s.next.id)} className="bg-white rounded-2xl mx-3 mb-2 p-3 active:opacity-80">
                  <View className="flex-row">
                    <EventThumb image={s.next.images?.[0] ?? null} name={s.next.group?.name ?? s.next.name} size={56} />
                    <View className="flex-1 ml-3">
                      <Text className="text-base font-semibold text-gray-900" numberOfLines={2}>
                        {s.next.name}
                      </Text>
                      {s.next.group && <Text className="text-xs font-semibold text-brand mt-0.5">{s.next.group.name}</Text>}
                      {s.next.series && (
                        <View className="flex-row items-center mt-1">
                          <IconSymbol name="repeat" size={13} color="#6B7280" />
                          <Text className="text-sm text-gray-500 ml-1">
                            {s.next.series.active ? seriesRhythm(s.next.series) : 'Série arrêtée'}
                          </Text>
                        </View>
                      )}
                    </View>
                    {busyId === s.next.id ? <ActivityIndicator size="small" color={BRAND.blue} /> : <MoreButton onPress={() => seriesMenu(s)} />}
                  </View>
                  <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-gray-100">
                    <View>
                      <Text className="text-xs text-gray-500">Prochaine</Text>
                      <Text className="text-sm font-semibold text-gray-900">
                        {`${shortDateTime(s.next.hours)} · ${countOf(s.next)} inscrit${countOf(s.next) > 1 ? 's' : ''}`}
                      </Text>
                    </View>
                    <View className="bg-brand-50 rounded-full px-2.5 py-1">
                      <Text className="text-xs font-semibold text-brand">
                        {s.upcomingCount > 1 ? `${s.upcomingCount} dates à venir` : 'Dernière date'}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ))}

              {createdGroups.singles.length > 0 && <SectionTitle>À venir</SectionTitle>}
              {createdGroups.singles.map((e) => (
                <EventRow
                  key={e.id}
                  event={e}
                  right={busyId === e.id ? <ActivityIndicator size="small" color={BRAND.blue} /> : <MoreButton onPress={() => eventMenu(e)} />}
                  footer={<SeatsBar event={e} />}
                />
              ))}

              {creationsCount === 0 && upcomingNoneNote('Aucun événement à venir. Le « + » en haut en crée un nouveau.')}
              {pastList}
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}
