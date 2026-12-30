import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { TextInput } from '@/components/ui/text-input';
import { cleanCode, RESEND_DELAY_SECONDS, VERIFICATION_CODE_LENGTH } from '@/core/account/accountAccess';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { useErrorAlert } from '@/hooks/useAlert';
import { BRAND } from '@/lib/brand';
import { goAfterAuth } from '@/lib/postAuthRedirect';
import { confirmEmailThunk, resendCodeThunk } from '@/store/thunks/authThunks';

/** Saisie du code reçu par email, après une inscription ou une première connexion. */
const VerifyEmail = () => {
    const dispatch = useAppDispatch();
    const showErrorAlert = useErrorAlert();
    const { pendingVerification: pending, status, user } = useAppSelector((state) => state.auth);

    const [code, setCode] = useState('');
    const [error, setError] = useState<string | undefined>();
    const [notice, setNotice] = useState<string | undefined>();
    const [isResending, setIsResending] = useState(false);
    const [resendAt, setResendAt] = useState(() => Date.now() + RESEND_DELAY_SECONDS * 1000);
    const [now, setNow] = useState(() => Date.now());

    // Calculé depuis l'heure : reste juste après un passage par l'app Mail.
    const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));
    useEffect(() => {
        if (wait === 0) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [wait]);

    const isLoading = status === 'loading';

    const submit = async (value: string) => {
        if (!pending || isLoading) return;
        if (value.length !== VERIFICATION_CODE_LENGTH) {
            setError(`Le code contient ${VERIFICATION_CODE_LENGTH} chiffres.`);
            return;
        }
        setNotice(undefined);
        try {
            await dispatch(confirmEmailThunk({ token: pending.token, code: value })).unwrap();
            goAfterAuth('/(tabs)/(trouver)');
        } catch (err: any) {
            setError(err.message);
        }
    };

    const onChangeCode = (text: string) => {
        const value = cleanCode(text);
        setCode(value);
        setError(undefined);
        // Code complet (saisi, collé ou proposé par le clavier) : validé tout seul.
        if (value.length === VERIFICATION_CODE_LENGTH && value !== code) submit(value);
    };

    const resend = async () => {
        if (!pending || isResending || wait > 0) return;
        setIsResending(true);
        setError(undefined);
        try {
            await dispatch(resendCodeThunk(pending.token)).unwrap();
            setCode('');
            setNotice('Un nouveau code vient de partir. L’ancien ne marche plus.');
            setNow(Date.now());
            setResendAt(Date.now() + RESEND_DELAY_SECONDS * 1000);
        } catch (err: any) {
            showErrorAlert(err.message, 'Code non envoyé');
        } finally {
            setIsResending(false);
        }
    };

    // Plus rien à confirmer (écran rouvert après un redémarrage de l'app).
    if (!pending) return user ? null : <Redirect href="/(auth)/sign-in" />;

    return (
        <View className="flex-1">
            <LinearGradient colors={['#2345C2', '#3A5FE0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
                    <ScrollView
                        className="flex-1"
                        contentContainerStyle={{ flexGrow: 1, paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20 }}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Pressable
                            className="flex-row items-center gap-2 active:opacity-60 mb-8"
                            onPress={() => router.back()}
                            disabled={isLoading}
                        >
                            <View className="bg-white/20 rounded-full p-2">
                                <IconSymbol name="chevron.left" size={20} color="#fff" />
                            </View>
                            <Text className="text-white font-semibold text-base">Retour</Text>
                        </Pressable>

                        <View className="items-center mb-8">
                            <Image source={require('@/assets/images/logo-mark.png')} style={{ width: 64, height: 64, borderRadius: 16, marginBottom: 16 }} accessibilityLabel="Solalys" />
                            <Text className="text-white text-3xl font-bold mb-2 text-center">Confirmez votre email</Text>
                            <Text className="text-white/90 text-center text-base">
                                Saisissez le code à {VERIFICATION_CODE_LENGTH} chiffres envoyé à{'\n'}
                                <Text className="font-bold">{pending.email}</Text>
                            </Text>
                        </View>

                        <View className="bg-white rounded-3xl p-6 gap-5">
                            <TextInput
                                label="Code reçu par email"
                                placeholder="123456"
                                value={code}
                                onChangeText={onChangeCode}
                                error={error}
                                keyboardType="numeric"
                                autoComplete="one-time-code"
                                icon="lock"
                            />
                            {notice && <Text className="text-sm text-green-700">{notice}</Text>}
                            {__DEV__ && pending.devCode && (
                                <Text className="text-xs text-gray-500">Mode développement : {pending.devCode}</Text>
                            )}

                            <Pressable
                                className={`py-4 px-6 rounded-2xl flex-row items-center justify-center gap-2 ${isLoading ? 'opacity-70' : 'active:opacity-80'}`}
                                style={{ backgroundColor: isLoading ? '#9ca3af' : BRAND.blue }}
                                onPress={() => submit(code)}
                                disabled={isLoading}
                            >
                                {isLoading && <ActivityIndicator color="#fff" />}
                                <Text className="text-white text-center font-bold text-lg">
                                    {isLoading ? 'Vérification...' : 'Valider'}
                                </Text>
                            </Pressable>

                            <Pressable className="py-2 active:opacity-60" onPress={resend} disabled={wait > 0 || isResending}>
                                <Text className={`text-center text-base font-semibold ${wait > 0 || isResending ? 'text-gray-500' : 'text-brand-600 underline'}`}>
                                    {isResending ? 'Envoi...' : wait > 0 ? `Renvoyer le code dans ${wait} s` : 'Renvoyer le code'}
                                </Text>
                            </Pressable>

                            <Text className="text-xs text-gray-500 text-center leading-5">
                                Le code est valable 15 minutes. Pensez à regarder dans vos spams. Mauvaise adresse ? Revenez en arrière pour la corriger.
                            </Text>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </LinearGradient>
        </View>
    );
};

export default VerifyEmail;
