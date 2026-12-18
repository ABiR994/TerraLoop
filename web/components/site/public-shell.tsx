import { Navbar } from '@/components/site/navbar';
import { Footer } from '@/components/site/footer';
import { AiChatWidget } from '@/components/site/ai-chat-widget';

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <AiChatWidget />
    </div>
  );
}
