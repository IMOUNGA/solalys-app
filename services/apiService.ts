import type { Event as SolalysEvent } from '@/types/event';
import axios, {AxiosRequestConfig, AxiosResponse} from "axios";
import {store} from "@/store";
import {getAccessToken, getRefreshToken, saveTokens, clearTokens, whenTokensLoaded} from "@/lib/secureToken";
import {logoutState} from "@/store/slices/authSlice";
import {API_URL} from "@/lib/env";
import {reportReachable} from "@/lib/connectivity";
import type { AttendanceSheet, AttendanceStatus } from '@/types/event';
import type { AttendanceHistory } from '@/types/group';

export interface InviteLink {
    url: string;
    token: string;
    expiresat: string;
    createdat: string;
    uses: number;
}

export interface DiscoverGroup {
    id: number;
    name: string;
    city: string;
    country: string;
    slogan: string | null;
    image: string | null;
    memberCount: number;
    meeting: { dayOfWeek: number; startTime: string } | null;
    revenueRounded: number | null;
    distance: number | null;
    isMember: boolean;
}

export interface InviteLinkPreview {
    group: {
        id: number;
        name: string;
        city: string;
        country: string;
        slogan?: string | null;
        images?: string[];
        memberCount: number;
    };
    isMember: boolean;
}

const BASE_URL = `${API_URL}/v1`;

const apiInstance = axios.create({
    baseURL: BASE_URL,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    },
    timeout: 10000, // 10 seconds
});

// Variable pour éviter les appels multiples simultanés de refresh
let isRefreshing = false;
let failedQueue: any[] = [];

/**
 * Rejoue une lecture en visiteur quand la session vient d'être refusée : les
 * réunions et les groupes sont publics, ils ne doivent pas disparaître de
 * l'écran. Une page privée répond 401, comme avant.
 */
const retryAsVisitor = (request: any, error: any) => {
    if (request.method?.toLowerCase() !== 'get') return Promise.reject(error);
    delete request.headers.Authorization;
    return apiInstance(request);
};

const processQueue = (error: any, token: string | null = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token);
        }
    });
    failedQueue = [];
};

apiInstance.interceptors.request.use(
    async (config) => {
        await whenTokensLoaded();
        const token = getAccessToken();
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
)

apiInstance.interceptors.response.use(
    (response: AxiosResponse) => {
        reportReachable(true);
        return response;
    },
    async (error) => {
        const originalRequest = error.config;
        if (!axios.isCancel(error)) reportReachable(!!error.response);

        // Si erreur 401 et qu'on n'a pas encore essayé de refresh
        if (error.response?.status === 401 && !originalRequest._retry) {

            if (isRefreshing) {
                // Si un refresh est déjà en cours, on met la requête en attente
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then(token => {
                    originalRequest._retry = true;
                    originalRequest.headers.Authorization = `Bearer ${token}`;
                    return apiInstance(originalRequest);
                }, (refreshError) => {
                    originalRequest._retry = true;
                    return getRefreshToken()
                        ? Promise.reject(refreshError)
                        : retryAsVisitor(originalRequest, refreshError);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            const refreshToken = getRefreshToken();

            if (!refreshToken) {
                // Pas de refresh token, on déconnecte
                await clearTokens();
                store.dispatch(logoutState());
                processQueue(error, null);
                isRefreshing = false;
                return Promise.reject(error);
            }

            try {
                // Appel au endpoint refresh avec le refresh token
                const response = await axios.post(`${BASE_URL}/auth/refresh`, {}, {
                    headers: {
                        Authorization: `Bearer ${refreshToken}`
                    }
                });

                const { accessToken, refreshToken: newRefreshToken } = response.data;

                // Sauvegarder les nouveaux tokens
                await saveTokens(accessToken, newRefreshToken);

                // Mettre à jour l'en-tête de la requête originale
                originalRequest.headers.Authorization = `Bearer ${accessToken}`;

                // Traiter les requêtes en attente
                processQueue(null, accessToken);
                isRefreshing = false;
                // Réessayer la requête originale
                return apiInstance(originalRequest);
            } catch (refreshError: any) {
                // On ne déconnecte que si le serveur refuse la session. Une
                // coupure réseau ou une panne passagère la laisse intacte.
                const status = refreshError?.response?.status;
                if (status === 401 || status === 403) {
                    await clearTokens();
                    store.dispatch(logoutState());
                }
                // Après l'effacement de la session : les requêtes en attente
                // savent ainsi si elles peuvent être rejouées en visiteur.
                processQueue(refreshError, null);
                isRefreshing = false;
                return getRefreshToken()
                    ? Promise.reject(refreshError)
                    : retryAsVisitor(originalRequest, refreshError);
            }
        }

        // Autres erreurs
        if (error.response) {
            console.error("API Error:", {
                url: error.config?.url,
                status: error.response.status,
                data: error.response.data,
            })
        } else {
            console.error("API Error:", error?.message || error);
        }

        return Promise.reject(error);
    }
);

export const ApiService = {
    get: (url: string, config?: AxiosRequestConfig): Promise<AxiosRequestConfig> => {
        return apiInstance.get(url, config);
    } ,
    post: (url: string, data?: any, config?: AxiosRequestConfig):Promise<AxiosRequestConfig> => {
        return apiInstance.post(url, data, config);
    },
    put: (url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosRequestConfig> => {
        return apiInstance.put(url, data, config);
    },
    patch: (url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosRequestConfig> => {
        return apiInstance.patch(url, data, config);
    },
    delete: (url: string, config?: AxiosRequestConfig): Promise<AxiosRequestConfig> => {
        return apiInstance.delete(url, config);
    }
}

// Helper pour construire les query params
const buildQueryParams = (params: Record<string, any>) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
            query.append(key, String(value));
        }
    });
    return query.toString();
};

// API Service avec méthodes typées
export const apiService = {
    // Events
    events: {
        getAll: (page = 1, limit = 20) => {
            const params = buildQueryParams({ page, limit });
            return apiInstance.get(`/events?${params}`);
        },
        getById: (id: number) => apiInstance.get(`/events/${id}`),
        getNearby: (latitude: number, longitude: number, radius = 50, page = 1, limit = 20) => {
            const params = buildQueryParams({ latitude, longitude, radius, page, limit });
            return apiInstance.get(`/events/nearby?${params}`);
        },
        search: (query?: string, latitude?: number, longitude?: number, radius = 10, page = 1, limit = 20) => {
            const params = buildQueryParams({ query, latitude, longitude, radius, page, limit });
            return apiInstance.get(`/events/search?${params}`);
        },
        getMyEvents: () => apiInstance.get('/events/me'),
        getMyParticipations: () => apiInstance.get('/events/me/participations'),
        getMyInvitations: () => apiInstance.get<SolalysEvent[]>('/events/me/invitations'),
        create: (data: any) => apiInstance.post('/events', data),
        update: (id: number, data: any) => apiInstance.patch(`/events/${id}`, data),
        delete: (id: number) => apiInstance.delete(`/events/${id}`),
        join: (id: number) => apiInstance.post(`/events/${id}/join`),
        leave: (id: number) => apiInstance.post(`/events/${id}/leave`),
    },
    // Événements récurrents (série hebdomadaire, génération automatique)
    recurringEvents: {
        create: (groupId: number, data: any) => apiInstance.post(`/groups/${groupId}/recurring-series`, data),
        getForGroup: (groupId: number) => apiInstance.get(`/groups/${groupId}/recurring-series`),
        update: (id: number, data: { active?: boolean }) => apiInstance.patch(`/recurring-series/${id}`, data),
        remove: (id: number) => apiInstance.delete(`/recurring-series/${id}`),
    },
    // Groups
    groups: {
        // Groupes à découvrir près d'une position (ou les plus actifs sans position).
        discover: (params: { latitude?: number; longitude?: number; radius?: number; limit?: number }) => {
            const query = buildQueryParams(params as Record<string, number>);
            return apiInstance.get<DiscoverGroup[]>(`/groups/discover${query ? `?${query}` : ''}`);
        },
        getAll: (page = 1, limit = 20) => {
            const params = buildQueryParams({ page, limit });
            return apiInstance.get(`/groups?${params}`);
        },
        getById: (id: number) => apiInstance.get(`/groups/${id}`),
        getMyGroups: () => apiInstance.get('/groups/me'),
        getMembers: (id: number) => apiInstance.get(`/groups/${id}/members`),
        create: (data: any) => apiInstance.post('/groups', data),
        update: (id: number, data: any) => apiInstance.patch(`/groups/${id}`, data),
        delete: (id: number) => apiInstance.delete(`/groups/${id}`),
        leave: (id: number) => apiInstance.post(`/groups/${id}/leave`),
        setPrimary: (id: number) => apiInstance.post(`/groups/${id}/set-primary`),
        removeMember: (id: number, userId: number) => apiInstance.delete(`/groups/${id}/members/${userId}`),
    },
    // Invitations (adhésion sur invitation uniquement — pas de "join" libre)
    invitations: {
        create: (groupId: number, email: string) => apiInstance.post(`/groups/${groupId}/invitations`, { email }),
        getMine: () => apiInstance.get('/invitations/me'),
        accept: (id: number) => apiInstance.post(`/invitations/${id}/accept`),
        decline: (id: number) => apiInstance.post(`/invitations/${id}/decline`),
        getForGroup: (groupId: number) => apiInstance.get(`/groups/${groupId}/invitations`),
        cancel: (id: number) => apiInstance.post(`/invitations/${id}/cancel`),
        createMany: (groupId: number, emails: string[]) =>
            apiInstance.post<{ sent: string[]; skipped: { email: string; reason: string }[] }>(
                `/groups/${groupId}/invitations/bulk`,
                { emails },
            ),
    },
    // Présence aux réunions (QR code)
    attendance: {
        sheet: (eventId: number) => apiInstance.get<AttendanceSheet>(`/events/${eventId}/attendance`),
        qr: (eventId: number) =>
            apiInstance.get<{ url: string; refreshInMs: number; closesAt: string }>(`/events/${eventId}/attendance/qr`),
        checkIn: (eventId: number, code: string) =>
            apiInstance.post<{ status: AttendanceStatus; alreadyCheckedIn: boolean; eventName: string }>(
                `/events/${eventId}/attendance/check-in`,
                { code },
            ),
        excuse: (eventId: number, replacement?: string) =>
            apiInstance.post(`/events/${eventId}/attendance/excuse`, replacement ? { replacement } : {}),
        cancelExcuse: (eventId: number) => apiInstance.delete(`/events/${eventId}/attendance/excuse`),
        mark: (eventId: number, userId: number, status: AttendanceStatus) =>
            apiInstance.put(`/events/${eventId}/attendance/${userId}`, { status }),
        reset: (eventId: number, userId: number) => apiInstance.delete(`/events/${eventId}/attendance/${userId}`),
        groupHistory: (groupId: number) => apiInstance.get<AttendanceHistory>(`/groups/${groupId}/attendance`),
    },
    // Lien d'invitation de groupe à partager (WhatsApp, email...)
    inviteLinks: {
        getForGroup: (groupId: number) => apiInstance.get<{ link: InviteLink | null }>(`/groups/${groupId}/invite-link`),
        regenerate: (groupId: number) => apiInstance.post<{ link: InviteLink }>(`/groups/${groupId}/invite-link`),
        revoke: (groupId: number) => apiInstance.delete(`/groups/${groupId}/invite-link`),
        preview: (token: string) =>
            apiInstance.get<InviteLinkPreview>(`/invite-links/${encodeURIComponent(token)}`),
        join: (token: string) =>
            apiInstance.post<{ groupId: number; message: string }>(`/invite-links/${encodeURIComponent(token)}/join`),
    },
    // Opportunités (board d'opportunités business par groupe)
    opportunities: {
        getForGroup: (groupId: number) => apiInstance.get(`/groups/${groupId}/opportunities`),
        getMine: () => apiInstance.get('/opportunities/mine'),
        create: (groupId: number, data: { type: string; title: string; description: string }) =>
            apiInstance.post(`/groups/${groupId}/opportunities`, data),
        getOne: (id: number) => apiInstance.get(`/opportunities/${id}`),
        toggleInterest: (id: number) => apiInstance.post(`/opportunities/${id}/interest`),
        close: (id: number) => apiInstance.post(`/opportunities/${id}/close`),
        remove: (id: number) => apiInstance.delete(`/opportunities/${id}`),
    },
    // Recommandations & CA (référral BNI + dashboard personnel)
    referrals: {
        give: (groupId: number, data: { toUserId: number; description: string }) =>
            apiInstance.post(`/groups/${groupId}/referrals`, data),
        logRevenue: (groupId: number, data: { amount: number; description: string; fromUserId?: number }) =>
            apiInstance.post(`/groups/${groupId}/revenue`, data),
        getForGroup: (groupId: number) => apiInstance.get(`/groups/${groupId}/referrals`),
        getPending: () => apiInstance.get<{ groupId: number; count: number }[]>('/referrals/me/pending'),
        updateStatus: (id: number, data: { status: string; amount?: number }) =>
            apiInstance.post(`/referrals/${id}/status`, data),
        getDashboard: (year?: number) => apiInstance.get(`/revenue/dashboard${year ? `?year=${year}` : ''}`),
        getGroupSummary: (groupId: number, year?: number) =>
            apiInstance.get(`/groups/${groupId}/revenue-summary${year ? `?year=${year}` : ''}`),
    },
    // Ask hebdomadaire ("ce que je recherche cette semaine", façon GAIN exchange BNI)
    weeklyAsks: {
        getForGroup: (groupId: number, week?: string) =>
            apiInstance.get(`/groups/${groupId}/weekly-asks${week ? `?week=${week}` : ''}`),
        upsert: (groupId: number, content: string) =>
            apiInstance.post(`/groups/${groupId}/weekly-asks`, { content }),
        remove: (id: number) => apiInstance.delete(`/weekly-asks/${id}`),
    },
    // Espace invités (12 mois glissants, palier Organisateur)
    guests: {
        getUpcoming: (groupId: number) => apiInstance.get(`/groups/${groupId}/guests/upcoming`),
        getFollowUp: (groupId: number) => apiInstance.get(`/groups/${groupId}/guests/follow-up`),
        getMine: (groupId: number) => apiInstance.get(`/groups/${groupId}/guests/mine`),
        getAllMine: () => apiInstance.get('/guests/mine'),
        create: (
            groupId: number,
            data: { firstname: string; lastname: string; email?: string; phone?: string; metier?: string; notes?: string; eventId?: number; visitDate?: string }
        ) => apiInstance.post(`/groups/${groupId}/guests`, data),
        validate: (id: number) => apiInstance.post(`/guests/${id}/validate`),
        markAttended: (id: number) => apiInstance.post(`/guests/${id}/mark-attended`),
        update: (id: number, data: { status?: string; notes?: string; feedback?: string }) => apiInstance.patch(`/guests/${id}`, data),
        remove: (id: number) => apiInstance.delete(`/guests/${id}`),
        exportCsv: (groupId: number) => apiInstance.get(`/groups/${groupId}/guests/export`, { responseType: 'text' }),
    },
    // Centre de notifications (rappels + validations d'invités)
    notifications: {
        getMine: () => apiInstance.get('/notifications/me'),
        getUnreadCount: () => apiInstance.get('/notifications/me/unread-count'),
        markRead: (id: number) => apiInstance.post(`/notifications/${id}/read`),
        markAllRead: () => apiInstance.post('/notifications/me/read-all'),
        remove: (id: number) => apiInstance.delete(`/notifications/${id}`),
        removeMany: (ids: number[]) => apiInstance.post('/notifications/me/delete-many', { ids }),
    },
    // Rôles de gouvernance de groupe
    groupRoles: {
        getForGroup: (groupId: number) => apiInstance.get(`/groups/${groupId}/roles`),
        create: (groupId: number, data: { userId: number; title: string }) =>
            apiInstance.post(`/groups/${groupId}/roles`, data),
        remove: (groupId: number, roleId: number) => apiInstance.delete(`/groups/${groupId}/roles/${roleId}`),
        update: (groupId: number, roleId: number, data: { manageAttendance: boolean | null }) =>
            apiInstance.patch(`/groups/${groupId}/roles/${roleId}`, data),
        transferPresident: (groupId: number, toUserId: number) =>
            apiInstance.post(`/groups/${groupId}/roles/transfer-president`, { toUserId }),
    },
    // Users
    users: {
        getMe: () => apiInstance.get('/users/me'),
        updateMe: (data: any) => apiInstance.patch('/users/me', data),
        getMyGroups: () => apiInstance.get('/users/me/groups'),
        getMyNetwork: () => apiInstance.get('/users/me/network'),
        getDeletionImpact: () => apiInstance.get('/users/me/deletion-impact'),
        getSubscription: () => apiInstance.get('/users/me/subscription'),
        deleteAccount: (password: string) => apiInstance.delete('/users/me', { data: { password } }),
        registerPushToken: (token: string) => apiInstance.post('/users/me/push-token', { token }),
    },
    // Auth
    auth: {
        signin: (email: string, password: string) => apiInstance.post('/auth/signin', { email, password }),
        signup: (data: any) => apiInstance.post('/auth/signup', data),
        logout: () => apiInstance.post('/auth/logout'),
        me: () => apiInstance.get('/auth/me'),
        forgotPassword: (email: string) => apiInstance.post('/auth/forgot-password', { email }),
        resetPassword: (token: string, newPassword: string) => apiInstance.post('/auth/reset-password', { token, newPassword }),
    },
    // Upload
    upload: {
        // Délai plus long que les autres appels : une photo peut peser plusieurs Mo.
        image: (formData: FormData) => apiInstance.post('/upload/image', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
            timeout: 60000,
        }),
    },
};




