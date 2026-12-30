import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, KeyboardAvoidingView, Platform, ScrollView, TextInput as RNTextInput, FlatList } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { fetchGroupMembersThunk } from '@/store/thunks/groupsThunks';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { apiService } from '@/services/apiService';
import { SUGGESTED_ROLE_TITLES } from '@/types/groupRole';
import type { GroupMember } from '@/types/group';

export default function CreateGroupRoleScreen() {
  const { id } = useLocalSearchParams();
  const groupId = Number(id);
  const dispatch = useAppDispatch();
  const { groupMembers } = useAppSelector((state) => state.groups);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [isSending, setIsSending] = useState(false);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();

  useEffect(() => {
    dispatch(fetchGroupMembersThunk(groupId));
  }, [groupId]);

  const finalTitle = title === 'autre' ? customTitle.trim() : title;

  const handleCreate = async () => {
    if (!selectedId) {
      showError('Merci de choisir un membre');
      return;
    }
    if (!finalTitle) {
      showError('Merci de choisir ou saisir un rôle');
      return;
    }

    setIsSending(true);
    try {
      await apiService.groupRoles.create(groupId, { userId: selectedId, title: finalTitle });
      showSuccess('Rôle attribué !');
      router.back();
    } catch (error: any) {
      showError(error?.response?.data?.message || "Impossible d'attribuer ce rôle");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <GradientHeader title="Attribuer un rôle" />

        <View className="px-5 pt-5 pb-2">
          <Text className="text-xs font-semibold text-gray-500">À qui ?</Text>
        </View>

        <FlatList
          data={groupMembers as GroupMember[]}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}
          style={{ maxHeight: 200 }}
          renderItem={({ item }) => {
            const isSelected = selectedId === item.id;
            return (
              <Pressable
                onPress={() => setSelectedId(item.id)}
                className={`flex-row items-center gap-3 p-3 rounded-xl mb-2 ${isSelected ? 'bg-brand-50 dark:bg-brand-950 border-2 border-brand' : 'bg-gray-50 dark:bg-gray-900 border-2 border-transparent'}`}
              >
                <Avatar name={`${item.firstname} ${item.lastname}`} uri={item.avatar} size={40} />
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-gray-900 dark:text-white">
                    {item.firstname} {item.lastname}
                  </Text>
                  {item.isCreator && (
                    <Text className="text-xs text-gray-500 dark:text-gray-400">Créateur du groupe</Text>
                  )}
                </View>
                {isSelected && <IconSymbol name="checkmark.circle.fill" size={22} color={BRAND.blue} />}
              </Pressable>
            );
          }}
        />

        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View className="bg-white rounded-2xl p-4 gap-4">
          <View className="gap-2">
            <Text className="text-xs font-semibold text-gray-500">Quel rôle ?</Text>
            <View className="flex-row flex-wrap gap-2">
              {SUGGESTED_ROLE_TITLES.map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setTitle(t)}
                  className={`px-3.5 py-2 rounded-full ${title === t ? 'bg-brand' : 'bg-gray-100 dark:bg-gray-900'}`}
                >
                  <Text className={`text-sm font-semibold ${title === t ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`}>
                    {t}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setTitle('autre')}
                className={`px-3.5 py-2 rounded-full ${title === 'autre' ? 'bg-brand' : 'bg-gray-100 dark:bg-gray-900'}`}
              >
                <Text className={`text-sm font-semibold ${title === 'autre' ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`}>
                  Autre
                </Text>
              </Pressable>
            </View>
          </View>

          {title === 'autre' && (
            <View className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5">
              <RNTextInput
                className="text-[16px] text-gray-900 dark:text-white"
                placeholder="Ex: Ambassadeur régional"
                placeholderTextColor="#9ca3af"
                value={customTitle}
                onChangeText={setCustomTitle}
                maxLength={100}
              />
            </View>
          )}

          <View className="flex-row items-start gap-2 bg-brand-50 dark:bg-brand-950 rounded-xl p-3">
            <IconSymbol name="info.circle.fill" size={16} color={BRAND.blue} />
            <Text className="flex-1 text-xs text-brand-600 dark:text-brand-300 leading-4">
              Un seul membre peut être Président par groupe. Les autres rôles n’ont pas de limite.
            </Text>
          </View>

          </View>

          <Pressable
            onPress={handleCreate}
            disabled={isSending}
            className={`rounded-2xl overflow-hidden ${isSending ? 'opacity-60' : 'active:opacity-90'}`}
          >
            <View style={{ backgroundColor: BRAND.blue, paddingVertical: 16 }}>
              <Text className="text-white text-center font-bold text-base">
                {isSending ? 'Attribution...' : 'Attribuer le rôle'}
              </Text>
            </View>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
