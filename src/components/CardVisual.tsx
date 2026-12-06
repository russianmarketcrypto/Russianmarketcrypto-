import React from 'react';
import type { CardCategory } from '../types/rm';

interface CardVisualProps {
  brand: string;
  category: CardCategory;
  faceValueInr: number;
  region: string;
  sellerType: 'Official Vault' | 'Verified Seller';
}

const ACCENTS: Record<CardCategory, { glow: string; chip: string }> = {
  Gaming: {
    glow: 'from-[#262012] via-[#181A20] to-[#0B0E11]',
    chip: 'text-[#FCD535]',
  },
  Retail: {
    glow: 'from-[#221D11] via-[#181A20] to-[#0B0E11]',
    chip: 'text-[#F0B90B]',
  },
  Streaming: {
    glow: 'from-[#16221D] via-[#181A20] to-[#0B0E11]',
    chip: 'text-[#0ECB81]',
  },
  Prepaid: {
    glow: 'from-[#1E2329] via-[#181A20] to-[#0B0E11]',
    chip: 'text-[#FCD535]',
  },
  Cloud: {
    glow: 'from-[#1D2026] via-[#181A20] to-[#0B0E11]',
    chip: 'text-[#EAECEF]',
  },
};

export const CardVisual: React.FC<CardVisualProps> = ({
  brand,
  category,
  faceValueInr,
  region,
  sellerType,
}) => {
  const palette = ACCENTS[category] || ACCENTS.Gaming;

  return (
    <div
      className={`relative flex h-44 w-full flex-col justify-between overflow-hidden border-b border-[#2B3139] bg-gradient-to-br ${palette.glow} p-5`}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#FCD535]/10 blur-2xl" />
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono-num text-[11px] font-semibold tracking-wider text-[#848E9C] uppercase">
          {category} · {region}
        </span>
        <span className={`font-mono-num text-[11px] font-bold tracking-wide uppercase ${palette.chip}`}>
          {sellerType === 'Verified Seller' ? 'Seller Vault' : 'Official'}
        </span>
      </div>

      <div className="my-auto flex items-center justify-between">
        <div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-[#EAECEF]">
            {brand}
          </div>
          <div className="mt-0.5 text-xs text-[#848E9C]">Instant Digital Voucher</div>
        </div>
        <div className="text-right">
          <div className="font-mono-num text-[10px] tracking-wider text-[#848E9C] uppercase">
            Face Value
          </div>
          <div className="font-mono-num text-xl font-bold text-[#FCD535]">
            ₹{faceValueInr.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#2B3139] pt-2.5 text-[11px] text-[#848E9C]">
        <span className="font-mono-num tracking-widest">RUSSIAN MARKET // VERIFIED</span>
        <svg viewBox="0 0 28 20" className="h-4 w-6 text-[#FCD535]/75" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="1" y="1" width="26" height="18" rx="3" />
          <path d="M6 7h6v6H6z" />
          <path d="M16 10h6" />
        </svg>
      </div>
    </div>
  );
};
