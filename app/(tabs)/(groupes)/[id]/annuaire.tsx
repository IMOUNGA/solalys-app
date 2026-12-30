import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, Pressable, ActivityIndicator, TextInput } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { fetchGroupMembersThunk } from '@/store/thunks/groupsThunks';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ReportButton } from '@/components/moderation/ReportButton';
import { Avatar } from '@/components/Avatar';
import type { GroupMember } from '@/types/group';

export default function GroupDirectoryScreen() {
  const { id } = useLocalSearchParams();
  const dispatch = useAppDispatch();
  const { groupMembers, membersStatus } = useAppSelector((state) => state.groups);
  const { user } = useAppSelector((state) => state.auth);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (id && !isNaN(Number(id))) {
      dispatch(fetchGroupMembersThunk(Number(id)));
    }
  }, [id]);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groupMembers as GroupMember[];

    return (groupMembers as GroupMember[]).filter((m) => {
      const haystack = [
        m.firstname,
        m.lastname,
        m.metier,
        m.offre,
        m.recherche,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [groupMembers, query]);

  const renderMember = ({ item }: { item: GroupMember }) => (
    <View
      className="bg-white dark:bg-gray-900 rounded-2xl p-4 mb-3"
    >
      <View className="flex-row items-center gap-3 mb-1">
        <Avatar uri={item.avatar} name={`${item.firstname} ${item.lastname}`} size={48} />
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-bold text-gray-900 dark:text-white">
              {item.firstname} {item.lastname}
            </Text>
            {item.isCreator && (
              <View className="bg-amber-100 dark:bg-amber-950 px-2 py-0.5 rounded-full">
                <Text className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Créateur
                </Text>
              </View>
            )}
          </View>
          {item.metier ? (
            <View className="flex-row items-center gap-1 mt-1">
              <IconSymbol name="briefcase.fill" size={12} color={BRAND.blue} />
              <Text className="text-sm text-brand-600 dark:text-brand-300 font-medium">
                {item.metier}
              </Text>
            </View>
          ) : (
            <Text className="text-sm text-gray-400 dark:text-gray-500 mt-1">
              Métier non renseigné
            </Text>
          )}
        </View>
        {Number(user?.id) !== item.id && (
          <ReportButton
            variant="dots"
            target={{ type: 'user', id: item.id }}
            title={`${item.firstname} ${item.lastname}`}
            author={`${item.firstname} ${item.lastname}`}
          />
        )}
      </View>

      {(item.offre || item.recherche) && (
        <View className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 gap-2">
          {item.offre && (
            <View className="flex-row items-start gap-2">
              <IconSymbol name="megaphone.fill" size={14} color={BRAND.blue} />
              <Text className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                <Text className="font-semibold">Propose : </Text>
                {item.offre}
              </Text>
            </View>
          )}
          {item.recherche && (
            <View className="flex-row items-start gap-2">
              <IconSymbol name="magnifyingglass" size={14} color={BRAND.blue} />
              <Text className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                <Text className="font-semibold">Recherche : </Text>
                {item.recherche}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      {/* Header */}
      <GradientHeader
        title="Annuaire"
        subtitle={groupMembers.length > 0 ? `${groupMembers.length} membre${groupMembers.length > 1 ? 's' : ''}` : undefined}
      />


      {/* Recherche */}
      <View className="px-4 pt-3">
        <View className="flex-row items-center gap-2 bg-white rounded-xl px-4 py-3">
          <IconSymbol name="magnifyingglass" size={18} color="#9CA3AF" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Rechercher un métier, une offre..."
            placeholderTextColor="#9CA3AF"
            className="flex-1 text-[16px] text-gray-900 dark:text-white"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')}>
              <IconSymbol name="xmark.circle.fill" size={18} color="#9CA3AF" />
            </Pressable>
          )}
        </View>
      </View>

      {membersStatus === 'loading' && groupMembers.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={BRAND.blue} />
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderMember}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          ListEmptyComponent={
            <View className="bg-white rounded-2xl p-6 items-center">
              <View className="bg-brand-50 rounded-full p-4 mb-3">
                <IconSymbol name="person.2.slash" size={28} color={BRAND.blue} />
              </View>
              <Text className="text-lg font-bold text-gray-900 text-center mb-1">
                {query ? 'Aucun résultat' : 'Aucun membre'}
              </Text>
              <Text className="text-gray-500 dark:text-gray-400 text-center">
                {query
                  ? 'Essayez un autre métier ou mot-clé'
                  : 'Ce groupe n\'a pas encore de membres'}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
