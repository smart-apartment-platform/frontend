import { ApiError, apiFetch } from './client';

/** Lời nhắn hiển thị khi lỗi từ trợ lý; detail rỗng (504/502 không phải problem+json) thì dùng câu mặc định. */
export const loiAgent = (e: unknown) =>
  e instanceof ApiError ? (e.detail || 'Trợ lý tạm thời không phản hồi, bạn thử lại sau.') : 'Không kết nối được trợ lý.';

export interface ActionCard { actionId: string; tieuDe: string; dongMoTa: string[]; hetHanLuc: string }
export interface Citation { headingPath: string; score: number }
export interface ChatUsage { messagesToday: number; messageLimit: number; tokensToday: number; tokenLimit: number }
export interface ChatReply {
  conversationId: string; reply: string; cards: ActionCard[]; citations: Citation[]; toolsUsed: string[]; refused: boolean;
  usage?: ChatUsage | null;
}
export interface ConversationSummary {
  id: string; userId?: string; username?: string; roles?: string[];
  title: string; createdAt?: string; updatedAt: string; messageCount: number; refusedCount: number;
}
export interface ConversationMessage {
  id: string; conversationId?: string; at: string; role: 'USER' | 'ASSISTANT'; content: string;
  toolCalls?: unknown; cards?: ActionCard[] | null; refused?: boolean | string | null;
}
export interface ActionResult { ok: boolean; message: string; data?: unknown }

export const agentApi = {
  chat: (conversationId: string | null, message: string) =>
    apiFetch<ChatReply>('/agent/chat', { method: 'POST', body: { conversationId, message } }),
  confirm: (id: string) => apiFetch<ActionResult>(`/agent/actions/${id}/confirm`, { method: 'POST' }),
  cancel: (id: string) => apiFetch<void>(`/agent/actions/${id}/cancel`, { method: 'POST' }),
  conversations: () => apiFetch<ConversationSummary[]>('/agent/conversations'),
  conversation: (id: string) =>
    apiFetch<{ conversation: ConversationSummary; messages: ConversationMessage[] }>(`/agent/conversations/${id}`),
};
