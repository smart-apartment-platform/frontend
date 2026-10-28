import { apiFetch } from './client';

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
}
export interface AgentConversationDetail { conversation: AgentConversation; messages: AgentMessage[] }

export interface ConversationParams {
  userId?: string;
  role?: string;
  refused?: boolean;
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

export const agentAdminApi = {
  knowledge: () => apiFetch<KnowledgeOverview>('/agent/admin/knowledge'),

  /** Multipart, field `file`; apiFetch tự bỏ Content-Type để trình duyệt gắn boundary. */
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiFetch<KnowledgeUploadResult>('/agent/admin/knowledge', { method: 'POST', body: form });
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
