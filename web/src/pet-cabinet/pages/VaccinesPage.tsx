import { useEffect, useState } from 'react';
import type { CabinetState } from '../data';
import { vaccineStatus, todayIso } from '../data';
import { VaccineCard } from '../cards';
import { PawIcon, PlusIcon, SyringeIcon } from '../icons';
import { Field, PageHeader, Sheet, StatTrio, inputClass } from '../ui';

export interface VaccineDraft {
  petId: string;
  type: string;
  lastDate?: string;
  nextDate?: string;
  note?: string;
}

export function VaccinesPage({
  state,
  onBack,
  onAdd,
  seed,
  onSeedConsumed,
}: {
  state: CabinetState;
  onBack: () => void;
  onAdd: (draft: VaccineDraft) => void;
  seed?: { petId?: string; type?: string; nonce: number } | null;
  onSeedConsumed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [petId, setPetId] = useState(state.pets[0]?.id ?? '');
  const [type, setType] = useState('');
  const [lastDate, setLastDate] = useState(todayIso());
  const [nextDate, setNextDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (seed) {
      openSheet(seed.petId, seed.type);
      onSeedConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed?.nonce]);

  const petById = new Map(state.pets.map((pet) => [pet.id, pet]));
  const pending = state.vaccines.filter((record) => {
    const status = vaccineStatus(record);
    return status === 'due' || status === 'pending';
  }).length;
  const urgent = state.vaccines.filter((record) => vaccineStatus(record) === 'urgent').length;

  function openSheet(prefillPet?: string, prefillType?: string) {
    setPetId(prefillPet ?? state.pets[0]?.id ?? '');
    setType(prefillType ?? '');
    setLastDate(todayIso());
    setNextDate('');
    setNote('');
    setError('');
    setOpen(true);
  }

  function submit() {
    if (!petId || !type.trim()) {
      setError('请选择宠物并填写疫苗类型');
      return;
    }
    onAdd({
      petId,
      type: type.trim(),
      lastDate: lastDate || undefined,
      nextDate: nextDate || undefined,
      note: note.trim() || undefined,
    });
    setOpen(false);
  }

  return (
    <div className="px-4 pb-28">
      <PageHeader
        title="疫苗管理"
        onBack={onBack}
        right={
          <>
            <button
              type="button"
              onClick={() => openSheet()}
              aria-label="新增疫苗记录"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDE6D8] text-[#E8752B] active:scale-95"
            >
              <PlusIcon size={20} />
            </button>
            <span className="text-[#9A8F80]">
              <PawIcon size={26} />
            </span>
          </>
        }
      />

      <div className="mt-4">
        <StatTrio
          icon={<SyringeIcon size={27} />}
          total={state.vaccines.length}
          totalLabel="总疫苗数"
          warn={pending}
          warnLabel="待接种"
          danger={urgent}
          dangerLabel="立即接种"
        />
      </div>

      <div className="mt-4 space-y-2.5">
        {state.vaccines.map((record) => (
          <VaccineCard
            key={record.id}
            record={record}
            pet={petById.get(record.petId)}
            onAdd={() => openSheet(record.petId, record.type)}
          />
        ))}
      </div>

      <Sheet open={open} title="新增疫苗记录" onClose={() => setOpen(false)}>
        <div className="space-y-3">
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
            <Field label="疫苗类型">
              <input
                className={inputClass}
                value={type}
                onChange={(event) => setType(event.target.value)}
                placeholder="如：猫三联"
              />
            </Field>
            <Field label="上次接种">
              <input type="date" className={inputClass} value={lastDate} onChange={(event) => setLastDate(event.target.value)} />
            </Field>
            <Field label="下次接种">
              <input type="date" className={inputClass} value={nextDate} onChange={(event) => setNextDate(event.target.value)} />
            </Field>
          </div>
          <Field label="备注">
            <input
              className={inputClass}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="如：感觉良好"
            />
          </Field>
          {error ? <p className="text-[12px] font-semibold text-[#D64545]">{error}</p> : null}
          <button
            type="button"
            onClick={submit}
            className="w-full rounded-[16px] bg-[#E8752B] py-3 text-[15px] font-bold text-white active:scale-[0.99]"
          >
            保存记录
          </button>
        </div>
      </Sheet>
    </div>
  );
}
