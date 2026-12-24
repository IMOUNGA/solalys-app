import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { moderation } from '@/composition/dependencies';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import type { BlockedPerson } from '@/core/moderation/moderation';
import { useConfirmAlert, useErrorAlert } from '@/hooks/useAlert';
import { notifyBlocksChanged } from '@/hooks/useBlocksChanged';
import { BRAND } from '@/lib/brand';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

export default function BlockedPeopleScreen() {
  const [people, setPeople] = useState<BlockedPerson[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [busyId, setBusyId] = useState<number | null>(null);
  const showError = useErrorAlert();
  const showConfirm = useConfirmAlert();

  const load = useCallback(async () => {
    try {
      setPeople(await moderation.blockedPeople());
      setStatus('ready');
    } catch {
      setStatus('failed');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const unblock = async (person: BlockedPerson) => {
    setBusyId(person.id);
    try {
      await moderation.unblock(person.id);
      setPeople((prev) => prev.filter((p) => p.id !== person.id));
      notifyBlocksChanged(null);
    } catch (error: any) {
      showError(error?.response?.data?.message || 'Impossible de débloquer cette personne');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader title="Personnes bloquées" />
      {status === 'loading' ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <FlatList
          data={people}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <View className="bg-white rounded-2xl mx-4 mb-3 p-4 flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="text-base font-semibold text-gray-900" numberOfLines={2}>
                  {item.label}
                </Text>
                <Text className="text-sm text-gray-500 mt-0.5">{`Depuis le ${formatDate(item.createdat)}`}</Text>
              </View>
              <Pressable
                onPress={() =>
                  showConfirm('Ses publications réapparaîtront dans vos listes.', () => unblock(item), 'Débloquer cette personne ?', 'Débloquer')
                }
                disabled={busyId === item.id}
                className={`rounded-xl px-3.5 py-2 bg-brand-50 ${busyId === item.id ? 'opacity-50' : 'active:opacity-70'}`}
              >
                <Text className="text-sm font-semibold text-brand">Débloquer</Text>
              </Pressable>
            </View>
          )}
          ListEmptyComponent={
            <View className="bg-white rounded-2xl mx-4 p-6 items-center">
              <View className="bg-brand-50 rounded-full p-4 mb-3">
                <IconSymbol name={status === 'failed' ? 'exclamationmark.triangle.fill' : 'nosign'} size={28} color={BRAND.blue} />
              </View>
              <Text className="text-lg font-bold text-gray-900 text-center mb-1">
                {status === 'failed' ? 'Impossible de charger la liste' : 'Personne de bloqué'}
              </Text>
              {status === 'failed' ? (
                <Pressable onPress={load} className="mt-2 active:opacity-60">
                  <Text className="text-base font-semibold text-brand">Réessayer</Text>
                </Pressable>
              ) : (
                <Text className="text-sm text-gray-500 text-center">
                  Pour bloquer quelqu&apos;un, utilisez « Signaler ou bloquer » sur un événement, un groupe ou un membre.
                </Text>
              )}
            </View>
          }
        />
      )}
    </View>
  );
}
