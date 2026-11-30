'use client';

import { useState } from 'react';
import { CalendarHeart, CreditCard } from '@/components/PremiumIcons';
import { getAllBookingOptionBreakdowns } from '@/lib/booking-pricing';
import { BookRoseModal } from '@/components/BookRoseModal';
import type { PublicMemberProfile } from '@/lib/types';

interface ProfileBookingCardProps {
  profile: PublicMemberProfile;
  viewerEmail?: string;
}

export function ProfileBookingCard({ profile, viewerEmail = '' }: ProfileBookingCardProps) {
  const [open, setOpen] = useState(false);
  const options = getAllBookingOptionBreakdowns(profile.priceTagNgn);

  return (
    <>
      <div className="mt-5 rounded-3xl border border-[#FF85A2]/40 bg-gradient-to-br from-[#6B0A26]/70 via-[#3B0616]/85 to-[#1D030C]/90 p-4 shadow-[0_14px_38px_rgba(0,0,0,0.45)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#FDA4BA]">
              Verified Companionship Price Tag
            </p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-white sm:text-3xl">
              ₦{profile.priceTagNgn.toLocaleString()}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            className="btn-burgundy px-5 py-3 text-xs sm:text-sm"
          >
            <CalendarHeart className="h-4 w-4 shrink-0" />
            <span>Book {profile.nickname}</span>
          </button>
        </div>

        {/* 3 Open Payment Options Preview */}
        <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {options.map((o) => (
            <button
              key={o.paymentOption}
              type="button"
              onClick={() => setOpen(true)}
              className="min-w-0 rounded-2xl border border-white/15 bg-black/30 p-2.5 text-left transition hover:border-[#FF85A2]/60 hover:bg-black/45"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[10px] font-semibold text-[#FDA4BA]">
                  {o.shortBadge}
                </span>
                <CreditCard className="h-3 w-3 shrink-0 text-white/60" />
              </div>
              <p className="mt-1 whitespace-nowrap text-sm font-bold tabular-nums text-white">
                ₦{o.totalAmountNgn.toLocaleString()}
              </p>
            </button>
          ))}
        </div>
      </div>

      <BookRoseModal
        profile={open ? profile : null}
        defaultEmail={viewerEmail}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
