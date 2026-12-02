import { useState } from 'react';
import type { InventoryItem, Pet, VaccineRecord, VaccineStatus } from './data';
import {
  STOCK_LABEL,
  fmtDate,
  petAge,
  stockStatus,
  vaccineStatus,
  VACCINE_LABEL,
} from './data';
import {
  AlarmIcon,
  AlertIcon,
  CabinetGlyph,
  CheckCircleIcon,
  ChevronRightIcon,
  PetAvatar,
  PlusIcon,
} from './icons';
import { ACCENT, GREEN, RED, StockBar } from './ui';

const STATUS_COLOR: Record<VaccineStatus, { bg: string; color: string }> = {
  done: { bg: '#DDF0DF', color: '#2F7D42' },
  due: { bg: '#FBEFC9', color: '#A9701A' },
  urgent: { bg: '#FBE3E3', color: '#C23B3B' },
  pending: { bg: '#FBEFC9', color: '#A9701A' },
};

function VaccineStatusIcon({ status }: { status: VaccineStatus }) {
  if (status === 'done') return <CheckCircleIcon size={22} className="text-[#2F7D42]" />;
  if (status === 'urgent') return <AlertIcon size={22} className="text-[#D64545]" />;
  return <AlarmIcon size={22} className="text-[#D99A2B]" />;
}

export function ItemCard({
  item,
  autoConsume,
  onRefill,
  onUse,
}: {
  item: InventoryItem;
  autoConsume: boolean;
  onRefill: () => void;
  onUse: () => void;
}) {
  const status = stockStatus(item);
  const ratio = item.capacity > 0 ? item.quantity / item.capacity : 0;
  const quantity = Number.isInteger(item.quantity) ? String(item.quantity) : item.quantity.toFixed(1);
  const statusColor = status === 'out' ? RED : status === 'low' ? ACCENT : GREEN;

  return (
    <article className="flex min-h-[212px] flex-col rounded-[24px] bg-[#EEE7D8] p-3.5">
      <div className="flex items-start gap-2">
        <span className="text-[#5F564B]">
          <CabinetGlyph name={item.icon} size={25} />
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-[16px] font-black leading-tight">{item.name}</h3>
          <p className="mt-0.5 truncate text-[12px] text-[#7E7466]" title={item.subtitle}>
            {item.subtitle}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-end justify-between gap-1">
        <div className="text-[25px] font-black leading-none tracking-tight">
          {quantity}
          <span className="ml-0.5 text-[14px] font-bold">{item.unit}</span>
        </div>
        <span className="pb-0.5 text-[13px] font-bold" style={{ color: statusColor }}>
          {STOCK_LABEL[status]}
        </span>
      </div>

      <div className="mt-2.5">
        <StockBar ratio={ratio} status={status} />
      </div>

      <div className="mt-auto flex items-center gap-2 pt-3">
        <button
          type="button"
          onClick={onRefill}
          className="rounded-full bg-[#B9B2A3] px-3.5 py-1.5 text-[12.5px] font-bold text-white active:scale-95"
        >
          +补充
        </button>
        {status === 'low' ? (
          <button
            type="button"
            onClick={onUse}
            className="rounded-full bg-[#E8752B] px-3.5 py-1.5 text-[12.5px] font-bold text-white active:scale-95"
          >
            -使用
          </button>
        ) : status === 'out' ? (
          <span className="truncate text-[12px] font-semibold text-[#D64545]">待补货...</span>
        ) : (
          <span className="truncate text-[12px] font-semibold text-[#2F7D42]">
            {autoConsume && item.autoConsume ? '自动消耗中...' : '手动记录消耗'}
          </span>
        )}
      </div>
    </article>
  );
}

export function VaccineCard({
  record,
  pet,
  onAdd,
}: {
  record: VaccineRecord;
  pet?: Pet;
  onAdd: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const status = vaccineStatus(record);
  const tone = STATUS_COLOR[status];

  return (
    <article className="rounded-[24px] bg-[#EEE7D8] p-4">
      <div className="flex items-start gap-3">
        <PetAvatar species={pet?.species ?? 'cat'} size={52} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[19px] font-black leading-tight">{pet?.name ?? '未命名'}</h3>
            <span
              className="ml-auto shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold"
              style={{ background: tone.bg, color: tone.color }}
            >
              {VACCINE_LABEL[status]}
            </span>
            <VaccineStatusIcon status={status} />
          </div>
          <p className="mt-0.5 text-[12.5px] text-[#7E7466]">{petAge(pet?.birthday ?? '2022-01-01')}</p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-[1.15fr_1fr_1fr] gap-2 text-[12px]">
        <div>
          <dt className="text-[11px] text-[#7E7466]">疫苗类型</dt>
          <dd className="mt-1 text-[14.5px] font-black text-[#E8752B]">{record.type}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#7E7466]">上次接种</dt>
          <dd className="mt-1 text-[13.5px] font-semibold">{fmtDate(record.lastDate)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-[#7E7466]">下次接种</dt>
          <dd className="mt-1 text-[13.5px] font-semibold">{fmtDate(record.nextDate)}</dd>
        </div>
      </dl>

      {record.note ? (
        <p className="mt-3 text-[12.5px] text-[#5F564B]">
          <span className="text-[#7E7466]">备注：</span>
          {record.note}
        </p>
      ) : null}

      <div className="mt-3 flex items-center border-t border-[#DED5C5] pt-2">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="flex items-center gap-1 text-[13.5px] font-bold text-[#3B342C]"
          aria-expanded={expanded}
        >
          查看接种记录
          <ChevronRightIcon size={16} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </button>
        <button
          type="button"
          onClick={onAdd}
          aria-label={`为${pet?.name ?? '宠物'}新增${record.type}记录`}
          className="ml-auto flex h-8 w-8 items-center justify-center rounded-full text-[#E8752B] active:scale-95"
        >
          <PlusIcon size={22} />
        </button>
      </div>

      {expanded ? (
        <ul className="mt-2 space-y-1.5 rounded-2xl bg-[#F7F0E3] px-3 py-2.5">
          {record.history.length === 0 ? (
            <li className="text-[12px] text-[#7E7466]">暂无历史记录</li>
          ) : (
            record.history.map((entry, index) => (
              <li key={`${entry.date}-${index}`} className="flex items-center gap-2 text-[12px]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B7A99A]" />
                <span className="font-semibold">{fmtDate(entry.date)}</span>
                <span className="text-[#7E7466]">{entry.note}</span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </article>
  );
}

export function VaccineMini({
  record,
  pet,
  onClick,
}: {
  record: VaccineRecord;
  pet?: Pet;
  onClick?: () => void;
}) {
  const status = vaccineStatus(record);
  const tone = STATUS_COLOR[status];
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-[18px] bg-[#EEE7D8] px-3 py-2.5 text-left active:scale-[0.99]"
    >
      <PetAvatar species={pet?.species ?? 'cat'} size={34} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-black">
          {pet?.name} · {record.type}
        </p>
        <p className="text-[11.5px] text-[#7E7466]">
          下次 {fmtDate(record.nextDate)} · 上次 {fmtDate(record.lastDate)}
        </p>
      </div>
      <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: tone.bg, color: tone.color }}>
        {VACCINE_LABEL[status]}
      </span>
      <VaccineStatusIcon status={status} />
    </button>
  );
}
