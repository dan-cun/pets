import type { ReactNode } from 'react';
import type { StockStatus } from './data';
import {
  AlarmIcon,
  AlertIcon,
  ArrowLeftIcon,
  PawIcon,
} from './icons';

export const CABINET_BG = '#F7F0E3';
export const CARD_BG = '#EEE7D8';
export const INK = '#3B342C';
export const MUTED = '#7E7466';
export const ACCENT = '#E8752B';
export const GREEN = '#2FA84F';
export const RED = '#D64545';

export function PageHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-3 px-5 pb-2 pt-5">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="返回"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EDE6D8] text-[#3B342C] active:scale-95"
        >
          <ArrowLeftIcon size={20} />
        </button>
      ) : null}
      <h1 className="text-[22px] font-black leading-tight tracking-wide">{title}</h1>
      <div className="ml-auto flex items-center gap-2">{right}</div>
    </header>
  );
}

export function SectionTitle({
  icon,
  title,
  onMore,
}: {
  icon?: ReactNode;
  title: string;
  onMore?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onMore}
      disabled={!onMore}
      className="flex w-full items-center gap-2 px-1 text-left disabled:cursor-default"
    >
      <span className="text-[#6F6256]">{icon}</span>
      <span className="text-[19px] font-black tracking-wide">{title}</span>
      {onMore ? (
        <span className="ml-auto text-[#6F6256]">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="m9 5 7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      ) : null}
    </button>
  );
}

export function StatTrio({
  icon,
  total,
  totalLabel,
  warn,
  warnLabel,
  danger,
  dangerLabel,
  warnIcon = <AlarmIcon size={22} />,
  dangerIcon = <AlertIcon size={22} />,
}: {
  icon?: ReactNode;
  total: number;
  totalLabel: string;
  warn: number;
  warnLabel: string;
  danger: number;
  dangerLabel: string;
  warnIcon?: ReactNode;
  dangerIcon?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[1.15fr_1fr_1fr] gap-2 px-1">
      <div className="relative rounded-[22px] bg-[#EDE6D8] px-2 py-4 text-center">
        <span className="absolute right-2 top-1.5 text-[#E8752B]">
          <PawIcon size={17} />
        </span>
        <div className="mx-auto flex h-9 items-center justify-center text-[#6F6256]">{icon}</div>
        <div className="mt-1 text-[30px] font-black leading-none">{total}</div>
        <div className="mt-1 text-[12px] text-[#7E7466]">{totalLabel}</div>
      </div>
      <div className="rounded-[22px] px-2 py-4 text-center">
        <div className="mx-auto flex h-9 items-center justify-center text-[#E8752B]">{warnIcon}</div>
        <div className="mt-1 text-[30px] font-black leading-none text-[#E8752B]">{warn}</div>
        <div className="mt-1 text-[12px] text-[#7E7466]">{warnLabel}</div>
      </div>
      <div className="rounded-[22px] px-2 py-4 text-center">
        <div className="mx-auto flex h-9 items-center justify-center text-[#D64545]">{dangerIcon}</div>
        <div className="mt-1 text-[30px] font-black leading-none text-[#D64545]">{danger}</div>
        <div className="mt-1 text-[12px] text-[#7E7466]">{dangerLabel}</div>
      </div>
    </div>
  );
}

export function StockBar({ ratio, status }: { ratio: number; status: StockStatus }) {
  const color = status === 'out' ? RED : status === 'low' ? ACCENT : GREEN;
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  return (
    <div className="h-[7px] w-full overflow-hidden rounded-full bg-[#D8D1C3]">
      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function StatusText({ status }: { status: StockStatus }) {
  const color = status === 'out' ? RED : status === 'low' ? ACCENT : GREEN;
  const label = status === 'out' ? '缺货' : status === 'low' ? '紧缺' : '充足';
  return (
    <span className="text-[14px] font-bold" style={{ color }}>
      {label}
    </span>
  );
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center">
      <button type="button" aria-label="关闭" className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div className="relative w-full max-w-[430px] rounded-t-[28px] bg-[#FBF7EE] p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-[0_-8px_40px_rgba(0,0,0,0.18)]">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[#D8D1C3]" />
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[17px] font-black">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-full bg-[#EDE6D8] px-3 py-1 text-[12px] font-bold text-[#6F6256]">
            关闭
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-bold text-[#7E7466]">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  'w-full rounded-[14px] border border-[#DED5C5] bg-white px-3 py-2.5 text-[14px] text-[#3B342C] outline-none focus:border-[#E8752B]';

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[90] -translate-x-1/2 rounded-full bg-[#3B342C] px-4 py-2 text-[13px] font-semibold text-white shadow-lg">
      {message}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="rounded-[24px] bg-[#EEE7D8] px-5 py-10 text-center">
      <div className="mx-auto mb-3 w-fit text-[#B7A99A]">
        <PawIcon size={34} />
      </div>
      <p className="text-[15px] font-bold">{title}</p>
      <p className="mt-1 text-[12px] text-[#7E7466]">{hint}</p>
    </div>
  );
}
