import { Bot } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { useAuth } from '../auth/useAuth';
import { AgentChatPanel } from '../components/agent/AgentChatPanel';

export function ResidentAssistantPage() {
  const { user } = useAuth();
  return (
    <div className="fade-in stack-lg">
      <PageHeader title="Trợ lý cư dân" icon={<Bot className="w-5 h-5" />}
        subtitle="Hỏi về hóa đơn, khách, yêu cầu dịch vụ hoặc nội quy tòa nhà. Thao tác ghi dữ liệu luôn cần bạn xác nhận." />
      {user?.aiAgentEnabled === false
        ? <div className="panel panel-body text-center text-muted">Tài khoản của bạn đã bị khóa trợ lý AI.</div>
        : <AgentChatPanel full />}
    </div>
  );
}
