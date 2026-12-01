'use client';

import { useState } from 'react';
import { CheckCircle2, Headset, MapPin, Send } from '@/components/PremiumIcons';
import {
  AGENT_WHATSAPP_DISPLAY,
  buildAgentWhatsAppUrl,
} from '@/components/TalkToAgentFab';

export default function ContactAndSupportPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Customer Membership & Paystack Support');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentMsg, setSentMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentMsg(null);
    setSending(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, topic, message }),
      });
      const data = await res.json();
      setSending(false);
      if (!res.ok) {
        setError(data.error || 'Unable to send message.');
        return;
      }
      setSentMsg(data.message);
      setMessage('');
    } catch {
      setSending(false);
      setError('Network error.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-3.5 pb-24 pt-8 sm:px-6 sm:pb-12 sm:pt-12">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <span className="text-xs font-semibold uppercase tracking-widest text-burgundy-700">
            Concierge &amp; Member Desk
          </span>
          <h1 className="mt-2 text-2xl sm:text-4xl font-bold text-charcoal">
            Contact &amp; Support
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-charcoal-secondary">
            Need help with a Paystack daily pass transaction, Rose booking, or account
            verification? Our Akwa Ibom desk responds promptly.
          </p>

          <div className="mt-6 space-y-4">
            <a
              href={buildAgentWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="card-rose flex items-center justify-between gap-3 p-4 text-xs transition hover:border-[#F43F6E]"
            >
              <div>
                <div className="flex items-center gap-2 font-semibold text-charcoal">
                  <Headset className="h-4 w-4 text-[#F43F6E]" />
                  Direct WhatsApp Agent Desk
                </div>
                <p className="mt-1 font-medium text-[#FDA4BA]">{AGENT_WHATSAPP_DISPLAY}</p>
              </div>
              <span className="shrink-0 rounded-full bg-[#E11D48] px-3 py-1.5 text-[11px] font-semibold text-white">
                Open DM
              </span>
            </a>

            <div className="card-rose p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-charcoal">
                <MapPin className="h-4 w-4 text-burgundy-700" />
                Primary Operations Hub
              </div>
              <p className="mt-1 text-charcoal-secondary">
                Uyo, Akwa Ibom State, Nigeria (Serving Eket, Ikot Ekpene, Oron &amp; Nationwide)
              </p>
            </div>
          </div>
        </div>

        <div className="md:col-span-7">
          <form onSubmit={handleSubmit} className="card-rose p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-charcoal">Send Us a Message</h2>

            {sentMsg && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-950/55 p-4 text-xs text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>{sentMsg}</span>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-950/60 p-3.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="input-rose"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-rose"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Inquiry Topic
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="input-rose"
                >
                  <option value="Customer Membership & Paystack Support">
                    Customer Membership &amp; Paystack Support
                  </option>
                  <option value="Rose Booking Assistance">
                    Rose Booking Assistance
                  </option>
                  <option value="Account Verification Support">
                    Account Verification Support
                  </option>
                  <option value="Privacy & Data Request">Privacy &amp; Data Request</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can our team assist you?"
                  className="input-rose"
                />
              </div>

              <button type="submit" disabled={sending} className="btn-burgundy w-full py-3.5">
                <Send className="h-4 w-4" />
                {sending ? 'Sending...' : 'Deliver Message'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
