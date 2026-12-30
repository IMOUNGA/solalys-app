import type {
  AccessResult,
  AccountAccess,
  OpenedSession,
  PendingVerification,
  SignUpInput,
} from '@/core/account/accountAccess';
import { URLS } from '@/constants/urls/apiUrls';
import { ApiService } from '@/services/apiService';

const toPending = (data: any): PendingVerification => ({
  token: data.verificationToken,
  email: data.email,
  ...(data.devCode ? { devCode: data.devCode } : {}),
});

const toResult = (data: any): AccessResult =>
  data?.verificationToken
    ? { kind: 'verification', pending: toPending(data) }
    : { kind: 'session', session: data };

/** Adaptateur du port `AccountAccess` vers l'API Solalys. */
export class ApiAccountAccess implements AccountAccess {
  async signUp(input: SignUpInput): Promise<AccessResult> {
    const { data } = await ApiService.post(URLS.AUTH.REGISTER, input);
    return toResult(data);
  }

  async signIn(email: string, password: string): Promise<AccessResult> {
    try {
      const { data } = await ApiService.post(URLS.AUTH.LOGIN, { email, password });
      return toResult(data);
    } catch (error: any) {
      // Mot de passe correct, mais adresse jamais confirmée.
      const data = error?.response?.data;
      if (data?.code === 'EMAIL_NOT_VERIFIED') return toResult(data);
      throw error;
    }
  }

  async confirmEmail(token: string, code: string): Promise<OpenedSession> {
    const { data } = await ApiService.post(URLS.AUTH.VERIFY_EMAIL, { verificationToken: token, code });
    return data as unknown as OpenedSession;
  }

  async resendCode(token: string): Promise<PendingVerification> {
    const { data } = await ApiService.post(URLS.AUTH.RESEND_CODE, { verificationToken: token });
    return toPending(data);
  }
}
