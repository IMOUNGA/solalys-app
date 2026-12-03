import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, SafeAreaView, TextInput } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { fetchEventByIdThunk, joinEventThunk } from '@/store/thunks/eventsThunks';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { FormBlock } from '@/components/event/form/FormBlock';
import { BRAND } from '@/lib/brand';
import type { EventParticipant } from '@/types/event';

// Au-delà, un champ de recherche aide à retrouver quelqu'un.
const SEARCH_THRESHOLD = 10;
const PREVIEW_DOTS = 3;

const fullName = (u: { firstname: string; lastname: string }) => `${u.firstname} ${u.lastname}`;

const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function Badge({ label, tone }: { label: string; tone: 'gold' | 'blue' }) {
  return (
    <View className={`px-2 py-0.5 rounded-full ${tone === 'gold' ? 'bg-gold-50' : 'bg-brand-50'}`}>
      <Text className={`text-xs font-medium ${tone === 'gold' ? 'text-gold-600' : 'text-brand'}`}>{label}</Text>
    </View>
  );
}

function PersonRow({
  name,
  avatar,
  metier,
  badge,
}: {
  name: string;
  avatar?: string | null;
  metier?: string | null;
  badge?: React.ReactNode;
}) {
  return (
    <View className="flex-row items-center py-2.5">
      <Avatar name={name} uri={avatar} size={42} />
      <View className="flex-1 ml-3">
        <Text className="text-base font-semibold text-gray-900">{name}</Text>
        {!!metier?.trim() && <Text className="text-sm text-gray-500 mt-0.5">{metier.trim()}</Text>}
      </View>
      {badge}
    </View>
  );
}

export default function EventParticipantsScreen() {
  const { id } = useLocalSearchParams();
  const eventId = Number(id);
  const dispatch = useAppDispatch();
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();
  const { user } = useAppSelector((state) => state.auth);
  const { currentEvent: storedEvent, status } = useAppSelector((state) => state.events);
  // Ne pas afficher les participants d'un autre événement resté dans le store.
  const event = storedEvent && storedEvent.id === eventId ? storedEvent : null;
  const [query, setQuery] = useState('');
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!isNaN(eventId)) dispatch(fetchEventByIdThunk(eventId));
  }, [dispatch, eventId]);

  const all = useMemo(() => event?.participants ?? [], [event?.participants]);
  // Les noms ne sont transmis qu'aux membres du groupe et aux participants.
  const named = all.filter((p): p is EventParticipant & { user: NonNullable<EventParticipant['user']> } => !!p.user);
  const isInsider = named.length > 0 || !!event?.user;
  const organizerId = event?.userId ?? null;
  const organizerAsParticipant = named.find((p) => p.userId === organizerId);
  const others = named.filter((p) => p.userId !== organizerId);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return others;
    return others.filter((p) => normalize(`${fullName(p.user)} ${p.user.metier ?? ''}`).includes(q));
  }, [others, query]);

  if (!event) {
    return (
      <View className="flex-1 bg-gray-100">
        <Header subtitle="" />
        <View className="flex-1 items-center justify-center">
          {status === 'loading' ? (
            <ActivityIndicator size="large" color={BRAND.blue} />
          ) : (
            <Text className="text-base text-gray-500">Événement introuvable.</Text>
          )}
        </View>
      </View>
    );
  }

  const start = new Date(event.hours);
  const subtitle = `${event.name} · ${start.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })}, ${start.getHours()}h${String(start.getMinutes()).padStart(2, '0')}`;

  const count = all.length;
  const max = event.maxParticipants ?? null;
  const seatsLeft = max ? Math.max(0, max - count) : null;
  const isFull = seatsLeft === 0;
  const isFinished = new Date(event.endTime ?? event.hours).getTime() < Date.now();
  const isParticipating = !!user && all.some((p) => p.userId === user.id);

  const handleJoin = async () => {
    if (!user) {
      router.push('/(auth)');
      return;
    }
    setJoining(true);
    try {
      await dispatch(joinEventThunk(event.id)).unwrap();
      showSuccess('Participation confirmée !');
      await dispatch(fetchEventByIdThunk(event.id));
    } catch (error: any) {
      showError(error?.message || 'Une erreur est survenue');
    } finally {
      setJoining(false);
    }
  };

  return (
    <View className="flex-1 bg-gray-100">
      <Header subtitle={subtitle} />

      <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {/* Places */}
        <FormBlock title="Places">
          <View className="flex-row items-baseline">
            <Text className="text-3xl font-bold text-brand">{count}</Text>
            <Text className="text-base text-gray-500 ml-2">
              {count > 1 ? 'inscrits' : 'inscrit'}
              {max ? ` sur ${max} places` : ''}
            </Text>
          </View>
          {max ? (
            <>
              <View className="h-2 bg-brand-50 rounded-full mt-3 overflow-hidden">
                <View
                  style={{ width: `${Math.min(100, (count / max) * 100)}%`, backgroundColor: BRAND.gold }}
                  className="h-full rounded-full"
                />
              </View>
              <Text className={`text-sm mt-2 ${isFull ? 'text-red-500 font-semibold' : 'text-gray-500'}`}>
                {isFull ? 'Complet' : `Encore ${seatsLeft} place${seatsLeft! > 1 ? 's' : ''}`}
              </Text>
            </>
          ) : (
            <Text className="text-sm text-gray-500 mt-1">Places illimitées</Text>
          )}
        </FormBlock>

        {isInsider ? (
          <>
            {/* Organisateur */}
            {event.user && (
              <FormBlock title="Organisateur">
                <PersonRow
                  name={fullName(event.user)}
                  avatar={event.user.avatar}
                  metier={organizerAsParticipant?.user.metier}
                  badge={
                    <View className="flex-row gap-1.5">
                      {user?.id === event.user.id && <Badge label="Vous" tone="blue" />}
                      <Badge label="Organisateur" tone="gold" />
                    </View>
                  }
                />
              </FormBlock>
            )}

            {/* Inscrits */}
            <FormBlock title={`Inscrits · ${others.length}`}>
              {others.length === 0 ? (
                <Text className="text-base text-gray-500 py-2">
                  {isFinished ? "Personne d'autre n'était inscrit." : "Personne d'autre pour l'instant."}
                </Text>
              ) : (
                <>
                  {others.length > SEARCH_THRESHOLD && (
                    <View className="flex-row items-center bg-gray-50 border border-gray-200 rounded-xl px-3 mb-1">
                      <IconSymbol name="magnifyingglass" size={16} color="#9CA3AF" />
                      <TextInput
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Chercher un nom ou un métier"
                        placeholderTextColor="#9CA3AF"
                        className="flex-1 ml-2 py-2.5 text-base text-gray-900"
                        autoCorrect={false}
                        clearButtonMode="while-editing"
                      />
                    </View>
                  )}
                  {filtered.map((p, i) => (
                    <View key={p.id} className={i > 0 ? 'border-t border-gray-100' : ''}>
                      <PersonRow
                        name={fullName(p.user)}
                        avatar={p.user.avatar}
                        metier={p.user.metier}
                        badge={user?.id === p.userId ? <Badge label="Vous" tone="blue" /> : undefined}
                      />
                    </View>
                  ))}
                  {filtered.length === 0 && (
                    <Text className="text-sm text-gray-500 py-2">Aucun inscrit ne correspond.</Text>
                  )}
                </>
              )}
            </FormBlock>
          </>
        ) : (
          /* Visiteur : seulement le nombre, noms réservés */
          <FormBlock title="Qui vient">
            <View className="items-center py-2">
              <View className="flex-row mb-3">
                {Array.from({ length: Math.min(PREVIEW_DOTS, count) }, (_, i) => (
                  <View
                    key={i}
                    className={`w-10 h-10 rounded-full border-2 border-white ${i % 2 ? 'bg-gray-300' : 'bg-gray-200'}`}
                    style={{ marginLeft: i ? -10 : 0 }}
                  />
                ))}
                {count > PREVIEW_DOTS && (
                  <View
                    className="w-10 h-10 rounded-full border-2 border-white bg-brand-50 items-center justify-center"
                    style={{ marginLeft: -10 }}
                  >
                    <Text className="text-xs font-semibold text-brand">+{count - PREVIEW_DOTS}</Text>
                  </View>
                )}
              </View>
              <View className="flex-row items-center mb-1.5">
                <IconSymbol name="lock.fill" size={14} color={BRAND.blue} />
                <Text className="text-base font-semibold text-gray-900 ml-1.5">Noms réservés</Text>
              </View>
              <Text className="text-sm text-gray-500 text-center leading-5 mb-4">
                Les membres du groupe et les participants voient qui vient.
              </Text>
              {!isFinished && !isFull && !isParticipating && (
                <Pressable
                  onPress={handleJoin}
                  disabled={joining}
                  className={`self-stretch rounded-2xl py-3.5 ${joining ? 'opacity-60' : 'active:opacity-90'}`}
                  style={{ backgroundColor: BRAND.blue }}
                >
                  <Text className="text-white text-center font-bold text-base">
                    {!user ? 'Se connecter' : joining ? 'Un instant...' : 'Je viens'}
                  </Text>
                </Pressable>
              )}
            </View>
          </FormBlock>
        )}
      </ScrollView>
    </View>
  );
}

function Header({ subtitle }: { subtitle: string }) {
  return (
    <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <SafeAreaView>
        <View className="px-5 pt-3 pb-5">
          <Pressable
            onPress={() => router.back()}
            className="bg-white/20 rounded-full w-9 h-9 items-center justify-center mb-3"
            accessibilityLabel="Retour"
          >
            <IconSymbol name="chevron.left" size={18} color="#fff" />
          </Pressable>
          <Text className="text-white text-2xl font-bold">Participants</Text>
          {!!subtitle && (
            <Text className="text-sm mt-1" style={{ color: BRAND.blueMuted }} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
