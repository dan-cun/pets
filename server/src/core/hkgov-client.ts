import type { LiveStatusResponse } from '@baybridge/shared';
import { appConfig } from './config.js';
import { cacheStore } from './db.js';

const DEFAULT_FX_HKD_TO_RMB = 0.92;
const HKO_WARN_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=tc';
const IMMD_WAIT_URL = 'https://www.immd.gov.hk/opendata/hkt/land_boundary_control_points_waiting_time.json';
const FX_API_URL = 'https://open.er-api.com/v6/latest/HKD';

const DEFAULT_BORDER_SUMMARY: LiveStatusResponse['borderSummary'] = [
  { name: '罗湖口岸', status: 'normal', detail: '参考基准：平日约 15–25 分钟，周末高峰 35+ 分钟' },
  { name: '落马洲支线 / 福田口岸', status: 'normal', detail: '参考基准：平日约 15–20 分钟，衔接东铁线' },
  { name: '港珠澳大桥口岸', status: 'normal', detail: '粤车南下 / 港车北上专用通道，节假日注意错峰' },
  { name: '深圳湾口岸', status: 'normal', detail: '一地两检，跨境巴士与自驾主力口岸' },
];

/** 主测算读取汇率缓存，后台刷新不阻塞确定性结果。 */
export function currentFxRate(): number {
  const cached = cacheStore.get<{ rate: number; source: string }>('fx:hkd_cny');
  if (!cached) void refreshFxRate().catch(() => undefined);
  return cached?.rate ?? DEFAULT_FX_HKD_TO_RMB;
}

let fxPending: Promise<{ rate: number; source: string }> | null = null;
function refreshFxRate() {
  if (!fxPending) fxPending = fetchFxRate().finally(() => { fxPending = null; });
  return fxPending;
}

export async function getLiveStatus(): Promise<LiveStatusResponse> {
  const cacheKey = 'live_status:v1';
  const cached = cacheStore.get<LiveStatusResponse>(cacheKey);
  if (cached) return cached;

  const [fxRes, hkoRes, immdRes] = await Promise.allSettled([
    refreshFxRate(),
    fetchHkoWarnings(),
    fetchImmdBorderStatus(),
  ]);

  const fx =
    fxRes.status === 'fulfilled'
      ? fxRes.value
      : { rate: DEFAULT_FX_HKD_TO_RMB, source: '2026-11 基准汇率（离线兜底）' };

  const hkoWarnings = hkoRes.status === 'fulfilled' ? hkoRes.value : [];
  const borderSummary =
    immdRes.status === 'fulfilled' && immdRes.value.length > 0
      ? immdRes.value
      : DEFAULT_BORDER_SUMMARY.map((entry) => ({ ...entry, status: 'unknown' as const, detail: `实时信息不可用；${entry.detail}` }));

  const result: LiveStatusResponse = {
    fxRateHkdToRmb: fx.rate,
    fxSource: fx.source,
    hkoWarnings,
    borderSummary,
    updatedAt: new Date().toISOString(),
    sourceStatus: {
      weather: hkoRes.status === 'fulfilled' ? 'live' : 'unavailable',
      border: immdRes.status === 'fulfilled' && immdRes.value.length > 0 ? 'live' : 'unavailable',
      fx: fxRes.status === 'fulfilled' ? 'live' : 'fallback',
    },
  };

  cacheStore.set(cacheKey, result, appConfig.HKGOV_CACHE_TTL_SECONDS);
  return result;
}

async function fetchFxRate(): Promise<{ rate: number; source: string }> {
  const cached = cacheStore.get<{ rate: number; source: string }>('fx:hkd_cny');
  if (cached) return cached;
  const res = await fetch(FX_API_URL, { signal: AbortSignal.timeout(3500) });
  if (!res.ok) throw new Error(`FX HTTP ${res.status}`);
  const data = (await res.json()) as { rates?: { CNY?: number } };
  const cny = data.rates?.CNY;
  if (!cny || cny < 0.7 || cny > 1.2) throw new Error('Invalid FX rate');
  const val = { rate: Number(cny.toFixed(4)), source: '实时参考汇率 (open.er-api)' };
  cacheStore.set('fx:hkd_cny', val, 86400);
  return val;
}

async function fetchHkoWarnings(): Promise<LiveStatusResponse['hkoWarnings']> {
  const res = await fetch(HKO_WARN_URL, { signal: AbortSignal.timeout(3500) });
  if (!res.ok) throw new Error(`HKO HTTP ${res.status}`);
  const data = (await res.json()) as Record<
    string,
    { name?: string; code?: string; issueTime?: string }
  >;
  return Object.values(data)
    .filter((w) => w && typeof w.name === 'string')
    .map((w) => ({
      name: w.name ?? '',
      code: w.code ?? '',
      issueTime: w.issueTime,
    }));
}

async function fetchImmdBorderStatus(): Promise<LiveStatusResponse['borderSummary']> {
  const res = await fetch(IMMD_WAIT_URL, { signal: AbortSignal.timeout(3500) });
  if (!res.ok) throw new Error(`IMMD HTTP ${res.status}`);
  const raw = (await res.json()) as Record<
    string,
    { arrRes?: number; depRes?: number; arrVis?: number; depVis?: number }
  >;
  const nameMap: Record<string, string> = {
    LMC: '落马洲支线 / 福田口岸',
    LWU: '罗湖口岸',
    SZW: '深圳湾口岸',
    HZMB: '港珠澳大桥口岸',
    HYW: '香园围 / 莲塘口岸',
  };
  const out: LiveStatusResponse['borderSummary'] = [];
  for (const [code, label] of Object.entries(nameMap)) {
    const entry = raw[code];
    if (!entry) continue;
    const maxLevel = Math.max(
      entry.arrRes ?? 0,
      entry.depRes ?? 0,
      entry.arrVis ?? 0,
      entry.depVis ?? 0
    );
    const status =
      maxLevel >= 3 ? 'very_busy' : maxLevel === 2 ? 'busy' : maxLevel === 1 ? 'normal' : 'unknown';
    const detail =
      status === 'very_busy'
        ? '入境处实时：非常繁忙（预计 > 45 分钟）'
        : status === 'busy'
          ? '入境处实时：略繁忙（预计 30–45 分钟）'
          : status === 'normal'
            ? '入境处实时：正常畅通（预计 < 30 分钟）'
            : '入境处开放数据暂未更新';
    out.push({ name: label, status, detail });
  }
  return out;
}
