import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, KeyboardAvoidingView, ActivityIndicator, Platform, Alert, Image, Switch } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { FormBlock, FieldLabel, inputClass } from '@/components/event/form/FormBlock';
import { BRAND } from '@/lib/brand';
import { normalizeWebLink } from '@/lib/webLink';
import * as ImagePicker from 'expo-image-picker';
import { PHOTO_PICKER_OPTIONS } from '@/lib/photoPicker';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppDispatch } from '@/hooks/useRedux';
import { apiService } from '@/services/apiService';
import { apiErrorMessage } from '@/store/thunks/authThunks';
import { fetchMyGroupsThunk } from '@/store/thunks/groupsThunks';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';

const MAX_SLOGAN_LENGTH = 255;
const MAX_IMAGES = 3;

export default function EditGroupScreen() {
  const { id } = useLocalSearchParams();
  const dispatch = useAppDispatch();
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();

  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form fields
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [name, setName] = useState('');
  const [slogan, setSlogan] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [address, setAddress] = useState('');
  const [link, setLink] = useState('');
  const [publicStats, setPublicStats] = useState(true);
  const [absenceThreshold, setAbsenceThreshold] = useState(3);

  useEffect(() => {
    loadGroupData();
  }, [id]);

  const loadGroupData = async () => {
    try {
      setLoading(true);
      const response = await apiService.groups.getById(Number(id));
      const group = response.data;

      setExistingImages(group.images || []);
      setName(group.name || '');
      setSlogan(group.slogan || '');
      setCity(group.city || '');
      setCountry(group.country || '');
      setAddress(group.adresse || '');
      setLink(group.link || '');
      setPublicStats(group.publicStats !== false);
      setAbsenceThreshold(group.absenceAlertThreshold ?? 3);
    } catch (error: any) {
      showError(error.message || 'Erreur lors du chargement du groupe');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const totalImages = existingImages.length + newImages.length;

  const pickImages = async () => {
    if (totalImages >= MAX_IMAGES) {
      showError(`Vous ne pouvez ajouter que ${MAX_IMAGES} images maximum`);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      ...PHOTO_PICKER_OPTIONS,
      allowsMultipleSelection: true,
      selectionLimit: MAX_IMAGES - totalImages,
    });

    if (!result.canceled && result.assets) {
      const validImages = result.assets.filter((img) => {
        if (img.fileSize && img.fileSize > 10 * 1024 * 1024) {
          showError('Une ou plusieurs images dépassent 10 Mo');
          return false;
        }
        return true;
      });
      setNewImages([...newImages, ...validImages]);
    }
  };

  const removeExistingImage = (index: number) => {
    setExistingImages(existingImages.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    setNewImages(newImages.filter((_, i) => i !== index));
  };

  const handleUpdate = async () => {
    if (!name.trim() || !city.trim() || !country.trim()) {
      showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    setIsSubmitting(true);
    try {
      const updateData: any = {
        name: name.trim(),
        // null (et non undefined) : un champ vidé doit être effacé côté serveur.
        slogan: slogan.trim() || null,
        city: city.trim(),
        country: country.trim(),
        adresse: address.trim() || null,
        link: normalizeWebLink(link),
        publicStats,
        absenceAlertThreshold: absenceThreshold,
      };

      const uploadedImageUrls: string[] = [];
      let failedUploads = 0;
      for (let i = 0; i < newImages.length; i++) {
        const image = newImages[i];
        try {
          const fileType = image.uri.split('.').pop()?.toLowerCase() || 'jpg';
          const formData = new FormData();
          formData.append('file', {
            uri: image.uri,
            name: `group-${id}-${Date.now()}-${i}.${fileType}`,
            type: `image/${fileType}`,
          } as any);
          formData.append('type', 'groups');
          formData.append('resourceId', String(id));
          formData.append('index', String(existingImages.length + i));

          const uploadResponse = await apiService.upload.image(formData);
          if (uploadResponse.data.url) {
            uploadedImageUrls.push(uploadResponse.data.url);
          }
        } catch {
          // Un échec d'upload ne bloque pas le reste de la mise à jour, mais il est signalé.
          failedUploads++;
        }
      }

      updateData.images = [...existingImages, ...uploadedImageUrls];

      await apiService.groups.update(Number(id), updateData);

      if (failedUploads > 0) {
        showError(`Groupe mis à jour, mais ${failedUploads} photo(s) n'ont pas pu être envoyées. Réessayez depuis la modification du groupe.`);
      } else {
        showSuccess('Groupe mis à jour avec succès');
      }

      // Refresh groups list
      await dispatch(fetchMyGroupsThunk());

      router.back();
    } catch (error: any) {
      showError(apiErrorMessage(error, 'Erreur lors de la mise à jour'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    Alert.alert(
      'Supprimer le groupe',
      'Êtes-vous sûr de vouloir supprimer ce groupe ? Cette action est irréversible et supprimera tous les événements associés.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await apiService.groups.delete(Number(id));
              showSuccess('Groupe supprimé');
              await dispatch(fetchMyGroupsThunk());
              router.replace('/(tabs)/(groupes)');
            } catch (error: any) {
              showError(error.message || 'Erreur lors de la suppression');
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View className="flex-1 bg-gray-100 items-center justify-center">
        <ActivityIndicator size="large" color={BRAND.blue} />
      </View>
    );
  }

  const field = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    placeholder: string,
    extra?: Partial<React.ComponentProps<typeof TextInput>>,
    right?: React.ReactNode,
  ) => (
    <View className="mb-3">
      <FieldLabel right={right}>{label}</FieldLabel>
      <TextInput
        className={inputClass}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        {...extra}
      />
    </View>
  );

  const removeBadge = (onPress: () => void) => (
    <Pressable className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1" onPress={onPress} hitSlop={6}>
      <IconSymbol name="xmark" size={12} color="#fff" />
    </Pressable>
  );

  return (
    <View className="flex-1 bg-gray-100">
      <GradientHeader title="Modifier le groupe" subtitle={name || undefined} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <FormBlock title={`Photos (${totalImages}/${MAX_IMAGES})`}>
            <View className="flex-row flex-wrap gap-2">
              {existingImages.map((uri, index) => (
                <View key={`existing-${index}`} className="relative">
                  <Image source={{ uri }} className="w-20 h-20 rounded-xl" resizeMode="cover" />
                  {removeBadge(() => removeExistingImage(index))}
                </View>
              ))}
              {newImages.map((image, index) => (
                <View key={`new-${index}`} className="relative">
                  <Image source={{ uri: image.uri }} className="w-20 h-20 rounded-xl" resizeMode="cover" />
                  {removeBadge(() => removeNewImage(index))}
                  <View className="absolute bottom-1 right-1 rounded-full px-2 py-0.5" style={{ backgroundColor: BRAND.gold }}>
                    <Text className="text-[10px] font-bold" style={{ color: '#5A3D00' }}>Nouvelle</Text>
                  </View>
                </View>
              ))}
              {totalImages < MAX_IMAGES && (
                <Pressable
                  className="w-20 h-20 rounded-xl bg-brand-50 items-center justify-center active:opacity-70"
                  style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: BRAND.blueMuted }}
                  onPress={pickImages}
                >
                  <IconSymbol name="camera.fill" size={22} color={BRAND.blue} />
                </Pressable>
              )}
            </View>
          </FormBlock>

          <FormBlock title="L'essentiel">
            {field('Nom du groupe *', name, setName, 'Réseau Affaires Paris')}
            {field(
              'Slogan',
              slogan,
              (text) => text.length <= MAX_SLOGAN_LENGTH && setSlogan(text),
              'Ensemble, on va plus loin',
              undefined,
              <Text className="text-xs text-gray-400">{`${slogan.length}/${MAX_SLOGAN_LENGTH}`}</Text>,
            )}
          </FormBlock>

          <FormBlock title="Où">
            <View className="flex-row gap-3">
              <View className="flex-1">{field('Ville *', city, setCity, 'Paris')}</View>
              <View className="flex-1">{field('Pays *', country, setCountry, 'France')}</View>
            </View>
            {field('Adresse', address, setAddress, '123 rue de la Paix')}
            {field('Site web ou réseau social', link, setLink, 'https://…', { autoCapitalize: 'none', keyboardType: 'url' })}
          </FormBlock>

          <FormBlock title="Réglages">
            <View className="flex-row items-center gap-3">
              <View className="flex-1">
                <Text className="text-base text-gray-900">Afficher les chiffres aux visiteurs</Text>
                <Text className="text-xs text-gray-500 mt-0.5">
                  {"CA généré (arrondi au millier) et recommandations, sur la page du groupe. Les membres voient toujours les chiffres exacts."}
                </Text>
              </View>
              <Switch value={publicStats} onValueChange={setPublicStats} trackColor={{ true: BRAND.blue, false: '#E5E7EB' }} />
            </View>

            <View className="flex-row items-center gap-3 border-t border-gray-100 mt-3 pt-3">
              <View className="flex-1">
                <Text className="text-base text-gray-900">{"Alerte d'absences"}</Text>
                <Text className="text-xs text-gray-500 mt-0.5">
                  {absenceThreshold === 0
                    ? 'Désactivée.'
                    : `Les responsables sont prévenus quand un membre manque ${absenceThreshold} réunion${absenceThreshold > 1 ? 's' : ''} de suite.`}
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => setAbsenceThreshold((v) => Math.max(0, v - 1))}
                  className="w-9 h-9 rounded-full bg-gray-100 items-center justify-center active:opacity-70"
                  accessibilityLabel="Moins"
                >
                  <Text className="text-lg font-bold" style={{ color: BRAND.blue }}>−</Text>
                </Pressable>
                <Text className="w-6 text-center text-base font-bold text-gray-900">{absenceThreshold}</Text>
                <Pressable
                  onPress={() => setAbsenceThreshold((v) => Math.min(20, v + 1))}
                  className="w-9 h-9 rounded-full bg-gray-100 items-center justify-center active:opacity-70"
                  accessibilityLabel="Plus"
                >
                  <Text className="text-lg font-bold" style={{ color: BRAND.blue }}>+</Text>
                </Pressable>
              </View>
            </View>
          </FormBlock>

          {/* Action rare et définitive : discrète en fin de page */}
          <Pressable onPress={handleDelete} disabled={isDeleting} className="py-4 items-center active:opacity-60">
            {isDeleting ? (
              <ActivityIndicator color="#EF4444" />
            ) : (
              <Text className="text-sm font-semibold text-red-500">Supprimer le groupe</Text>
            )}
          </Pressable>
        </ScrollView>

        <View className="bg-white border-t border-gray-200 px-4 py-3">
          <Pressable
            className={`rounded-2xl py-4 ${isSubmitting ? 'opacity-60' : 'active:opacity-90'}`}
            style={{ backgroundColor: BRAND.blue }}
            onPress={handleUpdate}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-white text-center font-bold text-base">Enregistrer</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
