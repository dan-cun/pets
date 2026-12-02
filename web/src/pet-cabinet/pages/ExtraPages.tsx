import { useState } from 'react';
import type { CabinetState, DailyLog, InteractionSettings } from '../data';
import {
  VACCINE_LABEL,
  dueStatus,
  fmtDate,
  stockStatus,
  todayIso,
  vaccineStatus,
} from '../data';
import {
  DewormIcon,
  PawIcon,
  PetAvatar,
} from '../icons';
import { EmptyState, Field, PageHeader, inputClass } from '../ui';

export interface DailyDraft {
  petId?: string;
  type: DailyLog['type'];
  text: string;
}

export interface DewormDraft {
  petId: string;
  type: string;
  lastDate?: string;
  nextDate?: string;
  note?: string;
}

export interface ExpenseDraft {
  petId?: string;
  title: string;
  amount: number;
  date: string;
}

const LOG_TYPE_LABEL: Record<DailyLog['type'], string> = {
  feed: '喂食',
  litter: '铲屎',
  play: '玩耍',
  other: '其他',
};

export function DailyPage({
  state,
  onBack,
  onAdd,
}: {
  state: CabinetState;
  onBack: () => void;
  onAdd: (draft: DailyDraft) => void;
}) {
  const [petId, setPetId] = useState(state.pets[0]?.id ?? '');
  const [type, setType] = useState<DailyLog['type']>('feed');
  const [text, setText] = useState('');
  const petById = new Map(state.pets.map((pet) => [pet.id, pet]));

  function submit() {
    if (!text.trim()) return;
    onAdd({ petId: petId || undefined, type, text: text.trim() });
    setText('');
  }

  return (
    <div className="px-4 pb-28">
      <PageHeader title="日常记录" onBack={onBack} right={<span className="text-[#9A8F80]"><PawIcon size={26} /></span>} />

      <div className="mt-3 rounded-[24px] bg-[#FBF7EE] p-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="宠物">
            <select className={inputClass} value={petId} onChange={(event) => setPetId(event.target.value)}>
              {state.pets.map((pet) => (
                <option key={pet.id} value={pet.id}>
                  {pet.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="类型">
            <select
              className={inputClass}
              value={type}
              onChange={(event) => setType(event.target.value as DailyLog['type'])}
            >
              {Object.entries(LOG_TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-3 flex gap-2">
          <input
            className={inputClass}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="今天发生了什么？"
          />
          <button
            type="button"
            onClick={submit}
            disabled={!text.trim()}
            className="shrink-0 rounded-[14px] bg-[#E8752B] px-4 text-[14px] font-bold text-white disabled:opacity-40"
          >
            记录
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {state.logs.length === 0 ? (
          <EmptyState title="还没有日常记录" hint="喂食、铲屎、玩耍都可以记一笔" />
        ) : (
          [...state.logs]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((log) => (
              <article key={log.id} className="flex items-center gap-3 rounded-[20px] bg-[#FBF7EE] px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EDE6D8] text-[#6F6256]">
                  <PawIcon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{log.text}</p>
                  <p className="text-[11.5px] text-[#7E7466]">
                    {petById.get(log.petId ?? '')?.name ?? '全部宠物'} · {LOG_TYPE_LABEL[log.type]} · {fmtDate(log.date)}
                  </p>
                </div>
              </article>
            ))
        )}
      </div>
    </div>
  );
}

export function DewormPage({
  state,
  onBack,
  onAdd,
}: {
  state: CabinetState;
  onBack: () => void;
  onAdd: (draft: DewormDraft) => void;
}) {
  const [petId, setPetId] = useState(state.pets[0]?.id ?? '');
  const [type, setType] = useState('体内驱虫');
  const [lastDate, setLastDate] = useState(todayIso());
  const [nextDate, setNextDate] = useState('');
  const [note, setNote] = useState('');
  const petById = new Map(state.pets.map((pet) => [pet.id, pet]));

  function submit() {
    if (!type.trim()) return;
    onAdd({
      petId: petId || state.pets[0]?.id || '',
      type: type.trim(),
      lastDate: lastDate || undefined,
      nextDate: nextDate || undefined,
      note: note.trim() || undefined,
    });
    setNote('');
    setNextDate('');
  }

  return (
    <div className="px-4 pb-28">
      <PageHeader title="驱虫管理" onBack={onBack} right={<span className="text-[#9A8F80]"><DewormIcon size={26} /></span>} />

      <div className="mt-3 rounded-[24px] bg-[#FBF7EE] p-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="宠物">
            <select className={inputClass} value={petId} onChange={(event) => setPetId(event.target.value)}>
              {state.pets.map((pet) => (
                <option key={pet.id} value={pet.id}>
                  {pet.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="驱虫类型">
            <select className={inputClass} value={type} onChange={(event) => setType(event.target.value)}>
              <option value="体内驱虫">体内驱虫</option>
              <option value="体外驱虫">体外驱虫</option>
            </select>
          </Field>
          <Field label="上次日期">
            <input type="date" className={inputClass} value={lastDate} onChange={(event) => setLastDate(event.target.value)} />
          </Field>
          <Field label="下次日期">
            <input type="date" className={inputClass} value={nextDate} onChange={(event) => setNextDate(event.target.value)} />
          </Field>
        </div>
        <div className="mt-3 flex gap-2">
          <input
            className={inputClass}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="备注，如体重、用药方式"
          />
          <button
            type="button"
            onClick={submit}
            className="shrink-0 rounded-[14px] bg-[#E8752B] px-4 text-[14px] font-bold text-white"
          >
            保存
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {state.dewormings.length === 0 ? (
          <EmptyState title="还没有驱虫记录" hint="体内、体外分开记录，到期会提醒" />
        ) : (
          state.dewormings.map((record) => {
            const status = dueStatus(record.nextDate);
            return (
              <article key={record.id} className="rounded-[22px] bg-[#FBF7EE] p-4">
                <div className="flex items-center gap-2">
                  <PetAvatar species={petById.get(record.petId)?.species ?? 'cat'} size={38} />
                  <p className="text-[15px] font-black">
                    {petById.get(record.petId)?.name} · {record.type}
                  </p>
                  <span
                    className={`ml-auto rounded-full px-2.5 py-1 text-[11.5px] font-bold ${
                      status === 'urgent'
                        ? 'bg-[#FBE3E3] text-[#C23B3B]'
                        : status === 'done'
                          ? 'bg-[#DDF0DF] text-[#2F7D42]'
                          : 'bg-[#FBEFC9] text-[#A9701A]'
                    }`}
                  >
                    {VACCINE_LABEL[status]}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[12.5px]">
                  <p>
                    <span className="text-[#7E7466]">上次 </span>
                    <span className="font-semibold">{fmtDate(record.lastDate)}</span>
                  </p>
                  <p>
                    <span className="text-[#7E7466]">下次 </span>
                    <span className="font-semibold">{fmtDate(record.nextDate)}</span>
                  </p>
                </div>
                {record.note ? <p className="mt-2 text-[12px] text-[#5F564B]">备注：{record.note}</p> : null}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ExpensesPage({
  state,
  onBack,
  onAdd,
}: {
  state: CabinetState;
  onBack: () => void;
  onAdd: (draft: ExpenseDraft) => void;
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayIso());
  const [petId, setPetId] = useState(state.pets[0]?.id ?? '');
  const petById = new Map(state.pets.map((pet) => [pet.id, pet]));
  const total = state.expenses.reduce((sum, item) => sum + item.amount, 0);

  function submit() {
    const value = Number(amount);
    if (!title.trim() || !Number.isFinite(value) || value <= 0) return;
    onAdd({ petId: petId || undefined, title: title.trim(), amount: value, date });
    setTitle('');
    setAmount('');
  }

  return (
    <div className="px-4 pb-28">
      <PageHeader title="费用管理" onBack={onBack} right={<span className="text-[#9A8F80]"><PawIcon size={26} /></span>} />

      <div className="mt-3 rounded-[24px] bg-[#EEE7D8] px-5 py-4">
        <p className="text-[12px] text-[#7E7466]">累计支出</p>
        <p className="mt-1 text-[30px] font-black leading-none">
          ¥{total.toFixed(2)}
        </p>
      </div>

      <div className="mt-3 rounded-[24px] bg-[#FBF7EE] p-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="项目">
            <input
              className={inputClass}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="如：猫粮补给"
            />
          </Field>
          <Field label="金额">
            <input
              type="number"
              min="0"
              step="0.01"
              className={inputClass}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
            />
          </Field>
          <Field label="日期">
            <input type="date" className={inputClass} value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="宠物">
            <select className={inputClass} value={petId} onChange={(event) => setPetId(event.target.value)}>
              <option value="">不指定</option>
              {state.pets.map((pet) => (
                <option key={pet.id} value={pet.id}>
                  {pet.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button
          type="button"
          onClick={submit}
          className="mt-3 w-full rounded-[14px] bg-[#E8752B] py-2.5 text-[14px] font-bold text-white active:scale-[0.99]"
        >
          记一笔
        </button>
      </div>

      <div className="mt-4 space-y-2">
        {state.expenses.length === 0 ? (
          <EmptyState title="还没有费用记录" hint="猫粮、疫苗、玩具都可以记进来" />
        ) : (
          [...state.expenses]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-[18px] bg-[#FBF7EE] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{item.title}</p>
                  <p className="text-[11.5px] text-[#7E7466]">
                    {petById.get(item.petId ?? '')?.name ?? '全部宠物'} · {fmtDate(item.date)}
                  </p>
                </div>
                <span className="text-[16px] font-black">¥{item.amount.toFixed(2)}</span>
              </div>
            ))
        )}
      </div>
    </div>
  );
}

export function StatsPage({ state, onBack }: { state: CabinetState; onBack: () => void }) {
  const today = todayIso();
  const month = today.slice(0, 7);
  const total = state.expenses.reduce((sum, item) => sum + item.amount, 0);
  const monthTotal = state.expenses
    .filter((item) => item.date.startsWith(month))
    .reduce((sum, item) => sum + item.amount, 0);
  const stockIssues = state.items.filter((item) => stockStatus(item) !== 'enough').length;
  const vaccineAlerts = state.vaccines.filter((record) => vaccineStatus(record) !== 'done').length;
  const byPet = state.pets.map((pet) => ({
    pet,
    amount: state.expenses.filter((item) => item.petId === pet.id).reduce((sum, item) => sum + item.amount, 0),
  }));
  const max = Math.max(1, ...byPet.map((entry) => entry.amount));

  return (
    <div className="px-4 pb-28">
      <PageHeader title="数据统计" onBack={onBack} right={<span className="text-[#9A8F80]"><PawIcon size={26} /></span>} />

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {[
          { label: '累计支出', value: `¥${total.toFixed(0)}`, tone: '#3B342C' },
          { label: '本月支出', value: `¥${monthTotal.toFixed(0)}`, tone: '#E8752B' },
          { label: '库存异常', value: `${stockIssues}`, tone: stockIssues > 0 ? '#D64545' : '#2FA84F' },
          { label: '疫苗提醒', value: `${vaccineAlerts}`, tone: vaccineAlerts > 0 ? '#D99A2B' : '#2FA84F' },
        ].map((card) => (
          <div key={card.label} className="rounded-[22px] bg-[#EEE7D8] px-4 py-4">
            <p className="text-[12px] text-[#7E7466]">{card.label}</p>
            <p className="mt-1 text-[25px] font-black" style={{ color: card.tone }}>
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-[24px] bg-[#FBF7EE] p-4">
        <h2 className="text-[15px] font-black">宠物花费分布</h2>
        <div className="mt-4 space-y-3">
          {byPet.map(({ pet, amount }) => (
            <div key={pet.id}>
              <div className="mb-1 flex items-center justify-between text-[12.5px]">
                <span className="font-semibold">{pet.name}</span>
                <span className="text-[#7E7466]">¥{amount.toFixed(0)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#E4DCCD]">
                <div className="h-full rounded-full bg-[#E8752B]" style={{ width: `${(amount / max) * 100}%` }} />
              </div>
            </div>
          ))}
          {byPet.length === 0 ? <p className="text-[12px] text-[#7E7466]">还没有宠物档案</p> : null}
        </div>
      </div>

      <div className="mt-4 rounded-[24px] bg-[#FBF7EE] p-4">
        <h2 className="text-[15px] font-black">档案完整度</h2>
        <div className="mt-3 space-y-2 text-[12.5px]">
          <Row label="宠物档案" value={`${state.pets.length} 只`} />
          <Row label="库存物品" value={`${state.items.length} 件`} />
          <Row label="疫苗记录" value={`${state.vaccines.length} 条`} />
          <Row label="日常记录" value={`${state.logs.length} 条`} />
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-[#E4DCCD] pb-2 last:border-0 last:pb-0">
      <span className="text-[#7E7466]">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

export function InteractionPage({
  settings,
  onBack,
  onToggle,
}: {
  settings: InteractionSettings;
  onBack: () => void;
  onToggle: (key: keyof InteractionSettings) => void;
}) {
  const rows: Array<{ key: keyof InteractionSettings; label: string; hint: string }> = [
    { key: 'sound', label: '音效提示', hint: '点击宠物与完成动作时播放轻音效' },
    { key: 'haptic', label: '触感反馈', hint: '按钮与状态变化时轻微震动' },
    { key: 'autoConsume', label: '自动消耗提示', hint: '开启后库存卡片显示自动消耗状态' },
  ];
  return (
    <div className="px-4 pb-28">
      <PageHeader title="交互设置" onBack={onBack} />
      <div className="mt-4 space-y-2.5">
        {rows.map((row) => {
          const enabled = settings[row.key];
          return (
            <button
              key={row.key}
              type="button"
              onClick={() => onToggle(row.key)}
              className="flex w-full items-center gap-3 rounded-[22px] bg-[#FBF7EE] px-4 py-4 text-left"
              aria-pressed={enabled}
            >
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold">{row.label}</p>
                <p className="mt-0.5 text-[12px] text-[#7E7466]">{row.hint}</p>
              </div>
              <span className={`h-7 w-12 shrink-0 rounded-full p-0.5 transition ${enabled ? 'bg-[#2FA84F]' : 'bg-[#D8D1C3]'}`}>
                <span
                  className={`block h-6 w-6 rounded-full bg-white shadow transition ${enabled ? 'translate-x-5' : ''}`}
                />
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-5 px-2 text-[12px] leading-relaxed text-[#7E7466]">
        交互设置只影响本机演示效果，不改变库存与疫苗的判定口径。
      </p>
    </div>
  );
}
