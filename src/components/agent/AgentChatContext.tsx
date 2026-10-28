import { createContext, useContext, useRef, useState, type Dispatch, type MutableRefObject, type ReactNode, type SetStateAction } from 'react';
import type { ActionCard, ChatUsage, Citation } from '../../api/agent';

export type Msg = {
  key: string;
  from: 'user' | 'bot' | 'system';
  text: string;
  cards?: ActionCard[];
  citations?: Citation[];
  tools?: string[];
  docLai?: boolean;
};

type Ctx = {
  messages: Msg[];
  setMessages: Dispatch<SetStateAction<Msg[]>>;
  conversationId: string | null;
  setConversationId: Dispatch<SetStateAction<string | null>>;
  sending: boolean;
  setSending: Dispatch<SetStateAction<boolean>>;
  /** Mỗi lần đổi cuộc trò chuyện tăng một nấc; phản hồi mang token cũ bị bỏ. */
  token: MutableRefObject<number>;
  /** Mức dùng trong ngày từ phản hồi gần nhất; null khi chưa có. */
  usage: ChatUsage | null;
  setUsage: Dispatch<SetStateAction<ChatUsage | null>>;
};

const AgentChatCtx = createContext<Ctx | null>(null);

/** Giữ hội thoại ở Layout để khung nổi và trang trợ lý cư dân dùng chung, không mất khi chuyển trang. */
export function AgentChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [usage, setUsage] = useState<ChatUsage | null>(null);
  const token = useRef(0);
  return (
    <AgentChatCtx.Provider value={{ messages, setMessages, conversationId, setConversationId, sending, setSending, token, usage, setUsage }}>
      {children}
    </AgentChatCtx.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAgentChat(): Ctx {
  const c = useContext(AgentChatCtx);
  if (!c) throw new Error('useAgentChat cần AgentChatProvider');
  return c;
}
