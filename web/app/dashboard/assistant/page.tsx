import { AiChatPanel } from '@/components/site/ai-chat-widget';

export default function CustomerAssistantPage() {
  return (
    <div className="max-w-4xl space-y-4">
      <div>
        <h2 className="font-heading text-2xl font-bold text-ink">
          AI Waste Management Assistant
        </h2>
        <p className="text-sm text-ink-muted">
          Get instant guidance on waste categories, proper sorting, recycling methods, and
          collection requests.
        </p>
      </div>
      <AiChatPanel />
    </div>
  );
}
