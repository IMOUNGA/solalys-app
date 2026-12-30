import React, { useEffect, useState, useCallback } from 'react';
import { useReconnected } from '@/lib/connectivity';
import { Pressable, Text, View, RefreshControl, ScrollView, SafeAreaView, ActivityIndicator, Platform } from "react-native";
import { router } from "expo-router";
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { PHOTO_PICKER_OPTIONS } from '@/lib/photoPicker';
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Avatar } from "@/components/Avatar";
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { logoutThunk, refreshUserThunk } from '@/store/thunks/authThunks';
import { logoutState } from '@/store/slices/authSlice';
import { fetchMyGroupsThunk } from '@/store/thunks/groupsThunks';
import { fetchMyParticipationsThunk } from '@/store/thunks/eventsThunks';
import { useSuccessAlert, useErrorAlert, useConfirmAlert } from '@/hooks/useAlert';
import { apiService } from '@/services/apiService';
import { openSitePage } from '@/lib/links';
import { logoutPurchasesUser } from '@/services/purchasesService';
import { useSubscriptionTier, type SubscriptionTier } from '@/hooks/useSubscriptionTier';
import { BRAND } from '@/lib/brand';

const TIER_LABEL: Record<SubscriptionTier, string> = { gratuit: 'Gratuit', pro: 'Pro', organisateur: 'Organisateur' };

// Version réelle de l'app (plus de texte écrit en dur), avec le build s'il est connu.
const APP_VERSION = (() => {
    const version = Constants.expoConfig?.version ?? '';
    const build = Platform.OS === 'ios' ? Constants.expoConfig?.ios?.buildNumber : Constants.expoConfig?.android?.versionCode;
    return build ? `${version} (${build})` : version;
})();

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
    const items = React.Children.toArray(children);
    return (
        <>
            <Text className="text-xs font-semibold tracking-wider text-gray-500 uppercase mx-5 mt-5 mb-2">{title}</Text>
            <View className="bg-white rounded-2xl mx-3 overflow-hidden">
                {items.map((child, i) => (
                    <View key={i}>
                        {i > 0 && <View className="h-px bg-gray-100 ml-14" />}
                        {child}
                    </View>
                ))}
            </View>
        </>
    );
}

function MenuItem({ icon, label, detail, onPress }: { icon: any; label: string; detail?: string; onPress: () => void }) {
    return (
        <Pressable onPress={onPress} className="flex-row items-center px-4 py-3.5 active:bg-gray-50">
            <View className="w-8 h-8 rounded-lg bg-brand-50 items-center justify-center">
                <IconSymbol name={icon} size={17} color={BRAND.blue} />
            </View>
            <Text className="flex-1 ml-3 text-base text-gray-900">{label}</Text>
            {!!detail && <Text className="text-sm text-gray-500 mr-1.5">{detail}</Text>}
            <IconSymbol name="chevron.right" size={16} color="#9CA3AF" />
        </Pressable>
    );
}

function Stat({ value, label, gold, onPress }: { value: string; label: string; gold?: boolean; onPress: () => void }) {
    return (
        <Pressable onPress={onPress} className="flex-1 py-3.5 items-center active:bg-gray-50">
            <Text className="text-xl font-bold" style={{ color: gold ? '#9A6A00' : BRAND.blue }} numberOfLines={1} adjustsFontSizeToFit>
                {value}
            </Text>
            <Text className="text-xs text-gray-500 mt-0.5">{label}</Text>
        </Pressable>
    );
}
const CURRENT_YEAR = new Date().getFullYear();

const CompteScreen = () => {
    const dispatch = useAppDispatch();
    const { user, status } = useAppSelector((state) => state.auth);
    const { myParticipations } = useAppSelector((state) => state.events);
    const { myGroups } = useAppSelector((state) => state.groups);
    const isAuthenticated = status === 'authenticated' && user;
    const [refreshing, setRefreshing] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [totalCA, setTotalCA] = useState(0);
    const { tier, hasPro, refresh: refreshTier } = useSubscriptionTier();
    const showSuccess = useSuccessAlert();
    const showError = useErrorAlert();
    const showConfirm = useConfirmAlert();

    // Charger les données utilisateur au montage
    useEffect(() => {
        if (isAuthenticated) {
            dispatch(fetchMyGroupsThunk());
            dispatch(fetchMyParticipationsThunk());
        }
    }, [isAuthenticated, dispatch]);

    // Le suivi du CA est réservé à la formule Pro : l'API le refuse aux comptes gratuits.
    const loadCA = useCallback(async (allowed: boolean) => {
        if (!allowed) return setTotalCA(0);
        try {
            const res: any = await apiService.referrals.getDashboard(CURRENT_YEAR);
            setTotalCA(res.data?.total || 0);
        } catch {
            // Chiffre secondaire : on garde le dernier connu.
        }
    }, []);

    useEffect(() => {
        loadCA(hasPro);
    }, [hasPro, loadCA]);

    useReconnected(() => {
        if (!isAuthenticated) return;
        dispatch(fetchMyGroupsThunk());
        dispatch(fetchMyParticipationsThunk());
    });

    const handleLogout = () => {
        showConfirm(
            'Voulez-vous vraiment vous déconnecter ?',
            async () => {
                try {
                    await dispatch(logoutThunk()).unwrap();
                    dispatch(logoutState());
                    await logoutPurchasesUser();
                    router.replace('/(tabs)/(trouver)');
                } catch (error) {
                    // Error handled
                }
            },
            'Déconnexion',
            'Se déconnecter',
        );
    };

    const onRefresh = useCallback(async () => {
        if (!isAuthenticated) return;
        setRefreshing(true);
        try {
            await Promise.all([
                dispatch(refreshUserThunk()).unwrap(),
                dispatch(fetchMyGroupsThunk()).unwrap(),
                dispatch(fetchMyParticipationsThunk()).unwrap(),
                refreshTier().then((value) => loadCA(value !== 'gratuit')),
            ]);
        } finally {
            setRefreshing(false);
        }
    }, [dispatch, isAuthenticated, refreshTier, loadCA]);

    const pickAvatar = async () => {
        if (!user) return;

        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                ...PHOTO_PICKER_OPTIONS,
                allowsEditing: true,
                aspect: [1, 1],
            });

            if (result.canceled || !result.assets || result.assets.length === 0) {
                return;
            }

            const image = result.assets[0];

            // Check file size (10MB max)
            if (image.fileSize && image.fileSize > 10 * 1024 * 1024) {
                showError('L\'image ne doit pas dépasser 10 Mo');
                return;
            }

            setUploadingAvatar(true);

            // Prepare FormData
            const fileType = image.uri.split('.').pop()?.toLowerCase() || 'jpg';
            const formData = new FormData();
            formData.append('file', {
                uri: image.uri,
                name: `avatar.${fileType}`,
                type: `image/${fileType}`,
            } as any);
            formData.append('type', 'users');
            formData.append('resourceId', user.id.toString());

            // Upload to Cloudflare R2
            const uploadResponse = await apiService.upload.image(formData);

            if (!uploadResponse.data.url) {
                showError('Erreur lors de l\'upload de l\'image');
                return;
            }

            // L'API enregistre elle-même la nouvelle photo de profil à l'upload.
            // Refresh user data
            await dispatch(refreshUserThunk()).unwrap();

            showSuccess('Avatar mis à jour avec succès');
        } catch (error: any) {
            console.error('Error uploading avatar:', error);
            showError(error.message || 'Erreur lors de la mise à jour de l\'avatar');
        } finally {
            setUploadingAvatar(false);
        }
    };

    const header = (
        <LinearGradient colors={[BRAND.blue, BRAND.blueLighter]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <SafeAreaView>
                <View className="px-5 pt-3 pb-6">
                    {isAuthenticated ? (
                        <View className="flex-row items-center">
                            <Pressable onPress={pickAvatar} disabled={uploadingAvatar} className="mr-4 active:opacity-70" accessibilityLabel="Changer de photo">
                                <View className="rounded-full border-2 border-white/60 overflow-hidden">
                                    <Avatar uri={user.avatar} name={`${user.firstname} ${user.lastname}`} size={72} />
                                </View>
                                {uploadingAvatar && (
                                    <View className="absolute inset-0 bg-black/50 rounded-full items-center justify-center">
                                        <ActivityIndicator color="#fff" />
                                    </View>
                                )}
                                <View className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full w-7 h-7 items-center justify-center">
                                    <IconSymbol name="camera.fill" size={14} color={BRAND.blue} />
                                </View>
                            </Pressable>
                            <View className="flex-1">
                                <Text className="text-white text-2xl font-bold" numberOfLines={1}>
                                    {user.firstname} {user.lastname}
                                </Text>
                                <Text className="text-sm mt-0.5" style={{ color: BRAND.blueMuted }} numberOfLines={1}>
                                    {user.metier?.trim() || user.email}
                                </Text>
                                {tier && (
                                    <View className="self-start rounded-full px-2.5 py-0.5 mt-2" style={{ backgroundColor: tier === 'gratuit' ? 'rgba(255,255,255,0.2)' : BRAND.gold }}>
                                        <Text className="text-xs font-bold" style={{ color: tier === 'gratuit' ? '#fff' : '#5A3D00' }}>
                                            {TIER_LABEL[tier]}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    ) : (
                        <Text className="text-white text-3xl font-bold">Compte</Text>
                    )}
                </View>
            </SafeAreaView>
        </LinearGradient>
    );

    if (!isAuthenticated) {
        return (
            <View className="flex-1 bg-gray-100">
                {header}
                <View className="flex-1 items-center justify-center px-8">
                    <View className="bg-brand-50 rounded-full p-5 mb-4">
                        <IconSymbol name="person.crop.circle.fill" size={40} color={BRAND.blue} />
                    </View>
                    <Text className="text-xl font-bold text-gray-900 text-center mb-2">Bienvenue sur Solalys</Text>
                    <Text className="text-base text-gray-500 text-center mb-6">
                        Connectez-vous pour retrouver vos groupes, vos réunions et vos chiffres.
                    </Text>
                    <Pressable
                        onPress={() => router.push('/(auth)')}
                        className="rounded-2xl px-8 py-3.5 active:opacity-90"
                        style={{ backgroundColor: BRAND.blue }}
                        accessibilityLabel="connexion or subscription button"
                    >
                        <Text className="text-white font-bold text-base">Se connecter</Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    const upcomingCount = (myParticipations ?? []).filter(
        (e) => new Date(e.endTime ?? e.hours).getTime() >= Date.now(),
    ).length;

    return (
        <View className="flex-1 bg-gray-100">
            {header}
            <ScrollView
                contentContainerStyle={{ paddingTop: 12, paddingBottom: 40 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
            >
                {/* Chiffres */}
                <View className="bg-white rounded-2xl mx-3 flex-row overflow-hidden">
                    <Stat value={String(upcomingCount)} label="à venir" onPress={() => router.push('/(tabs)/(events)')} />
                    <View className="w-px bg-gray-100" />
                    <Stat value={String(myGroups?.length || 0)} label={(myGroups?.length || 0) > 1 ? 'groupes' : 'groupe'} onPress={() => router.push('/(tabs)/(groupes)')} />
                    <View className="w-px bg-gray-100" />
                    <Stat
                        value={`${totalCA.toLocaleString('fr-FR')} €`}
                        label={`générés ${CURRENT_YEAR}`}
                        gold
                        onPress={() => router.push('/(tabs)/(compte)/dashboard' as any)}
                    />
                </View>

                <MenuGroup title="Suivi">
                    <MenuItem icon="chart.line.uptrend.xyaxis" label="Mon activité" onPress={() => router.push('/(tabs)/(compte)/dashboard' as any)} />
                    <MenuItem
                        icon="star.fill"
                        label="Mon abonnement"
                        detail={tier ? TIER_LABEL[tier] : undefined}
                        onPress={() => router.push('/(tabs)/(compte)/abonnement' as any)}
                    />
                </MenuGroup>

                <MenuGroup title="Mon compte">
                    <MenuItem icon="person.circle" label="Mes informations" onPress={() => router.push('/(tabs)/(compte)/account-settings')} />
                    <MenuItem icon="nosign" label="Personnes bloquées" onPress={() => router.push('/(tabs)/(compte)/personnes-bloquees' as any)} />
                </MenuGroup>

                <MenuGroup title="Aide et infos">
                    <MenuItem icon="questionmark.circle" label="Assistance" onPress={() => openSitePage('support')} />
                    <MenuItem icon="lock.shield" label="Confidentialité" onPress={() => openSitePage('privacy')} />
                    <MenuItem icon="doc.text" label="Mentions légales" onPress={() => openSitePage('cgu')} />
                </MenuGroup>

                <Pressable onPress={handleLogout} className="mt-6 py-2 self-center active:opacity-60" accessibilityLabel="Déconnexion">
                    <Text className="text-base font-semibold text-red-600">Se déconnecter</Text>
                </Pressable>
                <Text className="text-xs text-gray-400 text-center mt-1">{`Solalys ${APP_VERSION}`}</Text>
            </ScrollView>
        </View>
    );
};

export default CompteScreen;
