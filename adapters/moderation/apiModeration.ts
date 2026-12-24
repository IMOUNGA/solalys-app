import type { BlockedPerson, Moderation, ModerationTarget, ReportReason } from '@/core/moderation/moderation';
import { ApiService } from '@/services/apiService';

/** Adaptateur du port `Moderation` vers l'API Solalys. */
export class ApiModeration implements Moderation {
  async report(target: ModerationTarget, reason: ReportReason, details?: string) {
    await ApiService.post('/reports', {
      targetType: target.type,
      targetId: target.id,
      reason,
      ...(details?.trim() ? { details: details.trim() } : {}),
    });
  }

  async block(target: ModerationTarget) {
    await ApiService.post('/blocks', { targetType: target.type, targetId: target.id });
  }

  async unblock(blockId: number) {
    await ApiService.delete(`/blocks/${blockId}`);
  }

  async blockedPeople(): Promise<BlockedPerson[]> {
    const response = await ApiService.get('/blocks');
    return response.data ?? [];
  }
}
