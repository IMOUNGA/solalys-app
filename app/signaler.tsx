import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { moderation } from '@/composition/dependencies';
import { FormBlock, FieldLabel, inputClass } from '@/components/event/form/FormBlock';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_REASONS,
  type ModerationTarget,
  type ModerationTargetType,
  type ReportReason,
} from '@/core/moderation/moderation';
import { useConfirmAlert, useErrorAlert, useSuccessAlert } from '@/hooks/useAlert';
import { notifyBlocksChanged } from '@/hooks/useBlocksChanged';
import { BRAND } from '@/lib/brand';

/** Signaler un contenu ou une personne à l'équipe Solalys, et bloquer son auteur. */
export default function ReportScreen() {
  const params = useLocalSearchParams<{ type: ModerationTargetType; id: string; title?: string; author?: string }>();
  const target: ModerationTarget = { type: params.type, id: Number(params.id) };
  const author = params.author || 'cette personne';
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState<'report' | 'block' | null>(null);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();
  const showConfirm = useConfirmAlert();

  const sendReport = async () => {
    if (!reason) return;
    setBusy('report');
    try {
      await moderation.report(target, reason, details);
      router.back();
      showSuccess("Merci. L'équipe Solalys va examiner ce signalement. Son auteur ne sera pas informé de votre identité.", 'Signalement envoyé');
    } catch (error: any) {
      showError(error?.response?.data?.message || "Impossible d'envoyer le signalement");
    } finally {
      setBusy(null);
    }
  };

  const block = async () => {
    setBusy('block');
    try {
      await moderation.block(target);
      router.back();
      notifyBlocksChanged(target);
      showSuccess('Vous pouvez revenir sur ce choix dans Compte › Personnes bloquées.', 'Personne bloquée');
    } catch (error: any) {
      showError(error?.response?.data?.message || 'Impossible de bloquer cette personne');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader title="Signaler ou bloquer" subtitle={params.title} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <FormBlock title="Signaler">
            {REPORT_REASONS.map((r, i) => {
              const selected = reason === r.value;
              return (
                <Pressable
                  key={r.value}
                  onPress={() => setReason(r.value)}
                  className={`flex-row items-center py-3 active:opacity-60 ${i > 0 ? 'border-t border-gray-100' : ''}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <Text className={`flex-1 text-base text-gray-900 ${selected ? 'font-semibold' : ''}`}>{r.label}</Text>
                  <View
                    className="w-5 h-5 rounded-full items-center justify-center"
                    style={{ borderWidth: selected ? 6 : 1.5, borderColor: selected ? BRAND.blue : '#D1D5DB' }}
                  />
                </Pressable>
              );
            })}
            <View className="mt-3">
              <FieldLabel>Précisions (facultatif)</FieldLabel>
              <TextInput
                value={details}
                onChangeText={setDetails}
                placeholder="Ce qui s'est passé…"
                placeholderTextColor="#9CA3AF"
                multiline
                maxLength={REPORT_DETAILS_MAX_LENGTH}
                className={inputClass}
                style={{ minHeight: 84, textAlignVertical: 'top' }}
              />
            </View>
            <Pressable
              onPress={sendReport}
              disabled={!reason || busy !== null}
              className={`rounded-2xl py-3.5 mt-4 items-center ${!reason || busy !== null ? 'opacity-40' : 'active:opacity-90'}`}
              style={{ backgroundColor: BRAND.blue }}
            >
              {busy === 'report' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text className="text-white font-bold text-base">Envoyer le signalement</Text>
              )}
            </Pressable>
          </FormBlock>

          <FormBlock title="Bloquer">
            <Text className="text-sm text-gray-600 leading-5">
              {`Vous ne verrez plus les événements, opportunités et demandes publiés par ${author}, qui ne pourra plus vous inviter ni vous envoyer de recommandation. Cette personne n'en sera pas informée.`}
            </Text>
            <Pressable
              onPress={() => showConfirm('Ses publications disparaîtront de vos listes.', block, `Bloquer ${author} ?`, 'Bloquer')}
              disabled={busy !== null}
              className={`rounded-2xl py-3.5 mt-4 border border-red-200 flex-row items-center justify-center gap-2 ${busy !== null ? 'opacity-40' : 'active:opacity-70'}`}
            >
              {busy === 'block' ? (
                <ActivityIndicator color="#EF4444" />
              ) : (
                <>
                  <IconSymbol name="nosign" size={16} color="#EF4444" />
                  <Text className="text-red-500 font-bold text-base" numberOfLines={1}>{`Bloquer ${author}`}</Text>
                </>
              )}
            </Pressable>
          </FormBlock>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
