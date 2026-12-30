import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, SafeAreaView, Image } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { setPostAuthRedirect } from '@/lib/postAuthRedirect';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { isGone } from '@/lib/loadError';
import { fetchGroupByIdThunk, leaveGroupThunk } from '@/store/thunks/groupsThunks';
import { clearCurrentGroup } from '@/store/slices/groupsSlice';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { BackButton } from '@/components/ui/BackButton';
import { useSuccessAlert, useErrorAlert, useConfirmAlert } from '@/hooks/useAlert';
import { GroupHighlights } from '@/components/group/GroupHighlights';
import { GroupCover, GroupBadge } from '@/components/group/GroupCover';
import { FormBlock } from '@/components/event/form/FormBlock';
import { ReportButton } from '@/components/moderation/ReportButton';
import { useBlocksChanged } from '@/hooks/useBlocksChanged';
import { useSmartBack } from '@/hooks/useSmartBack';
import { usePendingReferrals } from '@/hooks/usePendingReferrals';
import { BRAND } from '@/lib/brand';
import { weeklyRhythm } from '@/lib/rhythm';
import { relativeDay, shortDateTime } from '@/lib/myEvents';

const MAX_STACKED_AVATARS = 5;
const COVER_HEIGHT = 150;

/** « Mardi 8 déc., 8h00 » */
function longDateTime(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}

type Tool = { key: string; label: string; icon: string; path: string; show: boolean; todo?: number };

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams();
  const dispatch = useAppDispatch();
  const { currentGroup, status, error: loadError } = useAppSelector((state) => state.groups);
  const { user } = useAppSelector((state) => state.auth);
  const [isMember, setIsMember] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();
  const showConfirm = useConfirmAlert();

  useEffect(() => {
    if (id && !isNaN(Number(id))) {
      dispatch(fetchGroupByIdThunk(Number(id)));
    }
    return () => {
      dispatch(clearCurrentGroup());
    };
  }, [id]);

  const goBack = useSmartBack();
  const pendingReferrals = usePendingReferrals()[Number(id)] ?? 0;
  // Créateur bloqué depuis cette fiche : on la quitte.
  useBlocksChanged((blocked) => {
    if (blocked?.type === 'group' && blocked.id === Number(id)) goBack();
  });

  const groupPath = `/(tabs)/(groupes)/${id}`;

  useEffect(() => {
    if (currentGroup && user) {
      const member = currentGroup.isMember ?? currentGroup.groupMemberships?.some((m) => m.userId === user.id);
      setIsMember(member || false);
    }
  }, [currentGroup, user]);

  const handleLeave = () => {
    if (!currentGroup) return;
    showConfirm(
      `Vous ne verrez plus les réunions, l'annuaire ni les recommandations de ${currentGroup.name}. Pour revenir, il faudra une nouvelle invitation.`,
      async () => {
        setIsLeaving(true);
        try {
          await dispatch(leaveGroupThunk(currentGroup.id)).unwrap();
          showSuccess('Vous avez quitté le groupe');
          await dispatch(fetchGroupByIdThunk(currentGroup.id));
        } catch (error: any) {
          showError(error.message || 'Une erreur est survenue');
        } finally {
          setIsLeaving(false);
        }
      },
      'Quitter le groupe ?',
      'Quitter',
    );
  };

  if (status === 'failed' && !currentGroup) {
    return (
      <SafeAreaView style={{ flex: 1 }} className="bg-gray-100">
        <View className="m-4">
          <BackButton />
        </View>
        <View className="flex-1 items-center justify-center px-8">
          <IconSymbol name="exclamationmark.triangle.fill" size={40} color="#EF4444" />
          <Text className="text-gray-900 font-semibold text-lg mt-4 mb-1 text-center">
            {isGone(loadError) ? 'Ce groupe n’existe plus' : 'Impossible de charger ce groupe'}
          </Text>
          {!isGone(loadError) && (
            <Pressable
              onPress={() => dispatch(fetchGroupByIdThunk(Number(id)))}
              className="mt-4 px-6 py-3 rounded-xl bg-brand active:opacity-80"
            >
              <Text className="text-white font-semibold">Réessayer</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (status === 'loading' && !currentGroup) {
    return (
      <View style={{ flex: 1 }} className="bg-gray-100 items-center justify-center">
        <ActivityIndicator size="large" color={BRAND.blue} />
      </View>
    );
  }

  if (!currentGroup) {
    return null;
  }

  const memberships = currentGroup.groupMemberships || [];
  // Les non-membres ne reçoivent pas la liste des membres, seulement leur nombre.
  const memberCount = currentGroup.memberCount ?? memberships.length;
  const stackedMembers = memberships.slice(0, MAX_STACKED_AVATARS);
  const overflowCount = memberCount - stackedMembers.length;
  const isCreator = user ? currentGroup.groupcreator === user.id : false;
  const canInvite = isMember || isCreator;
  const upcomingEvents = (currentGroup.events || [])
    .filter((e) => new Date(e.hours).getTime() >= Date.now())
    .sort((a, b) => new Date(a.hours).getTime() - new Date(b.hours).getTime());
  const nextMeeting = upcomingEvents[0];
  const otherEvents = upcomingEvents.slice(1, 4);

  const rhythms = (currentGroup.meetings || [])
    .map((m) => weeklyRhythm(m.dayOfWeek, m.startTime))
    .filter(Boolean) as string[];

  const openEvent = (eventId: number) =>
    router.push({
      pathname: `/(tabs)/(trouver)/${eventId}` as any,
      params: { returnTo: `/(tabs)/(groupes)/${currentGroup.id}` },
    });
  const go = (path: string) => router.push(`/(tabs)/(groupes)/${currentGroup.id}/${path}` as any);

  // Outils de tous les jours : grille. Outils pour faire grandir le groupe : liste.
  const weeklyTools: Tool[] = [
    { key: 'referrals', label: 'Recos et CA', icon: 'chart.line.uptrend.xyaxis', path: 'referrals', show: canInvite, todo: pendingReferrals },
    { key: 'ask', label: 'Ma demande', icon: 'bubble.left.and.bubble.right.fill', path: 'ask-hebdomadaire', show: canInvite },
    { key: 'opps', label: 'Opportunités', icon: 'lightbulb.fill', path: 'opportunites', show: canInvite },
    { key: 'presence', label: 'Présence', icon: 'checkmark.circle.fill', path: 'presence', show: isMember },
  ].filter((t) => t.show);
  const growTools: Tool[] = [
    { key: 'invite', label: "Inviter quelqu'un", icon: 'person.badge.plus', path: 'inviter', show: canInvite },
    { key: 'guests', label: 'Invités', icon: 'person.crop.circle.badge.plus', path: 'invites', show: canInvite },
    { key: 'gov', label: 'Gouvernance', icon: 'crown.fill', path: 'gouvernance', show: canInvite },
  ].filter((t) => t.show);

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Couverture, avec le badge du groupe à cheval sur le fond gris */}
        <View>
          <GroupCover name={currentGroup.name} image={currentGroup.images?.[0]} height={COVER_HEIGHT} showBadge={false} />
          <SafeAreaView style={{ position: 'absolute', top: 0, left: 0 }}>
            <View className="m-4">
              <BackButton />
            </View>
          </SafeAreaView>
          <View
            style={{ position: 'absolute', left: 16, top: COVER_HEIGHT - 30, borderWidth: 3, borderColor: '#F3F4F6', borderRadius: 20 }}
          >
            <GroupBadge name={currentGroup.name} size={60} />
          </View>
        </View>

        {/* Identité du groupe */}
        <View className="px-5 pt-10 pb-4">
          <Text className="text-2xl font-bold text-gray-900">{currentGroup.name}</Text>
          {currentGroup.slogan ? (
            <Text className="text-base text-gray-500 italic mt-0.5">{`« ${currentGroup.slogan} »`}</Text>
          ) : null}
          <View className="flex-row items-center flex-wrap mt-2">
            <IconSymbol name="location.fill" size={13} color="#6B7280" />
            <Text className="text-sm text-gray-600 ml-1">{currentGroup.city}</Text>
            {rhythms.map((r) => (
              <Text key={r} className="text-sm text-gray-600">
                {' · '}
                <Text className="font-semibold" style={{ color: BRAND.blue }}>
                  {r}
                </Text>
              </Text>
            ))}
            <Text className="text-sm text-gray-600">{` · ${memberCount} membre${memberCount > 1 ? 's' : ''}`}</Text>
          </View>

          {currentGroup.images && currentGroup.images.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-4" contentContainerStyle={{ gap: 8 }}>
              {currentGroup.images.map((uri, index) => (
                <Image key={index} source={{ uri }} style={{ width: 96, height: 72, borderRadius: 12 }} resizeMode="cover" />
              ))}
            </ScrollView>
          )}
        </View>

        {/* Réunions : la prochaine en avant, puis les suivantes */}
        {nextMeeting && (
          <FormBlock title="Réunions">
            <Pressable onPress={() => openEvent(nextMeeting.id)} className="flex-row items-center gap-3 active:opacity-70">
              <View style={{ backgroundColor: '#FFF6E0', width: 46 }} className="rounded-xl items-center py-1.5">
                <Text style={{ color: '#9A6A00' }} className="text-[10px] font-semibold uppercase">
                  {new Date(nextMeeting.hours).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
                </Text>
                <Text style={{ color: '#7A5200' }} className="text-lg font-extrabold leading-5">
                  {new Date(nextMeeting.hours).getDate()}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-base font-semibold text-gray-900" numberOfLines={1}>
                  {nextMeeting.name}
                </Text>
                <Text className="text-sm text-gray-500 mt-0.5" numberOfLines={1}>
                  {`${longDateTime(nextMeeting.hours)} · ${relativeDay(nextMeeting.hours)}`}
                </Text>
              </View>
              <View style={{ backgroundColor: BRAND.blue }} className="rounded-xl px-3 py-2">
                <Text className="text-xs font-semibold text-white">Voir</Text>
              </View>
            </Pressable>
            {otherEvents.map((event) => (
              <Pressable
                key={event.id}
                onPress={() => openEvent(event.id)}
                className="flex-row items-center border-t border-gray-100 mt-3 pt-3 active:opacity-70"
              >
                <View className="flex-1">
                  <Text className="text-sm text-gray-700">{shortDateTime(event.hours)}</Text>
                  {event.name !== nextMeeting.name && (
                    <Text className="text-xs text-gray-500 mt-0.5" numberOfLines={1}>
                      {event.name}
                    </Text>
                  )}
                </View>
                <IconSymbol name="chevron.right" size={14} color="#9CA3AF" />
              </Pressable>
            ))}
          </FormBlock>
        )}

        <GroupHighlights stats={currentGroup.stats} memberCount={memberCount} />

        {/* Membres — réservé aux membres */}
        {canInvite && memberships.length > 0 && (
          <FormBlock title="Membres">
            <Pressable onPress={() => go('annuaire')} className="flex-row items-center active:opacity-70">
              <View className="flex-row items-center">
                {stackedMembers.map((m, index) => (
                  <View
                    key={m.id}
                    style={{ marginLeft: index === 0 ? 0 : -8, zIndex: stackedMembers.length - index, padding: 2, borderRadius: 19, backgroundColor: '#fff' }}
                  >
                    <Avatar name={m.user ? `${m.user.firstname} ${m.user.lastname}` : '?'} uri={m.user?.avatar} size={34} />
                  </View>
                ))}
                {overflowCount > 0 && (
                  <View
                    className="bg-gray-100 rounded-full items-center justify-center"
                    style={{ width: 38, height: 38, marginLeft: -8, borderWidth: 2, borderColor: '#fff' }}
                  >
                    <Text className="text-xs font-bold text-gray-600">{`+${overflowCount}`}</Text>
                  </View>
                )}
              </View>
              <Text className="flex-1 text-sm text-gray-600 ml-3" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{`${memberCount} membre${memberCount > 1 ? 's' : ''}`}</Text>
              <Text style={{ color: BRAND.blue }} className="text-sm font-semibold mr-1">
                Annuaire
              </Text>
              <IconSymbol name="chevron.right" size={14} color={BRAND.blue} />
            </Pressable>
          </FormBlock>
        )}

        {weeklyTools.length > 0 && (
          <FormBlock title="Chaque semaine">
            <View className="flex-row" style={{ marginHorizontal: -4 }}>
              {weeklyTools.map((tool) => (
                <Pressable
                  key={tool.key}
                  onPress={() => go(tool.path)}
                  style={{ width: '25%', paddingHorizontal: 4 }}
                  className="items-center active:opacity-60"
                  accessibilityLabel={tool.todo ? `${tool.label}, ${tool.todo} à traiter` : tool.label}
                >
                  <View style={{ backgroundColor: BRAND.blueSoft, height: 50 }} className="w-full rounded-2xl items-center justify-center">
                    <IconSymbol name={tool.icon as any} size={22} color={BRAND.blue} />
                    {!!tool.todo && (
                      <View
                        className="absolute rounded-full items-center justify-center border-2 border-white bg-red-500"
                        style={{ top: -6, right: -4, minWidth: 22, height: 22, paddingHorizontal: 4 }}
                      >
                        <Text className="text-white text-[10px] font-bold">{tool.todo > 9 ? '9+' : tool.todo}</Text>
                      </View>
                    )}
                  </View>
                  <Text className="text-[11px] text-gray-700 mt-1.5 text-center" numberOfLines={1}>
                    {tool.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </FormBlock>
        )}

        {growTools.length > 0 && (
          <FormBlock title="Faire grandir le groupe">
            {growTools.map((tool, i) => (
              <Pressable
                key={tool.key}
                onPress={() => go(tool.path)}
                className={`flex-row items-center py-2.5 active:opacity-60 ${i > 0 ? 'border-t border-gray-100' : ''}`}
              >
                <IconSymbol name={tool.icon as any} size={20} color={BRAND.blue} />
                <Text className="flex-1 text-base text-gray-900 ml-3">{tool.label}</Text>
                <IconSymbol name="chevron.right" size={14} color="#9CA3AF" />
              </Pressable>
            ))}
          </FormBlock>
        )}

        {/* Créateur, puis « Quitter » : action rare, volontairement discrète */}
        {currentGroup.creator && (
          <Text className="text-xs text-gray-500 text-center mt-3">
            {`Créé par ${currentGroup.creator.firstname} ${currentGroup.creator.lastname}`}
          </Text>
        )}
        {isMember && !isCreator && (
          <Pressable onPress={handleLeave} disabled={isLeaving} className="mt-4 py-3 items-center active:opacity-60">
            <Text className="text-sm font-semibold text-red-500">{isLeaving ? 'Un instant...' : 'Quitter le groupe'}</Text>
          </Pressable>
        )}
        {user && !isCreator && (
          <ReportButton
            variant="link"
            target={{ type: 'group', id: currentGroup.id }}
            title={currentGroup.name}
            author={currentGroup.creator ? `${currentGroup.creator.firstname} ${currentGroup.creator.lastname}` : 'le créateur du groupe'}
          />
        )}
      </ScrollView>

      {/* Bas de page : seulement pour un visiteur (connexion ou adhésion sur invitation) */}
      {(!user || (!isMember && !isCreator)) && (
        <SafeAreaView className="bg-white">
          <View className="p-5 pt-3 border-t border-gray-100">
            {!user ? (
              <Pressable
                onPress={() => {
                  // Après la connexion, revenir sur ce groupe plutôt que sur Découvrir.
                  setPostAuthRedirect(groupPath);
                  router.push('/(auth)');
                }}
                className="rounded-2xl py-4 active:opacity-90"
                style={{ backgroundColor: BRAND.blue }}
              >
                <Text className="text-white text-center font-bold text-lg">Se connecter pour rejoindre</Text>
              </Pressable>
            ) : (
              <View className="py-4 px-5 rounded-2xl bg-gray-50 flex-row items-center gap-3">
                <IconSymbol name="lock.fill" size={18} color="#9CA3AF" />
                <Text className="flex-1 text-sm text-gray-500">
                  Ce groupe fonctionne sur invitation. Demandez à un membre de vous inviter pour le rejoindre.
                </Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      )}
    </View>
  );
}
