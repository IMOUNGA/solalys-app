import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, FlatList } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { fetchGroupMembersThunk } from '@/store/thunks/groupsThunks';
import { useSuccessAlert, useErrorAlert, useConfirmAlert } from '@/hooks/useAlert';
import { apiService } from '@/services/apiService';
import type { GroupMember } from '@/types/group';

export default function TransferPresidentScreen() {
  const { id } = useLocalSearchParams();
  const groupId = Number(id);
  const dispatch = useAppDispatch();
  const { groupMembers } = useAppSelector((state) => state.groups);
  const { user } = useAppSelector((state) => state.auth);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isSending, setIsSending] = useState(false);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();
  const showConfirm = useConfirmAlert();

  useEffect(() => {
    dispatch(fetchGroupMembersThunk(groupId));
  }, [groupId]);

  const otherMembers = (groupMembers as GroupMember[]).filter((m) => Number(user?.id) !== m.id);

  const handleTransfer = () => {
    if (!selectedId) {
      showError('Merci de choisir un membre');
      return;
    }
    const target = otherMembers.find((m) => m.id === selectedId);

    showConfirm(
      `${target?.firstname} ${target?.lastname} deviendra président(e) de ce groupe. Vous ne le serez plus. Continuer ?`,
      async () => {
        setIsSending(true);
        try {
          await apiService.groupRoles.transferPresident(groupId, selectedId);
          showSuccess('Présidence cédée !');
          router.back();
        } catch (error: any) {
          showError(error?.response?.data?.message || 'Impossible de céder la présidence');
        } finally {
          setIsSending(false);
        }
      },
      'Céder la présidence',
      'Confirmer',
    );
  };

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader title="Céder la présidence" />

      <View className="px-5 pt-4 pb-2">
        <Text className="text-xs font-semibold text-gray-500">
          À qui céder la présidence ?
        </Text>
      </View>

      <FlatList
        data={otherMembers}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
        renderItem={({ item }) => {
          const isSelected = selectedId === item.id;
          return (
            <Pressable
              onPress={() => setSelectedId(item.id)}
              className={`flex-row items-center gap-3 p-3 rounded-xl mb-2 ${isSelected ? 'bg-brand-50 dark:bg-brand-950 border-2 border-brand' : 'bg-white border-2 border-transparent'}`}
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

      <View className="bg-white border-t border-gray-200">
        <View className="px-4 py-3">
          <Pressable
            onPress={handleTransfer}
            disabled={isSending}
            className={`rounded-2xl overflow-hidden ${isSending ? 'opacity-60' : 'active:opacity-90'}`}
          >
            <View style={{ backgroundColor: BRAND.blue, paddingVertical: 16 }}>
              <Text className="text-white text-center font-bold text-base">
                {isSending ? 'Transfert...' : 'Céder la présidence'}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
