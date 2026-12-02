import type { CabinetState, InventoryItem } from '../data';
import { stockStatus, vaccineStatus } from '../data';
import type { PageId } from '../nav';
import { ItemCard, VaccineCard } from '../cards';
import {
  CloseIcon,
  MascotPeek,
  GearIcon,
  PawIcon,
  SyringeIcon,
} from '../icons';
import { SectionTitle, StatTrio } from '../ui';

export function HomePage({
  state,
  onNavigate,
  onRefill,
  onUse,
  onAddVaccine,
  onClose,
}: {
  state: CabinetState;
  onNavigate: (page: PageId) => void;
  onRefill: (item: InventoryItem) => void;
  onUse: (item: InventoryItem) => void;
  onAddVaccine: (petId?: string, type?: string) => void;
  onClose: () => void;
}) {
  const low = state.items.filter((item) => stockStatus(item) === 'low').length;
  const out = state.items.filter((item) => stockStatus(item) === 'out').length;
  const vaccineAlerts = state.vaccines.filter((record) => {
    const status = vaccineStatus(record);
    return status === 'due' || status === 'pending';
  }).length;
  const vaccineUrgent = state.vaccines.filter((record) => vaccineStatus(record) === 'urgent').length;
  const petById = new Map(state.pets.map((pet) => [pet.id, pet]));

  return (
    <div className="px-4 pb-28">
      <header className="flex items-center px-1 pb-6 pt-6">
        <h1 className="text-[23px] font-black tracking-wide">你好啊，铲屎官</h1>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="设置"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#5F564B] active:scale-95"
          >
            <GearIcon size={26} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="收起宠物档案"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDE6D8] text-[#6F6256] active:scale-95"
          >
            <CloseIcon size={17} />
          </button>
        </div>
      </header>

      <section>
        <SectionTitle icon={<PawIcon size={23} />} title="库存总览" onMore={() => onNavigate('inventory')} />
        <div className="mt-3">
          <StatTrio
            icon={<PawIcon size={30} />}
            total={state.items.length}
            totalLabel="总物品数"
            warn={low}
            warnLabel="库存不足"
            danger={out}
            dangerLabel="缺货物品"
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {state.items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              autoConsume={state.settings.autoConsume}
              onRefill={() => onRefill(item)}
              onUse={() => onUse(item)}
            />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle
          icon={<SyringeIcon size={23} />}
          title="疫苗管理"
          onMore={() => onNavigate('vaccines')}
        />
        <div className="mt-3">
          <StatTrio
            icon={<SyringeIcon size={27} />}
            total={state.vaccines.length}
            totalLabel="总疫苗数"
            warn={vaccineAlerts}
            warnLabel="待接种"
            danger={vaccineUrgent}
            dangerLabel="立即接种"
          />
        </div>
        <div className="mt-3 space-y-2.5">
          {state.vaccines.slice(0, 3).map((record) => (
            <VaccineCard
              key={record.id}
              record={record}
              pet={petById.get(record.petId)}
              onAdd={() => onAddVaccine(record.petId, record.type)}
            />
          ))}
        </div>
        {state.vaccines.length > 3 ? (
          <button
            type="button"
            onClick={() => onNavigate('vaccines')}
            className="mt-3 w-full rounded-full bg-[#EDE6D8] py-2.5 text-[13px] font-bold text-[#6F6256] active:scale-[0.99]"
          >
            查看全部 {state.vaccines.length} 条疫苗记录
          </button>
        ) : null}
      </section>

      <div className="relative mt-8 h-24">
        <MascotPeek className="absolute -left-3 bottom-0" />
        <span className="absolute bottom-3 right-2 text-[#C9BBAA]">
          <PawIcon size={46} />
        </span>
      </div>
    </div>
  );
}
