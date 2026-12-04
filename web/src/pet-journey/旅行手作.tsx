import type { PetExtra, PetInput } from "@baybridge/shared";
import { useTC } from "../lib/tc";
import { PetFigure } from "./场景插画";
import { dogArtwork, type DogAppearanceId } from "./狗狗外观";
import { materialCounts } from "./准备模型";
import { routeTitle } from "./旅行存档";
import type { PreparationBook } from "./准备手账";
import { useCatAppearance } from "./猫咪外观";

export type StickerKind = "passport" | "calendar" | "letter" | "camera" | "health" | "suitcase" | "home" | "paw";
/** 本项目原创 SVG 贴纸，参考旅行文具的材质与结构，不依赖第三方包内图像。 */
export function TravelSticker({ kind, className = "" }: { kind: StickerKind; className?: string }) {
  return <svg className={"travel-sticker " + className} viewBox="0 0 80 80" aria-hidden="true" fill="none">
    <g stroke="#655247" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {kind === "passport" ? <><rect x="17" y="10" width="46" height="59" rx="7" fill="#a9c6ac" /><path d="M23 10v59M32 20h22M36 59h15" /><circle cx="43" cy="39" r="12" fill="#e7ecd3" /><path d="M31 39h24M43 27c-8 7-8 17 0 24 8-7 8-17 0-24Z" /><path d="m59 13 7-3 5 13-7 3" fill="#eebd79" /></> :
      kind === "calendar" ? <><rect x="13" y="18" width="54" height="49" rx="7" fill="#fff6df" /><path d="M13 32h54V25a7 7 0 0 0-7-7H20a7 7 0 0 0-7 7Z" fill="#eaaa9c" /><path d="M26 12v12M54 12v12M25 43h5M39 43h5M53 43h2M25 55h5" /><path d="m39 55 5 5 10-12" stroke="#6b8c72" strokeWidth="4" /></> :
      kind === "letter" ? <><rect x="10" y="23" width="60" height="43" rx="6" fill="#edd6a8" /><path d="m12 62 21-19M68 62 47 43M11 26l29 23 29-23" /><rect x="46" y="12" width="19" height="24" rx="2" fill="#c5d8cf" transform="rotate(10 46 12)" /><path d="m52 22 3 3 5-6" /></> :
      kind === "camera" ? <><path d="m25 23 4-9h22l4 9" fill="#e9af82" /><rect x="10" y="23" width="60" height="42" rx="9" fill="#c7c3df" /><circle cx="40" cy="44" r="16" fill="#fff5db" /><circle cx="40" cy="44" r="10" fill="#8eaea9" /><path d="m36 40 3-3" stroke="#fff9ec" strokeWidth="3" /><rect x="58" y="29" width="6" height="5" rx="1" fill="#fff3d5" /></> :
      kind === "health" ? <><path d="M21 12h30l12 13v43H21Z" fill="#f6e1bf" /><path d="M51 12v14h12M29 52h25M29 59h17" /><circle cx="39" cy="37" r="11" fill="#bbd4b1" /><path d="M39 31v12M33 37h12" stroke="#5b7c60" strokeWidth="3" /><path d="m16 17-4 5v42h5" /></> :
      kind === "suitcase" ? <><path d="M29 23v-9h22v9" /><rect x="11" y="24" width="58" height="42" rx="9" fill="#e9ad70" /><path d="M23 25v40M57 25v40M11 44h58M23 69v2M57 69v2" /><rect x="32" y="37" width="16" height="14" rx="3" fill="#fcf0ce" /><path d="m37 43 3 3 4-5" /></> :
      kind === "home" ? <><path d="m10 36 30-24 30 24" strokeWidth="4" /><path d="M17 32v35h46V32L40 16Z" fill="#eec1a4" /><path d="M33 67V46h15v21" fill="#b1c6a8" /><rect x="23" y="36" width="9" height="9" rx="2" fill="#ffedbd" /><path d="M56 26V15h7v17" /></> :
      <><ellipse cx="39" cy="49" rx="19" ry="15" fill="#e7ac8d" transform="rotate(-9 39 49)" />{[[18,33,-25],[32,23,-10],[48,24,10],[61,36,28]].map(([cx,cy,angle]) => <ellipse key={cx} cx={cx} cy={cy} rx="7" ry="10" fill="#e7ac8d" transform={`rotate(${angle} ${cx} ${cy})`} />)}</>}
    </g>
    <path d="m7 11 2-5 2 5 5 2-5 2-2 5-2-5-5-2ZM69 69l2-4 2 4 4 2-4 2-2 4-2-4-4-2Z" fill="#dca953" />
  </svg>;
}

export function CompanionPortrait({ species, appearance = "shiba" }: { species: "cat" | "dog"; appearance?: DogAppearanceId }) {
  const { t } = useTC();
  const skin = useCatAppearance();
  return <img src={species === "dog" ? dogArtwork(appearance, "idle").source : import.meta.env.BASE_URL + "assets/cats/" + skin + "/portrait.webp"}
    width={300} height={300} draggable={false} alt={t(species === "dog" ? "狗狗旅伴" : "猫咪旅伴")} />;
}

export function JourneyKeepsakes({ input, extra, name, appearance, book, onMaterial, onProfile, onDate, onRoute, onCheck }: {
  input: PetInput; extra: PetExtra | null; name: string; appearance: DogAppearanceId; book: PreparationBook;
  onMaterial: (id: string) => void; onProfile: () => void; onDate: () => void; onRoute: () => void; onCheck: () => void;
}) {
  const { t } = useTC();
  const counts = materialCounts(extra);
  const allChecked = Boolean(extra?.materials.length && extra.materials.every(item => book.isChecked(item)));
  const stamps = [
    { id: "profile", title: "认识你啦", kind: "paw" as const, ready: name !== "毛孩子" && Boolean(name.trim()), detail: "为旅伴记下名字", action: onProfile },
    { id: "chip-scan", title: "小小名牌", kind: "passport" as const, ready: extra?.materials.some(item => item.id === "chip-scan" && item.status === "have"), detail: "收好芯片记录", action: () => onMaterial("chip-scan") },
    { id: "rabies-record", title: "健康便签", kind: "health" as const, ready: extra?.materials.some(item => item.id === "rabies-record" && item.status === "have"), detail: "收好狂犬疫苗记录", action: () => onMaterial("rabies-record") },
    { id: "check", title: "认真准备", kind: "suitcase" as const, ready: allChecked, detail: "完成本次个人核对", action: onCheck },
  ];
  const cities = routeTitle(input.route).split(" → ");
  return <section className="scrapbook-board" aria-label={t("旅行手账与准备印章")}>
    <div className="scrapbook-board-title"><div><span className="prep-kicker">OUR LITTLE TRAVEL JOURNAL</span><h2>{t("把出发前的小进展，收藏起来")}</h2></div><TravelSticker kind="letter" /></div>
    <div className="scrapbook-keepsakes">
      <button className="scrapbook-polaroid" onClick={onProfile} aria-label={t("旅伴照片 · 编辑宠物档案")}>
        <span className="scrapbook-tape" aria-hidden="true" /><span className="scrapbook-portrait"><PetFigure species={input.species} dogAppearance={appearance} /></span>
        <strong>{t(name)}</strong><small>{t("我的专属小旅伴")} ♡</small>
      </button>
      <div className="scrapbook-ticket"><div className="scrapbook-ticket-top"><span>TRAVEL TOGETHER</span><span>01 / PET SUITCASE</span></div>
        <button className="scrapbook-ticket-route" onClick={onRoute} aria-label={t("旅行票夹 · 更换路线")}><strong>{t(cities[0] || "出发地")}</strong><span aria-hidden="true">··· ♡ ···</span><strong>{t(cities[1] || "下一站")}</strong></button>
        <div className="scrapbook-ticket-bottom"><button onClick={onDate}><small>{t("计划出发")}</small><strong>{input.travelDate || t("选一个好日子")} ↗</strong></button><span className="scrapbook-barcode" aria-hidden="true" /></div>
        <p>{t("这是旅行计划票夹，非交通或通关凭证。")}</p>
      </div>
    </div>
    <div className="scrapbook-stamp-heading"><h3>{t("我们的准备印章")}</h3><span>{counts.have} {t("项资料已记录")}</span></div>
    <div className="scrapbook-stamps">{stamps.map(stamp => <button key={stamp.id} className={"scrapbook-stamp " + (stamp.ready ? "collected" : "waiting")} onClick={stamp.action}
      aria-label={t(stamp.title) + " · " + t(stamp.ready ? "已点亮" : stamp.detail)}>
      <span className="scrapbook-stamp-art"><TravelSticker kind={stamp.kind} />{stamp.ready && <span className="scrapbook-stamp-check" aria-hidden="true">✓</span>}</span>
      <strong>{t(stamp.title)}</strong><small>{t(stamp.ready ? "已点亮 · 查看记录" : stamp.detail)}</small>
    </button>)}</div>
    <p className="scrapbook-caption">{t("每份记录都值得纪念。印章只记录准备进展，仍需核验原件与官方要求。")}</p>
  </section>;
}
