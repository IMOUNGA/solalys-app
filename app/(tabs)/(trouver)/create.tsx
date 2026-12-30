import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Platform,
  SafeAreaView,
  KeyboardAvoidingView,
  ActivityIndicator,
  Modal,
  Switch,
  Image,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Calendar } from 'react-native-calendars';
import * as ImagePicker from 'expo-image-picker';
import { PHOTO_PICKER_OPTIONS } from '@/lib/photoPicker';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { apiService } from '@/services/apiService';
import { apiErrorMessage } from '@/store/thunks/authThunks';
import { fetchEventsThunk } from '@/store/thunks/eventsThunks';
import { fetchMyGroupsThunk } from '@/store/thunks/groupsThunks';
import { useSuccessAlert, useErrorAlert } from '@/hooks/useAlert';
import { useSubscriptionTier } from '@/hooks/useSubscriptionTier';
import { UpgradeRequired } from '@/components/ui/UpgradeRequired';
import { FormBlock, FieldLabel, inputClass } from '@/components/event/form/FormBlock';
import { TimePickerSheet, formatTime, toMinutes, fromMinutes, type TimeOfDay } from '@/components/event/form/TimePickerSheet';
import { PlaceField, type ManualPlace } from '@/components/event/form/PlaceField';
import type { Place } from '@/core/places/placeSearch';
import { BRAND, initialsOf } from '@/lib/brand';

const MAX_DESCRIPTION_LENGTH = 500;
const MAX_IMAGES = 5;
const DEFAULT_START: TimeOfDay = { hours: 14, minutes: 0 };
const DEFAULT_SEATS = 20;

const WEEKDAYS_PLURAL = ['dimanches', 'lundis', 'mardis', 'mercredis', 'jeudis', 'vendredis', 'samedis'];

const formatDate = (d: Date) =>
  d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase());

/** Date du jour au format AAAA-MM-JJ, en heure locale (pas en UTC). */
const localDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function CreateEventScreen() {
  const dispatch = useAppDispatch();
  const { myGroups } = useAppSelector((state) => state.groups);
  const showSuccess = useSuccessAlert();
  const showError = useErrorAlert();
  const { hasPro, loading: tierLoading } = useSubscriptionTier();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<ImagePicker.ImagePickerAsset[]>([]);

  // 14h déjà passé : on propose demain plutôt qu'un horaire refusé par le serveur.
  const [date, setDate] = useState(() => {
    const day = new Date();
    if (day.getHours() >= DEFAULT_START.hours) day.setDate(day.getDate() + 1);
    return day;
  });
  const [showCalendar, setShowCalendar] = useState(false);
  const [startTime, setStartTime] = useState<TimeOfDay>(DEFAULT_START);
  const [endTime, setEndTime] = useState<TimeOfDay>({ hours: 16, minutes: 0 });
  const [timeSheet, setTimeSheet] = useState<'start' | 'end' | null>(null);
  const [isRecurring, setIsRecurring] = useState(false);

  const [place, setPlace] = useState<Place | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manual, setManual] = useState<ManualPlace>({ city: '', country: 'France', address: '' });
  const [link, setLink] = useState('');

  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [hasLimitedSeats, setHasLimitedSeats] = useState(false);
  const [maxSeats, setMaxSeats] = useState(DEFAULT_SEATS);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Les groupes ne sont chargés que par l'onglet Groupes : on les charge ici aussi.
  useEffect(() => {
    dispatch(fetchMyGroupsThunk());
  }, [dispatch]);

  // ─── Validation ───────────────────────────────────────────────────────────

  const hasPlace = manualMode
    ? manual.city.trim().length > 0 && manual.country.trim().length > 0
    : place !== null;
  const timesValid = toMinutes(endTime) > toMinutes(startTime);
  const isPast = new Date(date).setHours(startTime.hours, startTime.minutes, 0, 0) <= Date.now();
  const missing = [
    !name.trim() && 'un titre',
    !hasPlace && 'un lieu',
    isPast && 'une date à venir',
    !timesValid && 'une heure de fin après le début',
    isRecurring && !selectedGroupId && 'un groupe (pour un événement récurrent)',
  ].filter(Boolean) as string[];
  const canSubmit = missing.length === 0;

  // ─── Actions ──────────────────────────────────────────────────────────────

  const changeStart = (time: TimeOfDay) => {
    // L'heure de fin suit le début en gardant la même durée.
    const duration = toMinutes(endTime) - toMinutes(startTime);
    const end = Math.min(toMinutes(time) + (duration > 0 ? duration : 60), 23 * 60 + 45);
    setStartTime(time);
    setEndTime(fromMinutes(end));
  };

  const pickImages = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        ...PHOTO_PICKER_OPTIONS,
        allowsMultipleSelection: true,
        selectionLimit: MAX_IMAGES - images.length,
      });
      if (!result.canceled && result.assets) {
        setImages([...images, ...result.assets].slice(0, MAX_IMAGES));
      }
    } catch {
      Alert.alert('Erreur', 'Impossible de sélectionner les images');
    }
  };

  const removeImage = (index: number) => setImages(images.filter((_, i) => i !== index));

  const uploadImages = async (eventId: number) => {
    const urls: string[] = [];
    let failed = 0;
    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      try {
        const ext = image.uri.split('.').pop();
        const formData = new FormData();
        formData.append('file', { uri: image.uri, name: `photo-${i + 1}.${ext}`, type: `image/${ext}` } as any);
        formData.append('type', 'events');
        formData.append('resourceId', eventId.toString());
        formData.append('index', i.toString());
        const res = await apiService.upload.image(formData);
        if (res.data.url) urls.push(res.data.url);
      } catch {
        failed++;
      }
    }
    if (urls.length > 0) await apiService.events.update(eventId, { images: urls });
    return failed;
  };

  const handleSubmit = async () => {
    if (!canSubmit || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const start = new Date(date);
      start.setHours(startTime.hours, startTime.minutes, 0, 0);
      const end = new Date(date);
      end.setHours(endTime.hours, endTime.minutes, 0, 0);

      const eventData: any = {
        name: name.trim(),
        hours: start.toISOString(),
        endTime: end.toISOString(),
      };
      if (description.trim()) eventData.description = description.trim();
      if (link.trim()) eventData.link = link.trim();
      if (selectedGroupId) eventData.groupId = selectedGroupId;
      if (hasLimitedSeats) eventData.maxParticipants = maxSeats;

      if (manualMode) {
        eventData.city = manual.city.trim();
        eventData.country = manual.country.trim();
        if (manual.address.trim()) eventData.adress = manual.address.trim();
      } else if (place) {
        eventData.city = place.city;
        eventData.country = place.country;
        if (place.street) eventData.adress = [place.street, place.postcode].filter(Boolean).join(', ');
        eventData.latitude = place.latitude;
        eventData.longitude = place.longitude;
      }

      let created: any;
      if (isRecurring && selectedGroupId) {
        const res = await apiService.recurringEvents.create(selectedGroupId, eventData);
        created = res.data.firstEvent;
      } else {
        const res = await apiService.events.create(eventData);
        created = res.data;
      }

      const failedUploads = images.length > 0 && created?.id ? await uploadImages(created.id) : 0;
      if (failedUploads > 0) {
        showError(`Événement créé, mais ${failedUploads} photo(s) n'ont pas pu être envoyées. Ajoutez-les depuis la modification de l'événement.`);
      } else {
        showSuccess(isRecurring ? 'Événement publié. Les prochaines dates sont déjà au programme.' : 'Événement publié');
      }

      await dispatch(fetchEventsThunk({}));
      router.back();
    } catch (error: any) {
      showError(apiErrorMessage(error, "Une erreur est survenue lors de la création de l'événement"));
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Rendu ────────────────────────────────────────────────────────────────

  return (
    <View className="flex-1 bg-gray-100">
      <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <SafeAreaView>
          <View className="px-5 pt-3 pb-5">
            <Pressable
              onPress={() => router.back()}
              className="bg-white/20 rounded-full w-9 h-9 items-center justify-center mb-3"
              accessibilityLabel="Fermer"
            >
              <IconSymbol name="xmark" size={18} color="#fff" />
            </Pressable>
            <Text className="text-white text-2xl font-bold">Nouvel événement</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
        {tierLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={BRAND.blue} />
          </View>
        ) : !hasPro ? (
          <UpgradeRequired message="La création d'événements nécessite un abonnement Pro ou supérieur." />
        ) : (
          <>
            <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
              {/* Couverture */}
              {images.length === 0 ? (
                <Pressable
                  onPress={pickImages}
                  className="mx-4 mb-3 h-40 rounded-2xl items-center justify-center bg-brand-50 active:opacity-70"
                  style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: BRAND.blueMuted }}
                >
                  <IconSymbol name="camera.fill" size={28} color={BRAND.blue} />
                  <Text className="text-brand font-semibold mt-2">Ajouter une photo de couverture</Text>
                  <Text className="text-gray-500 text-xs mt-0.5">Jusqu&apos;à {MAX_IMAGES} photos, 10 Mo chacune</Text>
                </Pressable>
              ) : (
                <View className="mx-4 mb-3">
                  <View className="h-44 rounded-2xl overflow-hidden">
                    <Image source={{ uri: images[0].uri }} className="w-full h-full" resizeMode="cover" />
                    <View className="absolute left-3 bottom-3 bg-black/50 rounded-full px-2.5 py-1">
                      <Text className="text-white text-xs font-semibold">Couverture</Text>
                    </View>
                    <Pressable
                      onPress={() => removeImage(0)}
                      className="absolute top-2 right-2 bg-black/50 rounded-full w-8 h-8 items-center justify-center"
                      accessibilityLabel="Retirer la photo de couverture"
                    >
                      <IconSymbol name="xmark" size={14} color="#fff" />
                    </Pressable>
                  </View>
                  <View className="flex-row gap-2 mt-2">
                    {images.slice(1).map((img, i) => (
                      <View key={img.uri}>
                        <Image source={{ uri: img.uri }} className="w-16 h-16 rounded-xl" resizeMode="cover" />
                        <Pressable
                          onPress={() => removeImage(i + 1)}
                          className="absolute -top-1.5 -right-1.5 bg-gray-800 rounded-full w-5 h-5 items-center justify-center"
                          accessibilityLabel="Retirer la photo"
                        >
                          <IconSymbol name="xmark" size={10} color="#fff" />
                        </Pressable>
                      </View>
                    ))}
                    {images.length < MAX_IMAGES && (
                      <Pressable
                        onPress={pickImages}
                        className="w-16 h-16 rounded-xl bg-white items-center justify-center active:opacity-70"
                        accessibilityLabel="Ajouter des photos"
                      >
                        <IconSymbol name="plus" size={22} color={BRAND.blue} />
                      </Pressable>
                    )}
                  </View>
                </View>
              )}

              {/* L'essentiel */}
              <FormBlock title="L'essentiel">
                <FieldLabel>Titre *</FieldLabel>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Petit-déjeuner d'affaires"
                  className={inputClass}
                  placeholderTextColor="#9CA3AF"
                  maxLength={255}
                />
                <View className="mt-3">
                  <FieldLabel
                    right={
                      <Text className="text-xs text-gray-400">
                        {description.length}/{MAX_DESCRIPTION_LENGTH}
                      </Text>
                    }
                  >
                    Description
                  </FieldLabel>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder="Ce qui attend les participants…"
                    className={inputClass}
                    style={{ minHeight: 90 }}
                    placeholderTextColor="#9CA3AF"
                    multiline
                    maxLength={MAX_DESCRIPTION_LENGTH}
                    textAlignVertical="top"
                  />
                </View>
              </FormBlock>

              {/* Quand */}
              <FormBlock title="Quand">
                <Pressable
                  onPress={() => setShowCalendar(true)}
                  className="flex-row items-center justify-between py-2 active:opacity-60"
                >
                  <View className="flex-row items-center">
                    <IconSymbol name="calendar" size={20} color={BRAND.blue} />
                    <Text className="text-base font-semibold text-gray-900 ml-3">{formatDate(date)}</Text>
                  </View>
                  <IconSymbol name="chevron.right" size={16} color="#9CA3AF" />
                </Pressable>
                <View className="flex-row gap-2 mt-2">
                  {(['start', 'end'] as const).map((which) => {
                    const t = which === 'start' ? startTime : endTime;
                    const invalid = which === 'end' && !timesValid;
                    return (
                      <Pressable
                        key={which}
                        onPress={() => setTimeSheet(which)}
                        className={`flex-1 rounded-xl py-2.5 items-center border active:opacity-70 ${
                          invalid ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-gray-50'
                        }`}
                      >
                        <Text className="text-xs text-gray-500">{which === 'start' ? 'Début' : 'Fin'}</Text>
                        <Text className={`text-lg font-bold ${invalid ? 'text-red-600' : 'text-gray-900'}`}>{formatTime(t)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {!timesValid && (
                  <Text className="text-xs text-red-500 mt-1.5">L&apos;heure de fin doit être après l&apos;heure de début.</Text>
                )}
                <View className="flex-row items-center justify-between mt-4">
                  <View className="flex-1 pr-3">
                    <Text className="text-[15px] font-semibold text-gray-900">Répéter chaque semaine</Text>
                    <Text className="text-xs text-gray-500 mt-0.5">
                      {isRecurring
                        ? `Tous les ${WEEKDAYS_PLURAL[date.getDay()]} à ${formatTime(startTime)}`
                        : 'Les prochaines dates se créent toutes seules'}
                    </Text>
                  </View>
                  <Switch
                    value={isRecurring}
                    onValueChange={setIsRecurring}
                    trackColor={{ false: '#D1D5DB', true: BRAND.blue }}
                    thumbColor="#fff"
                  />
                </View>
              </FormBlock>

              {/* Où */}
              <FormBlock title="Où">
                <PlaceField
                  place={place}
                  onPlaceChange={setPlace}
                  manual={manual}
                  onManualChange={setManual}
                  manualMode={manualMode}
                  onManualModeChange={setManualMode}
                />
                <View className="flex-row items-start mt-3">
                  <IconSymbol name="lock.fill" size={12} color="#6B7280" />
                  <Text className="text-xs text-gray-500 ml-1.5 flex-1">
                    L&apos;adresse exacte n&apos;est visible que par les inscrits et les membres du groupe. Les autres voient la ville.
                  </Text>
                </View>
                <View className="mt-4">
                  <FieldLabel>Lien visio ou billetterie</FieldLabel>
                  <TextInput
                    value={link}
                    onChangeText={setLink}
                    placeholder="https://"
                    className={inputClass}
                    placeholderTextColor="#9CA3AF"
                    keyboardType="url"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </FormBlock>

              {/* Groupe */}
              {myGroups && myGroups.length > 0 && (
                <FormBlock title="Groupe">
                  {isRecurring && !selectedGroupId && (
                    <Text className="text-xs text-red-500 mb-2">Un événement récurrent doit être rattaché à un groupe.</Text>
                  )}
                  <View className="flex-row flex-wrap gap-2">
                    {[null, ...myGroups].map((group) => {
                      const id = group?.id ?? null;
                      const selected = selectedGroupId === id;
                      return (
                        <Pressable
                          key={id ?? 'none'}
                          onPress={() => setSelectedGroupId(id)}
                          className={`flex-row items-center rounded-full px-3 py-2 border ${
                            selected ? 'bg-brand-50 border-brand' : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          {group && (
                            <View className="w-6 h-6 rounded-full bg-brand items-center justify-center mr-2">
                              <Text className="text-white text-[10px] font-bold">{initialsOf(group.name)}</Text>
                            </View>
                          )}
                          <Text className={`text-sm ${selected ? 'text-brand-600 font-semibold' : 'text-gray-700'}`}>
                            {group ? group.name : 'Aucun groupe'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </FormBlock>
              )}

              {/* Participants */}
              <FormBlock title="Participants">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-[15px] font-semibold text-gray-900">Places limitées</Text>
                    <Text className="text-xs text-gray-500 mt-0.5">
                      {hasLimitedSeats ? 'Inscriptions fermées une fois complet' : 'Ouvert à tous sans limite'}
                    </Text>
                  </View>
                  <Switch
                    value={hasLimitedSeats}
                    onValueChange={setHasLimitedSeats}
                    trackColor={{ false: '#D1D5DB', true: BRAND.blue }}
                    thumbColor="#fff"
                  />
                </View>
                {hasLimitedSeats && (
                  <View className="flex-row items-center justify-center mt-4">
                    <Stepper icon="minus" label="Une place de moins" onPress={() => setMaxSeats((n) => Math.max(1, n - 1))} />
                    <TextInput
                      value={String(maxSeats)}
                      onChangeText={(t) => {
                        const n = parseInt(t.replace(/\D/g, ''), 10);
                        setMaxSeats(Number.isFinite(n) ? Math.min(Math.max(n, 1), 10000) : 1);
                      }}
                      keyboardType="number-pad"
                      className="text-3xl font-bold text-gray-900 text-center mx-4"
                      style={{ minWidth: 64 }}
                      selectTextOnFocus
                    />
                    <Stepper icon="plus" label="Une place de plus" onPress={() => setMaxSeats((n) => Math.min(10000, n + 1))} />
                    <Text className="text-sm text-gray-500 ml-3">places</Text>
                  </View>
                )}
              </FormBlock>
            </ScrollView>

            {/* Barre de publication */}
            <View className="bg-white border-t border-gray-200 px-4 pt-3 pb-4">
              {!canSubmit && (
                <Text className="text-xs text-gray-500 text-center mb-2">Il manque {missing.join(', ')}.</Text>
              )}
              <Pressable
                onPress={handleSubmit}
                disabled={!canSubmit || isSubmitting}
                className={`py-4 rounded-2xl items-center ${canSubmit ? 'bg-brand active:opacity-80' : 'bg-gray-300'}`}
              >
                {isSubmitting ? (
                  <View className="flex-row items-center gap-2">
                    <ActivityIndicator color="#fff" />
                    <Text className="text-white font-bold text-base">Publication…</Text>
                  </View>
                ) : (
                  <Text className="text-white font-bold text-base">Publier l&apos;événement</Text>
                )}
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      <TimePickerSheet
        visible={timeSheet !== null}
        title={timeSheet === 'start' ? 'Heure de début' : 'Heure de fin'}
        value={timeSheet === 'end' ? endTime : startTime}
        onSelect={(t) => (timeSheet === 'start' ? changeStart(t) : setEndTime(t))}
        onClose={() => setTimeSheet(null)}
      />

      <Modal visible={showCalendar} transparent animationType="slide" onRequestClose={() => setShowCalendar(false)}>
        <Pressable className="flex-1 bg-black/40" onPress={() => setShowCalendar(false)} />
        <View className="bg-white rounded-t-3xl overflow-hidden">
          <SafeAreaView>
            <View className="flex-row items-center justify-between px-6 py-4 border-b border-gray-100">
              <Text className="text-lg font-bold text-gray-900">Choisir une date</Text>
              <Pressable onPress={() => setShowCalendar(false)} hitSlop={10} accessibilityLabel="Fermer">
                <IconSymbol name="xmark.circle.fill" size={28} color="#9CA3AF" />
              </Pressable>
            </View>
            <Calendar
              current={localDay(date)}
              minDate={localDay(new Date())}
              firstDay={1}
              onDayPress={(day) => {
                setDate(new Date(day.year, day.month - 1, day.day));
                setShowCalendar(false);
              }}
              markedDates={{ [localDay(date)]: { selected: true, selectedColor: BRAND.blue } }}
              theme={{
                todayTextColor: BRAND.blue,
                selectedDayBackgroundColor: BRAND.blue,
                selectedDayTextColor: '#ffffff',
                arrowColor: BRAND.blue,
                monthTextColor: '#111827',
                textMonthFontWeight: 'bold',
                textMonthFontSize: 18,
                textDayFontSize: 16,
                textDayHeaderFontSize: 14,
              }}
            />
            <View className="h-6" />
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

function Stepper({ icon, label, onPress }: { icon: 'plus' | 'minus'; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      className="w-11 h-11 rounded-full bg-gray-100 items-center justify-center active:bg-gray-200"
    >
      <IconSymbol name={icon} size={20} color="#374151" />
    </Pressable>
  );
}
