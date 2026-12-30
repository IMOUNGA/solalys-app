import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, KeyboardAvoidingView, Platform, ScrollView, TextInput as RNTextInput, FlatList } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { AMOUNT_ERROR, amountInputOnly, parseAmount } from '@/lib/amount';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Avatar } from '@/components/Avatar';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { useSmartBack } from '@/hooks/useSmartBack';
import { apiService } from '@/services/apiService';
import type { NetworkContact } from '@/types/referral';

export default function CreateRevenueScreen() {
  const { id } = useLocalSearchParams();
  const groupId = Number(id);
  const [network, setNetwork] = useState<NetworkContact[]>([]);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isSending, setIsSending] = useState(false);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();
  const goBack = useSmartBack();

  useEffect(() => {
    apiService.users.getMyNetwork()
      .then((res: any) => setNetwork(res.data || []))
      .catch(() => {});
  }, []);

  const handleCreate = async () => {
    const parsedAmount = parseAmount(amount);
    if (!parsedAmount) {
      showError(AMOUNT_ERROR);
      return;
    }
    if (!description.trim()) {
      showError('Merci de décrire ce CA');
      return;
    }

    setIsSending(true);
    try {
      await apiService.referrals.logRevenue(groupId, {
        amount: parsedAmount,
        description: description.trim(),
        fromUserId: selectedId ?? undefined,
      });
      showSuccess('CA ajouté à votre activité');
      goBack();
    } catch (error: any) {
      showError(error?.response?.data?.message || "Impossible d'ajouter ce CA");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <GradientHeader title="Ajouter du CA" onBack={goBack} />

        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View className="bg-white rounded-2xl p-4 gap-4">
          <View className="gap-2">
            <Text className="text-xs font-semibold text-gray-500">Montant (€)</Text>
            <View className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5">
              <RNTextInput
                className="text-[16px] text-gray-900 dark:text-white"
                placeholder="1500"
                placeholderTextColor="#9ca3af"
                keyboardType="decimal-pad"
                value={amount}
                onChangeText={(text) => setAmount(amountInputOnly(text))}
              />
            </View>
          </View>

          <View className="gap-2">
            <Text className="text-xs font-semibold text-gray-500">Description</Text>
            <View className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5">
              <RNTextInput
                className="text-[16px] text-gray-900 dark:text-white"
                placeholder="Ex: Mission de conseil pour un client du groupe"
                placeholderTextColor="#9ca3af"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={{ minHeight: 70 }}
                maxLength={500}
              />
            </View>
          </View>

          <View className="gap-2">
            <Text className="text-xs font-semibold text-gray-500">
              Créditer un membre (facultatif)
            </Text>
            <Text className="text-xs text-gray-500 dark:text-gray-400 -mt-1">
              Si cette affaire vient d’une mise en relation informelle avec quelqu’un de votre réseau
            </Text>

            {selectedId && (
              <Pressable
                onPress={() => setSelectedId(null)}
                className="flex-row items-center gap-1.5 self-start bg-gray-100 dark:bg-gray-800 rounded-full px-3 py-1.5 mt-1"
              >
                <Text className="text-xs font-semibold text-gray-600 dark:text-gray-300">Retirer la sélection</Text>
                <IconSymbol name="xmark.circle.fill" size={14} color="#6B7280" />
              </Pressable>
            )}

            <FlatList
              data={network}
              keyExtractor={(item) => String(item.id)}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
              renderItem={({ item }) => {
                const isSelected = selectedId === item.id;
                return (
                  <Pressable
                    onPress={() => setSelectedId(isSelected ? null : item.id)}
                    className="items-center"
                    style={{ width: 72 }}
                  >
                    <View style={isSelected ? { borderWidth: 2, borderColor: BRAND.blue, borderRadius: 999 } : undefined}>
                      <Avatar name={`${item.firstname} ${item.lastname}`} uri={item.avatar} size={52} />
                    </View>
                    <Text numberOfLines={1} className="text-xs text-gray-600 dark:text-gray-400 mt-1 text-center">
                      {item.firstname}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>

          </View>

          <Pressable
            onPress={handleCreate}
            disabled={isSending}
            className={`rounded-2xl overflow-hidden ${isSending ? 'opacity-60' : 'active:opacity-90'}`}
          >
            <View style={{ backgroundColor: BRAND.blue, paddingVertical: 16 }}>
              <Text className="text-white text-center font-bold text-base">
                {isSending ? 'Ajout...' : 'Ajouter le CA'}
              </Text>
            </View>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
