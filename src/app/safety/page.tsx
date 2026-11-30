'use client';

import { useState } from 'react';
import { CheckCircle2, Flag, Lock, ShieldCheck, UserCheck } from 'lucide-react';

export default function SafetyCentrePage() {
  const [category, setCategory] = useState('Profile or photograph concern');
  const [contactEmail, setContactEmail] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          contactEmail,
          description,
        }),
      });
      const data = await res.json();
      setSubmitting(false);
      if (!res.ok) {
        setError(data.error || 'Could not submit report.');
        return;
      }
      setSentMessage(data.message);
      setDescription('');
    } catch {
      setSubmitting(false);
      setError('Network error.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-50 px-3.5 py-1 text-xs font-semibold text-burgundy-700">
          <ShieldCheck className="h-4 w-4" />
          Trust, Dignity &amp; Moderation
        </span>
        <h1 className="mt-3 font-serif text-4xl font-bold text-charcoal sm:text-5xl">
          Report &amp; Safety Centre
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-charcoal-secondary sm:text-base">
          MY ROSE enforces strict 18+ age verification, pre-approved member screening, and zero
          tolerance for harassment, impersonation, or non-consensual behaviour.
        </p>
      </div>

      {/* Safety Pillars */}
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <div className="card-rose p-6">
          <UserCheck className="h-6 w-6 text-burgundy-700" />
          <h2 className="mt-3 font-serif text-xl font-bold text-charcoal">
            First-Meeting Safety in Akwa Ibom
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-charcoal-secondary">
            Always arrange initial meetings in reputable, well-lit public venues in Uyo, Eket, Ikot
            Ekpene, or Oron, inform a trusted friend of your plans, and arrange independent
            transport.
          </p>
        </div>

        <div className="card-rose p-6">
          <Lock className="h-6 w-6 text-burgundy-700" />
          <h2 className="mt-3 font-serif text-xl font-bold text-charcoal">
            Protect Private Details
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-charcoal-secondary">
            Never share banking credentials, home addresses, or sensitive personal documents with
            new acquaintances. MY ROSE staff will never ask for your password.
          </p>
        </div>

        <div className="card-rose p-6">
          <Flag className="h-6 w-6 text-burgundy-700" />
          <h2 className="mt-3 font-serif text-xl font-bold text-charcoal">
            Prompt Moderation Action
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-charcoal-secondary">
            Every submitted safety report is logged directly into the Administrator Moderation Queue
            for immediate review, photo removal, or profile suspension.
          </p>
        </div>
      </div>

      {/* Confidential Report Form */}
      <form onSubmit={handleSubmit} className="card-rose mx-auto mt-10 max-w-2xl p-6 sm:p-8">
        <h2 className="font-serif text-2xl font-bold text-charcoal">
          File a Confidential Safety or Moderation Report
        </h2>

        {sentMessage && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-950/55 p-4 text-xs text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            <span>{sentMessage}</span>
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-950/60 p-3.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Report Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-rose"
              >
                <option value="Profile or photograph concern">Profile or photograph concern</option>
                <option value="Harassment or disrespectful conduct">
                  Harassment or disrespectful conduct
                </option>
                <option value="Suspected underage or impersonation">
                  Suspected underage or impersonation
                </option>
                <option value="Privacy violation">Privacy violation</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
                Your Email (Optional for follow-up)
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="you@example.com"
                className="input-rose"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-charcoal-secondary">
              Incident or Profile Details *
            </label>
            <textarea
              rows={4}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include member nickname, date, and clear description..."
              className="input-rose"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-burgundy w-full py-3.5">
            <Flag className="h-4 w-4" />
            {submitting ? 'Submitting to Trust & Safety...' : 'Submit Confidential Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
