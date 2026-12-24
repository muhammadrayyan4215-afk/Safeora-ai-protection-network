import React, { useEffect, useRef, useState } from 'react';
import { Bot, Info, Send, User } from 'lucide-react';
import { api } from '../lib/api';
import type { ChatMessage, UserProfile } from '../shared/types';

interface AiAssistantPageProps {
  user: UserProfile;
  liveAiConfigured: boolean;
}

const SUGGESTED_PROMPTS = [
  'How do I trigger Emergency SOS and what happens next?',
  'What fire safety steps should I take if I smell smoke?',
  'Explain SAFEORA incident statuses from Detect to Protect.',
  'How does SAFEORA protect CCTV camera privacy?',
  'Compare SAFEORA FREE and SAFEORA PROTECT plans.',
];

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({ user, liveAiConfigured }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'WELCOME-1',
      role: 'assistant',
      mode: liveAiConfigured ? 'LIVE_GEMINI' : 'DEMO_ASSISTANT',
      timestamp: new Date().toISOString(),
      content: liveAiConfigured
        ? `Hello ${user.fullName}. I am the SAFEORA AI Safety Assistant. Ask me about general emergency precautions, reporting incidents, Safe Circle, Authorized CCTV privacy, or SAFEORA FREE and SAFEORA PROTECT plans. Remember: I do not give medical diagnoses or automatically dispatch emergency services.`
        : `[DEMO ASSISTANT — NO LIVE AI API CONNECTED]\n\nHello ${user.fullName}. I am the SAFEORA Demo Safety Assistant providing verified offline safety guidance. Ask me about Emergency SOS, fire or road precautions, incident statuses, Safe Circle, CCTV privacy, or SAFEORA FREE and SAFEORA PROTECT membership plans.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);

    const userMsg: ChatMessage = {
      id: `U-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await api.chatAssistant(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `A-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          mode: res.mode,
          timestamp: res.timestamp,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Safety Assistant.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono-data text-[#00D9FF]">
            {liveAiConfigured ? 'AI SAFETY ASSISTANT · LIVE MODEL' : 'AI SAFETY ASSISTANT · DEMO ASSISTANT MODE'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F8FF] mt-1">
            SAFEORA Safety Assistant
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Get clear emergency precautions, understand incident statuses, and learn how to use every SAFEORA tool.
          </p>
        </div>
      </div>

      <div className="safeora-panel rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-[#CBD5E1]">
        <Info className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
        <p>
          <strong className="text-[#F5F8FF]">Safety Boundary:</strong> This assistant provides general safety guidance only. It does not provide medical diagnoses and cannot contact police or ambulances directly. Call local emergency services (15 / 1122 / 115 / 16 / 911 / 112) in any real emergency.
        </p>
      </div>

      {/* Chat Container */}
      <div className="safeora-panel-glow rounded-2xl flex flex-col h-[560px]">
        {/* Suggested Prompts Strip */}
        <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center gap-2">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void sendMessage(prompt)}
              className="px-3 py-1.5 rounded-lg text-xs bg-[#070B14] border border-white/[0.08] text-[#CBD5E1] hover:border-[#00D9FF]/45 hover:text-[#00D9FF] transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <div className="w-8 h-8 rounded-lg bg-[#00D9FF]/15 border border-[#00D9FF]/35 flex items-center justify-center text-[#00D9FF] shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    isUser
                      ? 'bg-[#3478FF]/20 border border-[#3478FF]/45 text-[#F5F8FF]'
                      : 'bg-[#070B14] border border-white/[0.08] text-[#E2E8F0]'
                  }`}
                >
                  {msg.content}
                  <div className="mt-2 text-[10px] font-mono-data text-[#64748B]">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                    {msg.mode ? ` · ${msg.mode === 'LIVE_GEMINI' ? 'Live AI' : 'Demo Assistant'}` : ''}
                  </div>
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-lg bg-[#111C2D] border border-white/[0.12] flex items-center justify-center text-[#CBD5E1] shrink-0">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}
          {sending && (
            <div className="text-xs text-[#00D9FF] font-mono-data pl-11">Preparing safety guidance…</div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-4 mb-2 rounded-xl bg-[#FF3155]/15 border border-[#FF3155]/35 px-3.5 py-2 text-xs text-[#FF90A3]">
            {error}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-white/[0.08] flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about safety steps, SOS, CCTV privacy, or incident statuses…"
            className="flex-1 rounded-xl bg-[#070B14] border border-white/[0.12] px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#00D9FF]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-[#00D9FF] to-[#3478FF] text-[#070B14] hover:brightness-110 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
