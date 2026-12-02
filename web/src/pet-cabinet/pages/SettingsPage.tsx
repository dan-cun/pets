import { useState } from 'react';
import type { CabinetState, PetSpecies } from '../data';
import type { PageId } from '../nav';
import { todayIso } from '../data';
import {
  ChevronRightIcon,
  LightbulbIcon,
  PawIcon,
  PetAvatar,
  PlusIcon,
  SparkleIcon,
} from '../icons';
import { Field, PageHeader, Sheet, inputClass } from '../ui';

const MENU: Array<{ page: PageId; label: string }> = [
  { page: 'daily', label: '日常记录' },
  { page: 'vaccines', label: '疫苗管理' },
  { page: 'deworm', label: '驱虫管理' },
  { page: 'inventory', label: '库存管理' },
  { page: 'expenses', label: '费用管理' },
  { page: 'stats', label: '数据统计' },
];

export function SettingsPage({
  state,
  onBack,
  onNavigate,
  onAddPet,
}: {
  state: CabinetState;
  onBack: () => void;
  onNavigate: (page: PageId) => void;
  onAddPet: (pet: { name: string; species: PetSpecies; birthday: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<PetSpecies>('cat');
  const [birthday, setBirthday] = useState(todayIso());
  const [error, setError] = useState('');

  function submit() {
    if (!name.trim()) {
      setError('请填写宠物名字');
      return;
    }
    onAddPet({ name: name.trim(), species, birthday });
    setName('');
    setSpecies('cat');
    setBirthday(todayIso());
    setError('');
    setOpen(false);
  }

  return (
    <div className="px-4 pb-28">
      <PageHeader
        title="设置"
        onBack={onBack}
        right={
          <>
            <span className="text-[#6F6256]">
              <LightbulbIcon size={23} />
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm">
              <SparkleIcon size={26} />
            </span>
          </>
        }
      />

      <h2 className="mt-3 px-1 text-[16px] font-black">宠物管理</h2>
      <div className="mt-2 flex items-start gap-4 rounded-[26px] bg-[#FBF7EE] px-5 py-5">
        {state.pets.map((pet) => (
          <div key={pet.id} className="flex w-[76px] flex-col items-center gap-1.5">
            <PetAvatar species={pet.species} size={62} />
            <span className="text-[13px] font-semibold">{pet.name}</span>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-[76px] flex-col items-center gap-1.5"
        >
          <span className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-2 border-[#8C8172] text-[#7E7466]">
            <PawIcon size={30} />
          </span>
          <span className="flex items-center gap-0.5 text-[13px] font-semibold text-[#6F6256]">
            <PlusIcon size={12} />
            添加
          </span>
        </button>
      </div>

      <div className="mt-5 space-y-2.5">
        {MENU.map((item) => (
          <button
            key={item.page}
            type="button"
            onClick={() => onNavigate(item.page)}
            className="flex w-full items-center rounded-[22px] bg-[#FBF7EE] px-5 py-5 text-left active:scale-[0.99]"
          >
            <span className="text-[16px] font-bold">{item.label}</span>
            <ChevronRightIcon size={20} className="ml-auto text-[#5F564B]" />
          </button>
        ))}
      </div>

      <div className="my-4 h-px bg-[#D8D1C3]" />

      <button
        type="button"
        onClick={() => onNavigate('interaction')}
        className="flex w-full items-center rounded-[22px] bg-[#FBF7EE] px-5 py-5 text-left active:scale-[0.99]"
      >
        <span className="text-[16px] font-bold">交互设置</span>
        <ChevronRightIcon size={20} className="ml-auto text-[#5F564B]" />
      </button>

      <Sheet open={open} title="添加宠物" onClose={() => setOpen(false)}>
        <div className="space-y-3">
          <Field label="名字">
            <input
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="如：七月"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="种类">
              <select
                className={inputClass}
                value={species}
                onChange={(event) => setSpecies(event.target.value as PetSpecies)}
              >
                <option value="cat">猫</option>
                <option value="dog">狗</option>
              </select>
            </Field>
            <Field label="生日">
              <input
                type="date"
                className={inputClass}
                value={birthday}
                onChange={(event) => setBirthday(event.target.value)}
              />
            </Field>
          </div>
          {error ? <p className="text-[12px] font-semibold text-[#D64545]">{error}</p> : null}
          <button
            type="button"
            onClick={submit}
            className="w-full rounded-[16px] bg-[#E8752B] py-3 text-[15px] font-bold text-white active:scale-[0.99]"
          >
            添加宠物
          </button>
        </div>
      </Sheet>
    </div>
  );
}
