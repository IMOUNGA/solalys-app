import React, { useState } from 'react';
import { View, Text, Pressable, KeyboardAvoidingView, Platform, ScrollView, TextInput as RNTextInput, ActivityIndicator } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BRAND } from '@/lib/brand';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { TextInput } from '@/components/ui/text-input';
import { useAppSelector } from '@/hooks/useRedux';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { useSmartBack } from '@/hooks/useSmartBack';
import { useSubscriptionTier } from '@/hooks/useSubscriptionTier';
import { UpgradeRequired } from '@/components/ui/UpgradeRequired';
import { apiService } from '@/services/apiService';
import { OPPORTUNITY_TYPES, OpportunityType } from '@/types/opportunity';

export default function CreateOpportunityScreen() {
  const { id } = useLocalSearchParams();
  const { currentGroup } = useAppSelector((state) => state.groups);
  const [type, setType] = useState<OpportunityType>('prestataire');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSending, setIsSending] = useState(false);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();
  const goBack = useSmartBack();
  const { hasPro, loading: tierLoading } = useSubscriptionTier();

  const handleCreate = async () => {
    if (!title.trim() || !description.trim()) {
      showError('Merci de renseigner un titre et une description');
      return;
    }

    setIsSending(true);
    try {
      await apiService.opportunities.create(Number(id), {
        type,
        title: title.trim(),
        description: description.trim(),
      });
      showSuccess('Opportunité publiée dans le groupe !');
      goBack();
    } catch (error: any) {
      showError(error?.response?.data?.message || "Impossible de publier l'opportunité");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <GradientHeader title="Publier une opportunité" subtitle={currentGroup?.name} onBack={goBack} />

        {tierLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#F59E0B" />
          </View>
        ) : !hasPro ? (
          <UpgradeRequired message="La publication d'opportunités nécessite un abonnement Pro ou supérieur." />
        ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 20 }} keyboardShouldPersistTaps="handled">
          <View className="bg-white rounded-2xl p-4 gap-4">
          <View className="gap-2">
            <Text className="text-xs font-semibold text-gray-500">Type d’opportunité</Text>
            <View className="flex-row flex-wrap gap-2">
              {OPPORTUNITY_TYPES.map((t) => (
                <Pressable
                  key={t.value}
                  onPress={() => setType(t.value)}
                  className={`flex-row items-center gap-1.5 rounded-full px-3.5 py-2 ${
                    type === t.value ? 'bg-amber-500' : 'bg-gray-100 dark:bg-gray-900'
                  }`}
                >
                  <IconSymbol name={t.icon as any} size={14} color={type === t.value ? '#fff' : '#6B7280'} />
                  <Text className={`text-sm font-semibold ${type === t.value ? 'text-white' : 'text-gray-600 dark:text-gray-300'}`}>
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <TextInput
            label="Titre"
            value={title}
            onChangeText={setTitle}
            placeholder="Ex: Recherche comptable pour ma société"
          />

          <View className="gap-2">
            <Text className="text-xs font-semibold text-gray-500">Description</Text>
            <View className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3.5">
              <RNTextInput
                className="text-[16px] text-gray-900 dark:text-white"
                placeholder="Décrivez précisément votre besoin..."
                placeholderTextColor="#9ca3af"
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={5}
                textAlignVertical="top"
                style={{ minHeight: 110 }}
                maxLength={1000}
              />
            </View>
          </View>

          </View>

          <Pressable
            onPress={handleCreate}
            disabled={isSending}
            className={`rounded-2xl overflow-hidden ${isSending ? 'opacity-60' : 'active:opacity-90'}`}
          >
            <View style={{ backgroundColor: BRAND.blue, paddingVertical: 16 }}>
              <Text className="text-white text-center font-bold text-base">
                {isSending ? 'Publication...' : 'Publier'}
              </Text>
            </View>
          </Pressable>
        </ScrollView>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
