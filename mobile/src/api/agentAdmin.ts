import { apiFetch, apiUploadFile, ApiError } from './client';
import type { Rating } from './agent';
import type { TepChon } from './files';

export interface KnowledgeVersion {
  id: string;
  file_name: string;
  uploaded_by: string;
  uploaded_at: string;
  chunk_count: number;
}
export interface KnowledgeHistoryItem extends KnowledgeVersion { active: boolean }
export interface KnowledgeOverview { current: KnowledgeVersion[]; history: KnowledgeHistoryItem[] }
export interface KnowledgeUploadResult { versionId: string; fileName: string; chunkCount: number }
export interface KnowledgeHit { headingPath: string; content: string; score: number }

export interface AgentConversation {
  id: string;
  userId: string;
  username: string;
  roles: string[];
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  refusedCount: number;
}
export interface AgentConversationPage { items: AgentConversation[]; total: number; page: number; size: number }

export interface AgentToolCall {
  name: string;
  args?: unknown;
  resultSummary?: string;
  ms: number;
  status: 'OK' | 'LOI' | 'TU_CHOI';
}
export interface AgentCard { actionId: string; tieuDe: string; dongMoTa: string[]; hetHanLuc: string }
export interface AgentMessage {
  id: string;
  conversationId: string;
  at: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  toolCalls: AgentToolCall[] | null;
  cards: AgentCard[] | null;
  refused: string | null;
  model: string | null;
  tokensIn: number | null;
  tokensOut: number | null;
  latencyMs: number | null;
  feedback?: Rating | null;
  feedbackComment?: string | null;
}
export interface AgentConversationDetail { conversation: AgentConversation; messages: AgentMessage[] }

export interface ConversationParams {
  userId?: string;
  role?: string;
  refused?: boolean;
  feedback?: Rating;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

export interface AiUsage {
  userId: string;
  date: string;
  messagesToday: number;
  tokensToday: number;
  messageLimit: number;
  tokenLimit: number;
  limitSource: 'ROLE' | 'ACCOUNT';
  per5MinLimit: number;
}

export interface AgentStats {
  from: string; to: string; turns: number; users: number; conversations: number;
  tokensIn: number; tokensOut: number; avgLatencyMs: number;
  refused: { total: number; NGOAI_LE: number; VUOT_QUYEN: number; SPAM: number };
  feedback: { up: number; down: number };
  byRole: { role: string; turns: number; users: number }[];
  byDay: { date: string; turns: number; tokens: number; refused: number }[];
  tools: { name: string; calls: number; errors: number; avgMs: number }[];
  recentDown: { conversationId: string; messageId: string; username: string; at: string; question: string; answer: string; comment: string | null }[];
}

export type QuotaGroup = 'RESIDENT' | 'STAFF';
export interface QuotaValues { per5Min: number; dailyMessages: number; dailyTokens: number }
export interface QuotaDefault extends QuotaValues { source: 'CONFIG' | 'DB'; updatedBy: string | null; updatedAt: string | null }
export type QuotaDefaults = Record<QuotaGroup, QuotaDefault>;

export const agentAdminApi = {
  stats: (from: string, to: string) => apiFetch<AgentStats>(`/agent/admin/stats?from=${from}&to=${to}`),
  quotaDefaults: () => apiFetch<QuotaDefaults>('/agent/admin/quota-defaults'),
  saveQuotaDefaults: (body: Partial<Record<QuotaGroup, QuotaValues>>) =>
    apiFetch<QuotaDefaults>('/agent/admin/quota-defaults', { method: 'PUT', body }),

  knowledge: () => apiFetch<KnowledgeOverview>('/agent/admin/knowledge'),

  /** Native multipart supports document/content URIs on Expo 58 and has a cancellable deadline. */
  upload: async (file: TepChon): Promise<KnowledgeUploadResult> => {
    const response = await apiUploadFile('/agent/admin/knowledge', file.uri, { fieldName: 'file', mimeType: file.type });
    let data: Partial<KnowledgeUploadResult> & { detail?: string } = {};
    try { data = JSON.parse(response.body); } catch { /* Reject malformed responses below. */ }
    if (response.status < 200 || response.status >= 300) throw new ApiError(response.status, data.detail || 'Không tải được tài liệu lên máy chủ.');
    if (!data.versionId || !data.fileName || typeof data.chunkCount !== 'number') throw new ApiError(502, 'Máy chủ trả về kết quả tải tài liệu không hợp lệ.');
    return data as KnowledgeUploadResult;
  },

  search: (q: string) =>
    apiFetch<KnowledgeHit[]>('/agent/admin/knowledge/search', { method: 'POST', body: { q } }),

  conversations: (params: ConversationParams) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== false) qs.set(k, String(v));
    }
    return apiFetch<AgentConversationPage>(`/agent/admin/conversations?${qs}`);
  },

  usage: (userId: string) => apiFetch<AiUsage>(`/agent/admin/usage?userId=${encodeURIComponent(userId)}`),

  conversation: (id: string) => apiFetch<AgentConversationDetail>(`/agent/admin/conversations/${id}`),
};
