// Routes d'authentification de l'API (préfixe /v1 ajouté par apiService).
export const URLS = {
    AUTH: {
        LOGIN: '/auth/signin',
        REGISTER: '/auth/signup',
        VERIFY_EMAIL: '/auth/verify-email',
        RESEND_CODE: '/auth/resend-code',
        LOGOUT: '/auth/logout',
        ME: '/auth/me',
        FORGOT_PASSWORD: '/auth/forgot-password',
        RESET_PASSWORD: '/auth/reset-password',
    },
}
