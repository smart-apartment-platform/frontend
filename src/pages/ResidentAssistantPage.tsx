import { Bot } from 'lucide-react';
import { PageHeader } from '../components/ui';
import { AgentChatPanel } from '../components/agent/AgentChatPanel';

export function ResidentAssistantPage() {
  return (
    <div className="fade-in stack-lg">
      <PageHeader title="Trợ lý cư dân" icon={<Bot className="w-5 h-5" />}
        subtitle="Hỏi về hóa đơn, khách, yêu cầu dịch vụ hoặc nội quy tòa nhà. Thao tác ghi dữ liệu luôn cần bạn xác nhận." />
      <AgentChatPanel full />
    </div>
  );
}
