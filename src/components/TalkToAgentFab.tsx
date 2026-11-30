'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Headset, Loader2, Send, Sparkles, X } from '@/components/PremiumIcons';
import type { AgentSupportMessage } from '@/lib/types';

interface TalkToAgentFabProps {
  initialMessages?: AgentSupportMessage[];
  memberNickname: string;
}

const TOPICS = [
  'Booking & Meet Up Assistance',
  'Revenue & Payouts',
  'Photo / Video Upload Help',
  'Safety or Urgent Escalation',
];

export function TalkToAgentFab({
  initialMessages = [],
  memberNickname,
}: TalkToAgentFabProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AgentSupportMessage[]>(initialMessages);
  const [topic, setTopic] = useState(TOPICS[0]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/member/agent-chat')
      .then((r) => r.json())
      .then((data: { ok?: boolean; messages?: AgentSupportMessage[] }) => {
        if (data.ok && Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => {});
  }, [open]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    setError(null);

    try {
      const res = await fetch('/api/member/agent-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, message: draft.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        messages?: AgentSupportMessage[];
      };
      setSending(false);

      if (!res.ok || !data.ok) {
        setError(data.error || 'Could not reach agent desk.');
        return;
      }

      setDraft('');
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
    } catch {
      setSending(false);
      setError('Network error while contacting agent.');
    }
  };

  return (
    <>
      {/* Floating Bottom "Talk to an Agent" Button */}
      <div
        className="fixed bottom-5 right-4 z-50 sm:bottom-6 sm:right-6"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group inline-flex items-center gap-2.5 rounded-full border border-[#FFA3BC]/55 bg-gradient-to-r from-[#E11D48] via-[#B8113D] to-[#650924] px-5 py-3.5 text-xs font-semibold text-white shadow-[0_14px_36px_rgba(225,29,72,0.68)] ring-4 ring-[#0D0407]/85 transition-all duration-300 hover:-translate-y-0.5 hover:scale-[1.03] hover:shadow-[0_18px_42px_rgba(244,63,110,0.85)] active:scale-95 sm:text-sm"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <Headset className="h-4 w-4 shrink-0 text-[#FFE4EC]" />
          <span>Talk to an Agent</span>
        </button>
      </div>

      {/* Live Concierge Agent Drawer / Modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Talk to a MY ROSE Agent"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[85] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[2rem] border border-[#FF85A2]/40 bg-gradient-to-b from-[#2B0713] via-[#18040B] to-[#0C0205] shadow-[0_24px_70px_rgba(0,0,0,0.92)] sm:rounded-[2rem]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/12 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#FF85A2]/35 bg-[#E11D48]/30 text-white">
                  <Headset className="h-5 w-5 text-[#FDA4BA]" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-white">MY ROSE Concierge Agent</h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      Online
                    </span>
                  </div>
                  <p className="text-[11px] text-[#FFD4E0]/75">
                    Dedicated private support desk for {memberNickname}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close agent chat"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Conversation Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-xs">
              <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5 text-[#FFE4EC]">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FDA4BA]">
                  <Sparkles className="h-3.5 w-3.5 text-[#F43F6E]" />
                  MY ROSE Member Support
                </p>
                <p className="mt-1 leading-relaxed">
                  Hello {memberNickname}! Need help with a booking, meetup verification, revenue
                  payout, or uploading a video? Message an agent directly below.
                </p>
              </div>

              {messages.map((m) => (
                <div key={m.id} className="space-y-2">
                  <div className="ml-6 rounded-2xl rounded-br-sm border border-[#FF85A2]/35 bg-[#C81444]/40 p-3 text-white">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#FDA4BA]">
                      {m.topic}
                    </p>
                    <p className="mt-1 whitespace-pre-line leading-relaxed">{m.message}</p>
                  </div>

                  {m.agentReply && (
                    <div className="mr-6 rounded-2xl rounded-bl-sm border border-emerald-400/25 bg-emerald-950/40 p-3 text-emerald-100">
                      <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Agent Desk Response
                      </p>
                      <p className="mt-1 leading-relaxed">{m.agentReply}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Topic + Message Form */}
            <form onSubmit={handleSend} className="border-t border-white/12 bg-black/35 p-4">
              <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
                {TOPICS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTopic(t)}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                      topic === t
                        ? 'border-white/50 bg-[#E11D48] text-white'
                        : 'border-white/15 bg-white/5 text-[#FFD4E0]/80 hover:border-white/35'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {error && <p className="mb-2 text-[11px] text-rose-300">{error}</p>}

              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  required
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write your message to a MY ROSE agent..."
                  className="input-rose flex-1 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="btn-burgundy h-11 shrink-0 px-4 text-xs"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Send</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
