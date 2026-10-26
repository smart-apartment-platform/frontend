import { apiFetch } from './client';

export interface ActionCard { actionId: string; tieuDe: string; dongMoTa: string[]; hetHanLuc: string }
export interface Citation { headingPath: string; score: number }
export interface ChatReply {
  conversationId: string; reply: string; cards: ActionCard[]; citations: Citation[]; toolsUsed: string[]; refused: boolean;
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
