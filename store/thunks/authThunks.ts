// store/thunks/authThunks.ts
import { createAsyncThunk } from '@reduxjs/toolkit'
import { ApiService } from '@/services/apiService'
import { saveTokens, loadTokens, clearTokens } from '@/lib/secureToken'
import { URLS } from "@/constants/urls/apiUrls";
import { accountAccess } from '@/composition/dependencies';
import type { AccessResult, PendingVerification } from '@/core/account/accountAccess';
import type { User } from '@/lib/interfaces/user';
import { logoutPurchasesUser } from '@/services/purchasesService';
import type { RootState } from '@/store';

/** Message d'erreur de l'API (une phrase en français), ou message par défaut. */
export function apiErrorMessage(error: any, fallback: string): string {
    if (!error?.response) return "Impossible de joindre le serveur. Vérifiez votre connexion internet.";
    const message = error.response.data?.message;
    if (typeof message === 'string' && message) return message;
    if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
    return fallback;
}

/** Session ouverte (jetons gardés sur l'appareil), ou code à saisir d'abord. */
type AuthResult = { user: User | null; pending: PendingVerification | null }

async function keep(result: AccessResult): Promise<AuthResult> {
    if (result.kind === 'verification') return { user: null, pending: result.pending }
    await saveTokens(result.session.accessToken, result.session.refreshToken)
    return { user: result.session.user, pending: null }
}

/**
 * Register: crée le compte. La session ne s'ouvre qu'après la saisie du code
 * envoyé par email (confirmEmailThunk).
 */
export const registerThunk = createAsyncThunk(
    'auth/register',
    async (credentials: { firstname: string; lastname: string; email: string; password: string }) => {
        try {
            return await keep(await accountAccess.signUp({
                firstname: credentials.firstname.trim(),
                lastname: credentials.lastname.trim(),
                email: credentials.email.trim().toLowerCase(),
                password: credentials.password,
            }))
        } catch (error: any) {
            throw new Error(apiErrorMessage(error, "La création du compte a échoué, réessayez."))
        }
    }
)

/**
 * Login: ouvre la session, ou demande le code si l'adresse n'a jamais été
 * confirmée.
 */
export const setCredentialsThunk = createAsyncThunk(
    'auth/login',
    async (credentials: { email: string; password: string }) => {
        try {
            return await keep(await accountAccess.signIn(credentials.email.trim().toLowerCase(), credentials.password))
        } catch (error: any) {
            throw new Error(apiErrorMessage(error, 'La connexion a échoué, réessayez.'))
        }
    }
)

/** Code reçu par email : ouvre la session. */
export const confirmEmailThunk = createAsyncThunk(
    'auth/confirmEmail',
    async ({ token, code }: { token: string; code: string }) => {
        try {
            return await keep({ kind: 'session', session: await accountAccess.confirmEmail(token, code) })
        } catch (error: any) {
            throw new Error(apiErrorMessage(error, 'La vérification a échoué, réessayez.'))
        }
    }
)

export const resendCodeThunk = createAsyncThunk('auth/resendCode', async (token: string) => {
    try {
        return await accountAccess.resendCode(token)
    } catch (error: any) {
        throw new Error(apiErrorMessage(error, "L'envoi du code a échoué, réessayez."))
    }
})

/**
 * Bootstrap de session au démarrage : charge les tokens et vérifie l'utilisateur.
 * L'interceptor axios gère automatiquement le refresh si le token est expiré.
 * Hors réseau, l'utilisateur reste connecté avec ses dernières données connues.
 */
export const loadSessionThunk = createAsyncThunk('auth/loadSession', async (_, { getState }) => {
    const tokens = await loadTokens()
    if (!tokens.access && !tokens.refresh) {
        return { hasToken: false, user: null }
    }

    try {
        const { data } = await ApiService.get(URLS.AUTH.ME)
        return { hasToken: true, user: data }
    } catch (error: any) {
        const persistedUser = (getState() as RootState).auth.user
        const status = error?.response?.status
        if ((!status || status === 429 || status >= 500) && persistedUser) {
            // Pas de réseau ou serveur en panne : on garde la session locale, elle sera revérifiée plus tard.
            return { hasToken: true, user: persistedUser }
        }
        return { hasToken: false, user: null }
    }
})

/**
 * Refresh les données utilisateur depuis le backend (pour page profil)
 */
export const refreshUserThunk = createAsyncThunk('auth/refreshUser', async () => {
    const tokens = await loadTokens()
    if (!tokens.access && !tokens.refresh) {
        throw new Error('No token')
    }
    try {
        const { data } = await ApiService.get(URLS.AUTH.ME)
        return { user: data }
    } catch (error: any) {
        throw new Error(apiErrorMessage(error, 'Impossible de mettre à jour le profil'))
    }
})

/**
 * Logout : ferme la session de cet appareil côté serveur (ce qui coupe aussi
 * ses notifications), déconnecte RevenueCat, puis efface les tokens locaux.
 * (Le slice est réinitialisé par l'action logoutState côté UI.)
 */
export const logoutThunk = createAsyncThunk('auth/logout', async () => {
    try {
        await ApiService.post(URLS.AUTH.LOGOUT)
    } catch {
        // Hors réseau ou session déjà expirée : la déconnexion locale suffit.
    }
    await logoutPurchasesUser()
    await clearTokens()
    return true
})
