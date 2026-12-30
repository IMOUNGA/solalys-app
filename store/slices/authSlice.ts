// store/slices/authSlice.ts
import { createSlice } from '@reduxjs/toolkit'
import type { PendingVerification } from "@/core/account/accountAccess";
import {User} from "@/lib/interfaces";
import {authHandleSessionCases} from "@/store/reducers/handleAuthCases/AuthHandleSessionCases";
import {authHandleLoginCases} from "@/store/reducers/handleAuthCases/AuthHandleLoginCases";

export interface AuthState {
    user: User | null
    status: 'idle' | 'loading' | 'authenticated' | 'failed'
    error: string | null
    /** Inscription ou connexion en attente du code reçu par email. */
    pendingVerification: PendingVerification | null
}

const initialState: AuthState = {
    user: null,
    status: 'loading', // Commence en 'loading' car loadSessionThunk est appelé au démarrage
    error: null,
    pendingVerification: null,
}

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        logoutState: (state) => {
            state.user = null
            state.status = 'idle'
            state.error = null
            state.pendingVerification = null
        },
    },
    extraReducers: (builder) => {
        // Les cas de session d'abord : ceux de connexion finissent par des
        // `addMatcher`, qui doivent venir après tous les `addCase`.
        authHandleSessionCases(builder)
        authHandleLoginCases(builder)
    },
})

export const { logoutState } = authSlice.actions
export default authSlice.reducer
