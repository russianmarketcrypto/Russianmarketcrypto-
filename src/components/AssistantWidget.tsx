import React, { useRef, useState } from 'react';
import { Bot, MessageSquare, Send, X } from 'lucide-react';
import { rmApi } from '../api/rmApi';

interface ChatItem {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

const SUGGESTIONS = [
  { label: 'Payment Methods', q: 'What payment methods are supported?' },
  { label: 'Add Funds', q: 'How do I add funds to my wallet?' },
  { label: 'Buy Card', q: 'How can I buy a gift card?' },
  { label: 'Free Card?', q: 'Do you provide free or demo cards?' },
  { label: 'Sell & Cashout', q: 'How do seller payouts and cashout work?' },
];

export const AssistantWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Hi! Welcome to Russian Market. How can I help you with digital gift cards, wallet topups, or seller payouts today?',
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);

  const scrollBottom = () => {
    setTimeout(() => {
      if (listRef.current) {
        listRef.current.scrollTop = listRef.current.scrollHeight;
      }
    }, 40);
  };

  const sendMessage = async (customText?: string) => {
    const query = (customText ?? input).trim();
    if (!query || typing) return;
    if (!customText) setInput('');

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: query }]);
    setTyping(true);
    scrollBottom();

    try {
      const res = await rmApi.askAssistant(query);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, sender: 'bot', text: res.answer },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'bot',
          text: 'Please try asking about Payment Methods, Add Funds, Buying Cards, or Cashouts.',
        },
      ]);
    } finally {
      setTyping(false);
      scrollBottom();
    }
  };

  return (
    <>
      {open && (
        <div className="rm-chatbot-panel fixed bottom-24 right-4 z-50 flex h-[520px] max-h-[calc(100vh-120px)] w-[370px] max-w-[calc(100vw-28px)] flex-col overflow-hidden rounded-2xl backdrop-blur-xl sm:right-6">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#FCD535]/10 to-[#F0B90B]/10 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="rm-btn-cyan flex h-10 w-10 items-center justify-center rounded-xl">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">Russian Market Assistant</div>
                <div className="text-[11px] font-medium text-[#0ECB81]">Store FAQ &amp; Support</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[#8b98ab] hover:text-white"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={listRef} className="flex-1 space-y-2.5 overflow-y-auto p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'ml-auto rounded-br-sm bg-gradient-to-br from-[#FCD535] to-[#F0B90B] font-semibold text-[#0B0E11]'
                    : 'mr-auto rounded-bl-sm border border-white/10 bg-[#1E2329] text-[#EAECEF]'
                }`}
              >
                {m.text}
              </div>
            ))}
            {typing && (
              <div className="text-[11px] text-[#848E9C]">Assistant is checking store guide...</div>
            )}
          </div>

          {/* Suggestions */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-white/5 px-3 py-2.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => void sendMessage(s.q)}
                className="shrink-0 rounded-full border border-[#FCD535]/25 bg-[#FCD535]/5 px-3 py-1 text-[11px] font-medium text-[#EAECEF] hover:border-[#FCD535]/50 hover:text-white"
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex gap-2 border-t border-white/10 bg-[#0B0E11] p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question..."
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#1E2329] px-3 py-2.5 text-xs text-white placeholder-[#848E9C] focus:border-[#FCD535]/45 focus:outline-none"
            />
            <button
              type="submit"
              className="rm-btn-cyan flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="rm-btn-cyan fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#FCD535]/40 shadow-[0_10px_30px_rgba(0,0,0,0.5)]"
        aria-label="Toggle Russian Market Assistant"
      >
        {open ? <X className="h-6 w-6" /> : <MessageSquare className="h-6 w-6" />}
      </button>
    </>
  );
};
