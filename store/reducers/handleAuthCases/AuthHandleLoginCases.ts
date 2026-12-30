import { ActionReducerMapBuilder, isAnyOf } from '@reduxjs/toolkit'
import { AuthState } from '@/store/slices/authSlice'
import { setCredentialsThunk, registerThunk, confirmEmailThunk, resendCodeThunk } from '@/store/thunks/authThunks'

export const authHandleLoginCases = (builder: ActionReducerMapBuilder<AuthState>) => {
    builder
        .addCase(resendCodeThunk.fulfilled, (state, action) => {
            state.pendingVerification = action.payload
        })
        // Inscription, connexion et confirmation du code finissent de la même
        // façon : une session ouverte, ou un code à saisir.
        .addMatcher(
            isAnyOf(setCredentialsThunk.pending, registerThunk.pending, confirmEmailThunk.pending),
            (state) => {
                state.status = 'loading'
                state.error = null
            }
        )
        .addMatcher(
            isAnyOf(setCredentialsThunk.fulfilled, registerThunk.fulfilled, confirmEmailThunk.fulfilled),
            (state, action) => {
                state.pendingVerification = action.payload.pending
                state.user = action.payload.user
                state.status = action.payload.user ? 'authenticated' : 'idle'
            }
        )
        .addMatcher(
            isAnyOf(setCredentialsThunk.rejected, registerThunk.rejected, confirmEmailThunk.rejected),
            (state, action) => {
                state.status = 'failed'
                state.error = action.error.message ?? "Erreur d'authentification"
            }
        )
}
