import { useState } from 'react';
import type { ReactNode } from 'react';
import type { CabinetState, InventoryCategory, InventoryItem } from '../data';
import { stockStatus } from '../data';
import { ItemCard } from '../cards';
import {
  BallIcon,
  FishIcon,
  FoodBagIcon,
  PawIcon,
  PillIcon,
} from '../icons';
import { EmptyState, PageHeader, StatTrio } from '../ui';

type TabId = 'all' | InventoryCategory;

const TABS: Array<{ id: TabId; label: string; icon: ReactNode }> = [
  { id: 'all', label: '全部', icon: <PawIcon size={26} /> },
  { id: 'food', label: '主食', icon: <FoodBagIcon size={26} /> },
  { id: 'snack', label: '零食', icon: <FishIcon size={26} /> },
  { id: 'toy', label: '玩具', icon: <BallIcon size={26} /> },
  { id: 'medicine', label: '药品', icon: <PillIcon size={26} /> },
];

export function InventoryPage({
  state,
  onBack,
  onRefill,
  onUse,
}: {
  state: CabinetState;
  onBack: () => void;
  onRefill: (item: InventoryItem) => void;
  onUse: (item: InventoryItem) => void;
}) {
  const [tab, setTab] = useState<TabId>('all');
  const low = state.items.filter((item) => stockStatus(item) === 'low').length;
  const out = state.items.filter((item) => stockStatus(item) === 'out').length;
  const filtered = tab === 'all' ? state.items : state.items.filter((item) => item.category === tab);

  return (
    <div className="px-4 pb-28">
      <PageHeader
        title="库存管理"
        onBack={onBack}
        right={
          <span className="text-[#9A8F80]">
            <PawIcon size={26} />
          </span>
        }
      />

      <div className="mt-4">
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

      <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex w-[74px] shrink-0 flex-col items-center gap-1 rounded-[20px] px-2 py-3 text-[13px] font-bold transition ${
                active ? 'bg-[#EDE6D8] text-[#3B342C]' : 'text-[#6F6256]'
              }`}
            >
              <span className={active ? 'text-[#5F564B]' : 'text-[#8C8172]'}>{item.icon}</span>
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {filtered.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            autoConsume={state.settings.autoConsume}
            onRefill={() => onRefill(item)}
            onUse={() => onUse(item)}
          />
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="这个分类还没有物品" hint="补充后会出现在这里" />
        </div>
      ) : null}
    </div>
  );
}
