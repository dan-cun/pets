import { workspaceLocalStorage } from "../lib/游客空间";
export type PetSpecies = 'cat' | 'dog';
export type InventoryCategory = 'food' | 'snack' | 'toy' | 'medicine' | 'other';
export type StockStatus = 'enough' | 'low' | 'out';
export type VaccineStatus = 'done' | 'due' | 'urgent' | 'pending';
export type CabinetIcon =
  | 'paw'
  | 'food'
  | 'fish'
  | 'litter'
  | 'pill'
  | 'calendar'
  | 'ball'
  | 'syringe'
  | 'deworm';

export interface Pet {
  id: string;
  name: string;
  species: PetSpecies;
  birthday: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  subtitle: string;
  icon: CabinetIcon;
  quantity: number;
  unit: string;
  capacity: number;
  step: number;
  autoConsume: boolean;
}

export interface VaccineRecord {
  id: string;
  petId: string;
  type: string;
  lastDate?: string;
  nextDate?: string;
  note?: string;
  history: Array<{ date: string; note: string }>;
}

export interface DewormRecord {
  id: string;
  petId: string;
  type: string;
  lastDate?: string;
  nextDate?: string;
  note?: string;
}

export interface Expense {
  id: string;
  petId?: string;
  title: string;
  amount: number;
  date: string;
}

export interface DailyLog {
  id: string;
  petId?: string;
  type: 'feed' | 'litter' | 'play' | 'other';
  text: string;
  date: string;
}

export interface InteractionSettings {
  sound: boolean;
  haptic: boolean;
  autoConsume: boolean;
}

export interface CabinetState {
  version: 1;
  pets: Pet[];
  items: InventoryItem[];
  vaccines: VaccineRecord[];
  dewormings: DewormRecord[];
  expenses: Expense[];
  logs: DailyLog[];
  settings: InteractionSettings;
}

const STORAGE_KEY = 'bb_pet_cabinet_v1';
const DAY = 86_400_000;

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const next = new Date(y!, m! - 1, d!, 12);
  next.setDate(next.getDate() + days);
  const yy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const dd = String(next.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function diffDays(later: string, earlier: string): number {
  const toMs = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y!, m! - 1, d!);
  };
  return Math.round((toMs(later) - toMs(earlier)) / DAY);
}

export function fmtDate(iso?: string): string {
  if (!iso) return 'XXXX/XX/XX';
  return iso.replaceAll('-', '/');
}

export function petAge(birthday: string, today = todayIso()): string {
  const days = diffDays(today, birthday);
  const years = Math.floor(days / 365);
  const months = Math.max(0, Math.floor((days % 365) / 30));
  if (years <= 0) return `${months}个月`;
  return `${years}岁${months}个月`;
}

export function stockStatus(item: InventoryItem): StockStatus {
  if (item.quantity <= 0) return 'out';
  if (item.quantity / item.capacity <= 0.35) return 'low';
  return 'enough';
}

export const STOCK_LABEL: Record<StockStatus, string> = {
  enough: '充足',
  low: '紧缺',
  out: '缺货',
};

export function dueStatus(nextDate?: string, today = todayIso()): VaccineStatus {
  if (!nextDate) return 'pending';
  const gap = diffDays(nextDate, today);
  if (gap <= 0) return 'urgent';
  if (gap <= 30) return 'due';
  return 'done';
}

export function vaccineStatus(record: VaccineRecord, today = todayIso()): VaccineStatus {
  return dueStatus(record.nextDate, today);
}

export const VACCINE_LABEL: Record<VaccineStatus, string> = {
  done: '已接种',
  due: '待接种',
  urgent: '尽快接种',
  pending: '待接种',
};

export function isVaccineAlert(status: VaccineStatus): boolean {
  return status === 'urgent' || status === 'due' || status === 'pending';
}

function seedState(): CabinetState {
  const today = todayIso();
  return {
    version: 1,
    pets: [
      { id: 'pet-qiyue', name: '七月', species: 'cat', birthday: addDays(today, -1642) },
      { id: 'pet-xiaoxiao', name: '小小', species: 'dog', birthday: addDays(today, -1095) },
    ],
    items: [
      {
        id: 'item-food',
        name: '优质猫粮',
        category: 'food',
        subtitle: '主食/小小喜欢',
        icon: 'food',
        quantity: 3.2,
        unit: 'kg',
        capacity: 5,
        step: 0.1,
        autoConsume: true,
      },
      {
        id: 'item-snack',
        name: '三文鱼冻干',
        category: 'snack',
        subtitle: '零食/七月最爱！',
        icon: 'fish',
        quantity: 50,
        unit: 'g',
        capacity: 150,
        step: 10,
        autoConsume: true,
      },
      {
        id: 'item-litter',
        name: '猫砂',
        category: 'other',
        subtitle: '猫砂',
        icon: 'litter',
        quantity: 20,
        unit: 'kg',
        capacity: 25,
        step: 1,
        autoConsume: true,
      },
      {
        id: 'item-medicine',
        name: '止吐药',
        category: 'medicine',
        subtitle: '药品',
        icon: 'pill',
        quantity: 0,
        unit: '支',
        capacity: 3,
        step: 1,
        autoConsume: false,
      },
      {
        id: 'item-spring',
        name: '小猫春联',
        category: 'other',
        subtitle: '其他',
        icon: 'calendar',
        quantity: 2,
        unit: '个',
        capacity: 3,
        step: 1,
        autoConsume: true,
      },
      {
        id: 'item-ball',
        name: '小球',
        category: 'toy',
        subtitle: '玩具/旺仔的玩具',
        icon: 'ball',
        quantity: 5,
        unit: '个',
        capacity: 8,
        step: 1,
        autoConsume: true,
      },
    ],
    vaccines: [
      {
        id: 'vax-fvrcp',
        petId: 'pet-qiyue',
        type: '猫三联',
        lastDate: addDays(today, -140),
        nextDate: addDays(today, 250),
        note: '感觉良好',
        history: [
          { date: addDays(today, -140), note: '年度加强针' },
          { date: addDays(today, -500), note: '基础免疫' },
        ],
      },
      {
        id: 'vax-fip',
        petId: 'pet-qiyue',
        type: '猫传腹疫苗',
        lastDate: addDays(today, -380),
        nextDate: addDays(today, -80),
        note: '感觉良好',
        history: [{ date: addDays(today, -380), note: '年度接种' }],
      },
      {
        id: 'vax-rabies',
        petId: 'pet-qiyue',
        type: '狂犬疫苗',
        lastDate: addDays(today, -140),
        note: '感觉良好',
        history: [{ date: addDays(today, -140), note: '年度接种' }],
      },
      {
        id: 'vax-dhpp',
        petId: 'pet-xiaoxiao',
        type: '犬四联',
        lastDate: addDays(today, -200),
        nextDate: addDays(today, 160),
        note: '精神良好',
        history: [{ date: addDays(today, -200), note: '年度加强针' }],
      },
    ],
    dewormings: [
      {
        id: 'deworm-qiyue-in',
        petId: 'pet-qiyue',
        type: '体内驱虫',
        lastDate: addDays(today, -60),
        nextDate: addDays(today, 30),
        note: '体重 4.2kg',
      },
      {
        id: 'deworm-xiaoxiao-out',
        petId: 'pet-xiaoxiao',
        type: '体外驱虫',
        lastDate: addDays(today, -90),
        nextDate: addDays(today, -5),
        note: '背部滴剂',
      },
    ],
    expenses: [
      { id: 'exp-food', petId: 'pet-xiaoxiao', title: '猫粮补给', amount: 189, date: addDays(today, -5) },
      { id: 'exp-vax', petId: 'pet-qiyue', title: '疫苗加强针', amount: 120, date: addDays(today, -30) },
      { id: 'exp-litter', petId: 'pet-qiyue', title: '猫砂', amount: 89, date: addDays(today, -12) },
      { id: 'exp-toy', petId: 'pet-xiaoxiao', title: '小球玩具', amount: 35, date: addDays(today, -40) },
    ],
    logs: [
      { id: 'log-1', petId: 'pet-qiyue', type: 'feed', text: '七月早餐 40g 猫粮，吃完', date: addDays(today, 0) },
      { id: 'log-2', petId: 'pet-qiyue', type: 'litter', text: '铲屎一次，状态正常', date: addDays(today, 0) },
      { id: 'log-3', petId: 'pet-xiaoxiao', type: 'play', text: '小小追球 15 分钟', date: addDays(today, -1) },
    ],
    settings: { sound: true, haptic: true, autoConsume: true },
  };
}

export function loadState(): CabinetState {
  try {
    const raw = workspaceLocalStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw) as Partial<CabinetState>;
    if (!Array.isArray(parsed.pets) || !Array.isArray(parsed.items)) return seedState();
    const seed = seedState();
    return {
      version: 1,
      pets: parsed.pets,
      items: parsed.items,
      vaccines: parsed.vaccines ?? seed.vaccines,
      dewormings: parsed.dewormings ?? seed.dewormings,
      expenses: parsed.expenses ?? seed.expenses,
      logs: parsed.logs ?? seed.logs,
      settings: { ...seed.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return seedState();
  }
}

export function saveState(state: CabinetState): void {
  try {
    workspaceLocalStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式下 localStorage 不可用，保持内存态即可
  }
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
