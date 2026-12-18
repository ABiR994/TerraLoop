'use client';

import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, Loader2, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { apiRequest } from '@/lib/api-client';
import { Button } from '@/components/ui/button';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTIONS = [
  'Which waste categories does TerraLoop accept?',
  'How do I recycle plastic bottles properly?',
  'How does the pickup & payment workflow work?',
];

export function AiChatPanel({ compact = false }: { compact?: boolean }) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Hi! I am the **TerraLoop Assistant**. Ask me about accepted waste categories, sorting tips, recycling processes, or how pickup requests work.',
    },
  ]);
  const [input, setInput] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || loading) return;

    setError(null);
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{ data: { reply: string } }>('/chat', {
        method: 'POST',
        auth: false,
        body: {
          message: content,
          history: messages.slice(-8),
        },
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to reach the AI assistant right now.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`flex flex-col bg-white ${
        compact ? 'h-[460px]' : 'h-[calc(100vh-12rem)] min-h-[520px] rounded-2xl border border-line shadow-xs'
      }`}
    >
      <div className="flex items-center gap-3 border-b border-line px-4 py-3 bg-sage/50">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-white">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <h3 className="font-heading text-sm font-semibold text-ink">
            TerraLoop AI Assistant
          </h3>
          <p className="text-xs text-ink-muted">Waste sorting &amp; recycling guidance</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'assistant' ? (
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mint text-forest">
                <Bot className="h-4 w-4" />
              </span>
            ) : null}
            <div
              className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-forest text-white rounded-br-sm'
                  : 'bg-sage text-ink rounded-bl-sm prose prose-sm max-w-none prose-p:my-1 prose-ul:my-1'
              }`}
            >
              {msg.role === 'assistant' ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              ) : (
                msg.content
              )}
            </div>
          </div>
        ))}

        {messages.length === 1 && !loading ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => sendMessage(s)}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-forest hover:bg-mint/40 transition-colors cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        ) : null}

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-ink-muted pl-9">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
            Thinking…
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        ) : null}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 border-t border-line p-3 bg-white"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about recycling, sorting, or pickups…"
          className="h-10 flex-1 rounded-lg border border-line bg-white px-3 text-sm text-ink placeholder:text-slate-400 focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/20"
          disabled={loading}
        />
        <Button type="submit" size="icon" disabled={!input.trim() || loading} aria-label="Send message">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}

export function AiChatWidget() {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="fixed bottom-5 right-5 z-40">
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="mb-3 w-[calc(100vw-2.5rem)] max-w-sm overflow-hidden rounded-2xl border border-line bg-white shadow-2xl"
          >
            <div className="flex justify-end bg-sage/50 px-2 pt-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-ink-muted hover:bg-white hover:text-ink cursor-pointer"
                aria-label="Close AI assistant"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AiChatPanel compact />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex h-13 w-13 items-center justify-center rounded-full bg-forest text-white shadow-lg hover:bg-forest-dark transition-transform hover:scale-105 cursor-pointer"
          aria-label="Open TerraLoop AI Assistant"
        >
          {open ? <X className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}
