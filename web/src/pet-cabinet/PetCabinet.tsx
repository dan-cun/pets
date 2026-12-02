import { useEffect, useRef, useState } from 'react';
import type { CabinetState, InventoryItem, PetSpecies } from './data';
import { loadState, newId, saveState, todayIso } from './data';
import type { PageId } from './nav';
import { HomePage } from './pages/HomePage';
import { InventoryPage } from './pages/InventoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { VaccinesPage, type VaccineDraft } from './pages/VaccinesPage';
import {
  DailyPage,
  DewormPage,
  ExpensesPage,
  InteractionPage,
  StatsPage,
  type DailyDraft,
  type DewormDraft,
  type ExpenseDraft,
} from './pages/ExtraPages';
import { Field, Sheet, Toast, inputClass } from './ui';
import { PlusIcon } from './icons';

export interface VaccineSeed {
  petId?: string;
  type?: string;
  nonce: number;
}

export function PetCabinet({
  onClose,
  registerBack,
}: {
  onClose: () => void;
  registerBack: (handler: () => boolean) => void;
}) {
  const [page, setPage] = useState<PageId>('home');
  const [history, setHistory] = useState<PageId[]>([]);
  const [state, setState] = useState<CabinetState>(() => loadState());
  const [refill, setRefill] = useState<InventoryItem | null>(null);
  const [refillAmount, setRefillAmount] = useState('');
  const [vaccineSeed, setVaccineSeed] = useState<VaccineSeed | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => saveState(state), [state]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    registerBack(() => {
      if (history.length > 0) {
        goBack();
        return true;
      }
      onClose();
      return true;
    });
  }, [history, onClose, registerBack]);

  function navigate(next: PageId) {
    if (next !== page) setHistory((current) => [...current, page]);
    setPage(next);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function goBack() {
    if (history.length === 0) {
      onClose();
      return;
    }
    setPage(history[history.length - 1] ?? 'home');
    setHistory(history.slice(0, -1));
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function update(updater: (current: CabinetState) => CabinetState) {
    setState((current) => updater(current));
  }

  function openRefill(item: InventoryItem) {
    setRefill(item);
    setRefillAmount(String(item.step));
  }

  function useItem(item: InventoryItem) {
    update((current) => ({
      ...current,
      items: current.items.map((entry) =>
        entry.id === item.id ? { ...entry, quantity: Math.max(0, Number((entry.quantity - entry.step).toFixed(2))) } : entry
      ),
    }));
    setToast(`已使用 ${item.step}${item.unit}`);
  }

  function confirmRefill() {
    if (!refill) return;
    const amount = Number(refillAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const item = refill;
    update((current) => ({
      ...current,
      items: current.items.map((entry) =>
        entry.id === item.id
          ? { ...entry, quantity: Math.min(entry.capacity, Number((entry.quantity + amount).toFixed(2))) }
          : entry
      ),
    }));
    setToast(`${item.name} 已补充 ${amount}${item.unit}`);
    setRefill(null);
  }

  function addVaccine(draft: VaccineDraft) {
    update((current) => ({
      ...current,
      vaccines: [
        ...current.vaccines,
        {
          id: newId('vax'),
          petId: draft.petId,
          type: draft.type,
          lastDate: draft.lastDate,
          nextDate: draft.nextDate,
          note: draft.note,
          history: [{ date: draft.lastDate ?? todayIso(), note: '新增记录' }],
        },
      ],
    }));
    setToast('疫苗记录已保存');
  }

  function addPet(pet: { name: string; species: PetSpecies; birthday: string }) {
    update((current) => ({
      ...current,
      pets: [...current.pets, { id: newId('pet'), ...pet }],
    }));
    setToast(`${pet.name} 已加入宠物档案`);
  }

  function addLog(draft: DailyDraft) {
    update((current) => ({
      ...current,
      logs: [{ id: newId('log'), date: todayIso(), ...draft }, ...current.logs],
    }));
    setToast('日常记录已保存');
  }

  function addDeworm(draft: DewormDraft) {
    update((current) => ({
      ...current,
      dewormings: [{ id: newId('deworm'), ...draft }, ...current.dewormings],
    }));
    setToast('驱虫记录已保存');
  }

  function addExpense(draft: ExpenseDraft) {
    update((current) => ({
      ...current,
      expenses: [{ id: newId('exp'), ...draft }, ...current.expenses],
    }));
    setToast('费用已记入');
  }

  function toggleSetting(key: keyof CabinetState['settings']) {
    update((current) => ({
      ...current,
      settings: { ...current.settings, [key]: !current.settings[key] },
    }));
  }

  const common = { state, onBack: goBack };

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-[#E9E1D3]" ref={scrollRef}>
      <style>{`
        @keyframes cabinet-fade { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
        .cabinet-page { animation: cabinet-fade 0.22s ease-out; }
      `}</style>
      <div className="mx-auto min-h-[100dvh] w-full max-w-[430px] bg-[#F7F0E3] text-[#3B342C] shadow-[0_0_40px_rgba(59,52,44,0.16)]">
        <div className="cabinet-page min-h-[100dvh] pt-[env(safe-area-inset-top)]" key={page}>
          {page === 'home' ? (
            <HomePage
              state={state}
              onNavigate={navigate}
              onRefill={openRefill}
              onUse={useItem}
              onAddVaccine={(petId, type) => {
                setVaccineSeed({ petId, type, nonce: Date.now() });
                navigate('vaccines');
              }}
              onClose={onClose}
            />
          ) : null}
          {page === 'inventory' ? (
            <InventoryPage {...common} onRefill={openRefill} onUse={useItem} />
          ) : null}
          {page === 'vaccines' ? (
            <VaccinesPage {...common} seed={vaccineSeed} onSeedConsumed={() => setVaccineSeed(null)} onAdd={addVaccine} />
          ) : null}
          {page === 'settings' ? (
            <SettingsPage {...common} onNavigate={navigate} onAddPet={addPet} />
          ) : null}
          {page === 'daily' ? <DailyPage {...common} onAdd={addLog} /> : null}
          {page === 'deworm' ? <DewormPage {...common} onAdd={addDeworm} /> : null}
          {page === 'expenses' ? <ExpensesPage {...common} onAdd={addExpense} /> : null}
          {page === 'stats' ? <StatsPage state={state} onBack={common.onBack} /> : null}
          {page === 'interaction' ? (
            <InteractionPage settings={state.settings} onBack={common.onBack} onToggle={toggleSetting} />
          ) : null}
        </div>
      </div>

      <Sheet open={Boolean(refill)} title={refill ? `补充 ${refill.name}` : '补充库存'} onClose={() => setRefill(null)}>
        {refill ? (
          <div className="space-y-3">
            <p className="text-[12.5px] text-[#7E7466]">
              当前 {refill.quantity}
              {refill.unit} / 容量 {refill.capacity}
              {refill.unit}
            </p>
            <Field label={`补充数量（${refill.unit}）`}>
              <input
                type="number"
                min="0"
                step={refill.step}
                className={inputClass}
                value={refillAmount}
                onChange={(event) => setRefillAmount(event.target.value)}
              />
            </Field>
            <div className="flex gap-2">
              {[1, 2, 5].map((multiple) => (
                <button
                  key={multiple}
                  type="button"
                  onClick={() => setRefillAmount(String(Number((refill.step * multiple).toFixed(2))))}
                  className="flex-1 rounded-full bg-[#EDE6D8] py-2 text-[12.5px] font-bold text-[#6F6256]"
                >
                  +{Number((refill.step * multiple).toFixed(2))}
                  {refill.unit}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={confirmRefill}
              className="flex w-full items-center justify-center gap-1 rounded-[16px] bg-[#E8752B] py-3 text-[15px] font-bold text-white active:scale-[0.99]"
            >
              <PlusIcon size={17} /> 确认补充
            </button>
          </div>
        ) : null}
      </Sheet>

      <Toast message={toast} />
    </div>
  );
}
