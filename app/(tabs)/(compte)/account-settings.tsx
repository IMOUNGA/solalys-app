import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, KeyboardAvoidingView, Platform, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { refreshUserThunk } from '@/store/thunks/authThunks';
import { Avatar } from '@/components/Avatar';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { FormBlock, FieldLabel, inputClass } from '@/components/event/form/FormBlock';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { apiService } from '@/services/apiService';
import { BRAND } from '@/lib/brand';

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  autoCapitalize = 'sentences',
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  autoCapitalize?: 'words' | 'sentences';
}) {
  return (
    <View className="mb-3">
      <FieldLabel>{label}</FieldLabel>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        autoCapitalize={autoCapitalize}
        className={inputClass}
      />
    </View>
  );
}

const AccountSettingsScreen = () => {
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state.auth);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();

  const [firstname, setFirstname] = useState('');
  const [lastname, setLastname] = useState('');
  const [metier, setMetier] = useState('');
  const [offre, setOffre] = useState('');
  const [recherche, setRecherche] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstname((user as any).firstname || '');
      setLastname((user as any).lastname || '');
      setMetier((user as any).metier || '');
      setOffre((user as any).offre || '');
      setRecherche((user as any).recherche || '');
    }
  }, [user]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiService.users.updateMe({
        firstname: firstname.trim(),
        lastname: lastname.trim(),
        metier: metier.trim(),
        offre: offre.trim(),
        recherche: recherche.trim(),
      });
      await dispatch(refreshUserThunk()).unwrap();
      showSuccess('Informations enregistrées');
    } catch (error: any) {
      showError(error?.response?.data?.message || error?.message || 'Impossible d’enregistrer vos informations');
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) {
    return (
      <View style={{ flex: 1 }} className="items-center justify-center bg-gray-100">
        <ActivityIndicator size="large" color={BRAND.blue} />
      </View>
    );
  }

  const fullName = `${firstname} ${lastname}`.trim();

  return (
    <View style={{ flex: 1 }} className="bg-gray-100">
      <GradientHeader title="Mes informations" subtitle="Visibles par les membres de vos groupes" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <FormBlock title="Identité">
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Field label="Prénom" value={firstname} onChangeText={setFirstname} placeholder="Prénom" autoCapitalize="words" />
              </View>
              <View className="flex-1">
                <Field label="Nom" value={lastname} onChangeText={setLastname} placeholder="Nom" autoCapitalize="words" />
              </View>
            </View>
          </FormBlock>

          <FormBlock title="Dans l'annuaire">
            <Field label="Métier" value={metier} onChangeText={setMetier} placeholder="Avocat, comptable, développeur…" />
            <Field label="Ce que je propose" value={offre} onChangeText={setOffre} placeholder="Conseil juridique pour startups" />
            <Field label="Ce que je recherche" value={recherche} onChangeText={setRecherche} placeholder="Un client SaaS B2B" />
            <View className="rounded-xl px-3 py-2.5 bg-gold-50">
              <Text className="text-xs leading-4" style={{ color: '#7A5300' }}>
                Un seul membre par métier dans chaque groupe : vous ne pourrez pas rejoindre un groupe où votre métier est déjà pris.
              </Text>
            </View>
          </FormBlock>

          {/* Aperçu en direct de la fiche dans l'annuaire */}
          <FormBlock title="Aperçu">
            <View className="flex-row items-start gap-3">
              <Avatar uri={(user as any).avatar} name={fullName || '?'} size={44} />
              <View className="flex-1">
                <Text className="text-base font-semibold text-gray-900">{fullName || 'Votre nom'}</Text>
                <Text className="text-sm mt-0.5" style={{ color: metier.trim() ? BRAND.blue : '#9CA3AF' }}>
                  {metier.trim() || 'Métier non renseigné'}
                </Text>
                {!!offre.trim() && (
                  <Text className="text-sm text-gray-600 mt-1.5">
                    <Text className="font-semibold text-gray-900">Propose : </Text>
                    {offre.trim()}
                  </Text>
                )}
                {!!recherche.trim() && (
                  <Text className="text-sm text-gray-600 mt-0.5">
                    <Text className="font-semibold text-gray-900">Recherche : </Text>
                    {recherche.trim()}
                  </Text>
                )}
              </View>
            </View>
          </FormBlock>

          {/* Action rare et définitive : volontairement discrète en fin de page */}
          <Pressable
            onPress={() => router.push('/(tabs)/(compte)/delete-account' as any)}
            className="py-4 items-center active:opacity-60"
          >
            <Text className="text-sm font-semibold text-red-500">Supprimer mon compte</Text>
          </Pressable>
        </ScrollView>

        {/* La barre d'onglets est en dessous : pas de marge de sécurité en plus. */}
        <View className="bg-white border-t border-gray-200">
          <View className="px-4 py-3">
            <Pressable
              onPress={handleSave}
              disabled={isSaving}
              className={`rounded-2xl py-4 ${isSaving ? 'opacity-60' : 'active:opacity-90'}`}
              style={{ backgroundColor: BRAND.blue }}
            >
              <Text className="text-white text-center font-bold text-base">{isSaving ? 'Enregistrement…' : 'Enregistrer'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

export default AccountSettingsScreen;
