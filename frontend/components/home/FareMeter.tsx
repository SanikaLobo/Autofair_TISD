// The fare, shown like the auto's own meter: black panel, yellow wide digits.
import React from 'react';

export function FareMeter({ amount, label, sub, tone = 'dark' }: { amount: number | string; label: string; sub?: string; tone?: 'dark' | 'light' }) {
  const dark = tone === 'dark';
  return (
    <div className={`rounded-2xl px-4 py-3 ${dark ? 'bg-black text-white' : 'bg-surface-2 text-foreground'}`}>
      <p className={`text-[13px] font-medium ${dark ? 'text-white/60' : 'text-muted-foreground'}`}>{label}</p>
      <p className={`wide tabular text-[40px] leading-none font-bold mt-1 ${dark ? 'text-primary' : ''}`}>₹{amount}</p>
      {sub && <p className={`text-[13px] mt-1.5 ${dark ? 'text-white/60' : 'text-muted-foreground'}`}>{sub}</p>}
    </div>
  );
}
