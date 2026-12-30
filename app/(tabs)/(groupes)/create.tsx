import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, KeyboardAvoidingView, ActivityIndicator, Platform, Image } from 'react-native';
import { router } from 'expo-router';
import { GradientHeader } from '@/components/ui/GradientHeader';
import { UpgradeRequired } from '@/components/ui/UpgradeRequired';
import { FormBlock, FieldLabel, inputClass } from '@/components/event/form/FormBlock';
import { BRAND } from '@/lib/brand';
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

export default function CreateGroupScreen() {
  const dispatch = useAppDispatch();
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();

  const [tierLoading, setTierLoading] = useState(true);
  const [hasPro, setHasPro] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [images, setImages] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [name, setName] = useState('');
  const [slogan, setSlogan] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [address, setAddress] = useState('');
  const [link, setLink] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await apiService.users.getSubscription();
        const tier = res.data?.subscriptionTier ?? 'gratuit';
        setHasPro(tier === 'pro' || tier === 'organisateur');
      } catch {
        setHasPro(false);
      } finally {
        setTierLoading(false);
      }
    })();
  }, []);

  const pickImages = async () => {
    if (images.length >= MAX_IMAGES) {
      showError(`Vous ne pouvez ajouter que ${MAX_IMAGES} images maximum`);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      ...PHOTO_PICKER_OPTIONS,
      allowsMultipleSelection: true,
      selectionLimit: MAX_IMAGES - images.length,
    });

    if (!result.canceled && result.assets) {
      const validImages = result.assets.filter((img) => {
        if (img.fileSize && img.fileSize > 10 * 1024 * 1024) {
          showError('Une ou plusieurs images dépassent 10 Mo');
          return false;
        }
        return true;
      });
      setImages([...images, ...validImages].slice(0, MAX_IMAGES));
    }
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  const handleCreate = async () => {
    if (!name.trim() || !city.trim() || !country.trim()) {
      showError('Veuillez remplir tous les champs obligatoires');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await apiService.groups.create({
        name: name.trim(),
        slogan: slogan.trim() || undefined,
        city: city.trim(),
        country: country.trim(),
        adresse: address.trim() || undefined,
        link: link.trim() || undefined,
      });
      const createdGroup = response.data;
      let failedUploads = 0;

      if (images.length > 0) {
        const uploadedImageUrls: string[] = [];
        for (let i = 0; i < images.length; i++) {
          const image = images[i];
          try {
            const fileType = image.uri.split('.').pop()?.toLowerCase() || 'jpg';
            const formData = new FormData();
            formData.append('file', {
              uri: image.uri,
              name: `group-${createdGroup.id}-${i}.${fileType}`,
              type: `image/${fileType}`,
            } as any);
            formData.append('type', 'groups');
            formData.append('resourceId', createdGroup.id.toString());
            formData.append('index', String(i));

            const uploadResponse = await apiService.upload.image(formData);
            if (uploadResponse.data.url) {
              uploadedImageUrls.push(uploadResponse.data.url);
            }
          } catch {
            // Le groupe est déjà créé : l'échec est signalé à la fin, sans bloquer.
            failedUploads++;
          }
        }

        if (uploadedImageUrls.length > 0) {
          await apiService.groups.update(createdGroup.id, { images: uploadedImageUrls });
        }
      }

      if (failedUploads > 0) {
        showError(`Groupe créé, mais ${failedUploads} photo(s) n'ont pas pu être envoyées. Ajoutez-les depuis la modification du groupe.`);
      } else {
        showSuccess('Groupe créé avec succès');
      }
      await dispatch(fetchMyGroupsThunk());
      router.replace(`/(tabs)/(groupes)/${createdGroup.id}` as any);
    } catch (error: any) {
      showError(error?.response?.data?.message || 'Erreur lors de la création du groupe');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (tierLoading) {
    return (
      <View className="flex-1 bg-gray-100 items-center justify-center">
        <ActivityIndicator size="large" color={BRAND.blue} />
      </View>
    );
  }

  if (!hasPro) {
    return (
      <View className="flex-1 bg-gray-100">
        <GradientHeader title="Créer un groupe" />
        <UpgradeRequired message="Créer un groupe est inclus dans les formules Pro et Organisateur. Vous pouvez toujours rejoindre un groupe existant sur invitation." />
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

  return (
    <View className="flex-1 bg-gray-100">
      <GradientHeader title="Créer un groupe" subtitle="Vous en serez le président" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <FormBlock title={`Photos (${images.length}/${MAX_IMAGES})`}>
            <View className="flex-row flex-wrap gap-2">
              {images.map((image, index) => (
                <View key={index} className="relative">
                  <Image source={{ uri: image.uri }} className="w-20 h-20 rounded-xl" resizeMode="cover" />
                  <Pressable className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1" onPress={() => removeImage(index)}>
                    <IconSymbol name="xmark" size={12} color="#fff" />
                  </Pressable>
                </View>
              ))}
              {images.length < MAX_IMAGES && (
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
          </FormBlock>

          <FormBlock title="En ligne">
            {field('Site web ou réseau social', link, setLink, 'https://…', { autoCapitalize: 'none', keyboardType: 'url' })}
          </FormBlock>
        </ScrollView>

        <View className="bg-white border-t border-gray-200 px-4 py-3">
          <Pressable
            className={`rounded-2xl py-4 ${isSubmitting ? 'opacity-60' : 'active:opacity-90'}`}
            style={{ backgroundColor: BRAND.blue }}
            onPress={handleCreate}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-white text-center font-bold text-base">Créer le groupe</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
