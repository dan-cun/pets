import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  PetExtraSchema,
  PetInputSchema,
  StandardCalcResultSchema,
  type PetInput,
  type StandardCalcResult,
} from "@baybridge/shared";
import { api } from "../lib/api";
import { setFieldValue } from "../lib/fields";
import { initNativeShell } from "../lib/nativeShell";
import { loadTC, TCContext, toHongKong } from "../lib/tc";
import { InputForm } from "../components/InputForm";
import { Drawer } from "../components/shared/Drawer";
import { petFields } from "../modules/pet/PetModule";
import { PanelBoundary } from "./面板边界";
import { RealRoom, CheckRoom } from "./实景小屋";
import { readDogAppearance } from "./狗狗外观";
import { usePreparationNotebook } from "./准备手账";
import { MATERIAL_FIELD_KEYS, materialCounts, downloadOfflineGuide, type PreparationStage } from "./准备模型";
import { NextTaskCard, RecordSummary, SuitcaseArt, PreparationBottomNav } from "./准备共用";
import { PreparationPlan } from "./分阶段准备";
import { MaterialsSuitcase, MaterialDetail } from "./材料行李箱";
import { DepartureCheck, CrossingMode, PendingMailbox } from "./过关与纪念";
import { JourneyIcon } from "./场景插画";
import { CompanionPortrait, JourneyKeepsakes, TravelSticker } from "./旅行手作";
import { PawPageTransition } from "./猫爪转场";
import { closeTopTravelDialog } from "./旅行相册";
import {
  ROUTES,
  loadSave,
  persistSave,
  readJourneyResult,
  saveJourneyResult,
  routeTitle,
  type PageId,
} from "./旅行存档";
import macauExample from "./offline/mainland-macau.json";
import hkExample from "./offline/mainland-hk.json";
import "./小屋样式.css";
import "./长场景样式.css";
import "./城市小屋样式.css";
import "./出发准备样式.css";
import "./旅行手账样式.css";
const Cabinet = lazy(() =>
  import("../pet-cabinet/PetCabinet").then((m) => ({ default: m.PetCabinet })),
);
const ActionCard = lazy(() =>
  import("../components/shared/ActionCardDrawer").then((m) => ({
    default: m.ActionCardDrawer,
  })),
);
const ChatAdvisor = lazy(() =>
  import("../components/shared/ChatAdvisorDrawer").then((m) => ({
    default: m.ChatAdvisorDrawer,
  })),
);
const DualIntel = lazy(() =>
  import("../components/shared/DualIntelPanel").then((m) => ({
    default: m.DualIntelPanel,
  })),
);
const GuideCheck = lazy(() =>
  import("./出行准备度").then((m) => ({ default: m.TravelReadiness })),
);
const Charts = lazy(() =>
  import("../components/shared/ResultCharts").then((m) => ({
    default: m.ChartsSection,
  })),
);
type Sheet =
  "profile" | "sources" | "guide" | "card" | "chat" | "cabinet" | "pending" | null;
const STATUS = {
  have: "已记录",
  missing: "待补充",
  expired: "已过期",
  pending: "待核实",
};
const PAGES: PageId[] = [
  "cover",
  "species",
  "route",
  "home",
  "travel",
  "customs",
  "landing",
  "materials",
  "assistant",
  "crossing",
  "blocked",
];
const EXAMPLES = [macauExample, hkExample];
function Panel({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="j-card">
      <div className="j-section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="journey-caption">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Loading() {
  return (
    <div className="j-card j-skeleton" role="status">
      正在打开…
    </div>
  );
}
export function PetJourney() {
  const pageContent = useRef<HTMLElement>(null);
  const [initial] = useState(loadSave);
  const [save, setSave] = useState(initial.save);
  const [page, setPage] = useState<PageId>(() => {
    const candidate = window.location.hash.slice(1) as PageId;
    if (!initial.save.configured) return ["species", "route", "blocked"].includes(candidate) ? candidate : "cover";
    if (initial.save.species === "other") return "blocked";
    return PAGES.includes(candidate) ? candidate : "home";
  });
  const [sheet, setSheet] = useState<Sheet>(null);
  const [preparationStage, setPreparationStage] = useState<PreparationStage>("profile");
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(null);
  const [profileFocus, setProfileFocus] = useState<string | null>(null);
  const [showIntel, setShowIntel] = useState(false);
  const [cached] = useState(readJourneyResult);
  const [record, setRecord] = useState<{
    inputKey: string;
    result: StandardCalcResult;
  } | null>(cached);
  const [resultMode, setResultMode] = useState<"live" | "cache" | "example">(
    cached ? "cache" : "live",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(
    initial.damaged
      ? "存档读不出来了，已打开新档案。你可以重新选择宠物和路线。"
      : "",
  );
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("bb.theme") === "night" ? "night" : "light";
    } catch {
      return "light";
    }
  });
  const [senior, setSenior] = useState(false);
  const [tc, setTc] = useState(false);
  const [tcBusy, setTcBusy] = useState(false);
  const [roundTrip, setRoundTrip] = useState(false);
  const [scan, setScan] = useState<string | null>(null);
  const [petHappy, setPetHappy] = useState(false);
  const [dogAppearance, setDogAppearance] = useState(readDogAppearance);
  const [retry, setRetry] = useState(0);
  const [showCharts, setShowCharts] = useState(false);
  const [preview, setPreview] = useState(false);
  const previewBackup = useRef<{
    save: typeof save;
    record: typeof record;
    mode: typeof resultMode;
  } | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;
  const sequence = useRef(0);
  const cabinetBack = useRef<() => boolean>(() => false);
  const backRef = useRef<() => boolean>(() => false);
  const species = save.species === "dog" ? "dog" : "cat";
  const input = save.input;
  const inputKey = JSON.stringify(input);
  const matching =
    save.configured &&
    save.species !== "other" &&
    save.species === input.species &&
    record?.inputKey === inputKey;
  const result = matching ? record.result : null;
  const extraParse = result
    ? PetExtraSchema.safeParse(result.extra?.pet)
    : null;
  const extra = extraParse?.success ? extraParse.data : null;
  const book = usePreparationNotebook(input, extra, !preview && !busy && Boolean(matching));
  const counts = materialCounts(extra);
  const outbound =
    input.route === "mainland-hk" || input.route === "mainland-macau";
  const t = (value: string) => (tc ? toHongKong(value) : value);
  function safePage(next: PageId): PageId {
    const current = saveRef.current;
    if (
      current.species === "other" &&
      !["cover", "species", "blocked"].includes(next)
    )
      return "blocked";
    if (
      !current.configured &&
      ["home", "travel", "customs", "landing", "materials", "assistant", "crossing"].includes(next)
    )
      return "route";
    return next;
  }
  function go(next: PageId, replace = false) {
    next = safePage(next);
    if (replace)
      window.history.replaceState({ journeyPage: next }, "", `#${next}`);
    else window.history.pushState({ journeyPage: next }, "", `#${next}`);
    setPage(next);
    setSheet(null);
    setSelectedMaterialId(null);
    window.scrollTo({ top: 0 });
  }
  function back() {
    if (closeTopTravelDialog()) return true;
    if (selectedMaterialId) { setSelectedMaterialId(null); return true; }
    if (sheet === "cabinet" && cabinetBack.current()) return true;
    if (sheet) {
      setSheet(null);
      return true;
    }
    if (page === "cover" || page === "home") return false;
    go(save.configured ? "home" : "cover", true);
    return true;
  }
  backRef.current = back;
  useEffect(() => {
    window.history.replaceState({ journeyPage: page }, "", "#" + page);
    const onNavigation = () => {
      const candidate = window.location.hash.slice(1) as PageId;
      setSheet(null);
      setSelectedMaterialId(null);
      setPage(
        safePage(
          PAGES.includes(candidate) ? candidate : saveRef.current.configured ? "home" : "cover",
        ),
      );
      window.scrollTo({ top: 0 });
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") backRef.current();
    };
    window.addEventListener("popstate", onNavigation);
    window.addEventListener("hashchange", onNavigation);
    window.addEventListener("keydown", onKey);
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void initNativeShell(() => backRef.current()).then((fn) => {
      if (cancelled) fn();
      else cleanup = fn;
    });
    return () => {
      cancelled = true;
      cleanup?.();
      window.removeEventListener("popstate", onNavigation);
      window.removeEventListener("hashchange", onNavigation);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  useEffect(() => {
    if (!preview && !persistSave(save))
      setNotice("当前浏览器无法保存存档，本次修改仅在当前页面保留。");
  }, [save, preview]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("journey-theme", true);
    document.documentElement.classList.toggle("senior-mode", senior);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "night" ? "#27231e" : "#fbf4e7");
    try {
      localStorage.setItem("bb.theme", theme);
    } catch {
      /* 页面主题仍可使用 */
    }
    return () => {
      document.documentElement.classList.remove("journey-theme");
    };
  }, [theme, senior]);
  useEffect(() => {
    const seq = ++sequence.current;
    if (preview || !save.configured || save.species === "other") {
      setBusy(false);
      return;
    }
    const valid = PetInputSchema.safeParse(input);
    if (!valid.success) {
      setBusy(false);
      setError("请检查数量、日期和档案字段，填写有效值后再测算。");
      return;
    }
    setBusy(true);
    const controller = new AbortController();
    let timeoutId: number | undefined;
    let timedOut = false;
    const timer = window.setTimeout(async () => {
      setBusy(true);
      setError("");
      timeoutId = window.setTimeout(() => { timedOut = true; controller.abort(); }, 20000);
      try {
        const response = await api.calculate(
          "pet",
          input,
          controller.signal,
        );
        const parsed = StandardCalcResultSchema.parse(response);
        if (seq !== sequence.current || controller.signal.aborted) return;
        const next = { inputKey, result: parsed };
        setRecord(next);
        saveJourneyResult(next);
        setResultMode("live");
      } catch (err) {
        if (seq === sequence.current && (!controller.signal.aborted || timedOut))
          setError(timedOut ? "测算连接超时，请检查网络后重新连接。" : err instanceof Error ? err.message : "暂时连不上测算服务");
      } finally {
        window.clearTimeout(timeoutId);
        if (seq === sequence.current && (!controller.signal.aborted || timedOut))
          setBusy(false);
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [inputKey, save.configured, save.species, retry, preview]);
  useEffect(() => {
    setScan(null);
    setRoundTrip(false);
  }, [input.route]);
  useEffect(() => {
    const timer = window.setTimeout(() => setPetHappy(false), 1500);
    return () => window.clearTimeout(timer);
  }, [petHappy]);
  function changeField(key: string, value: unknown) {
    setSave((current) => ({
      ...current,
      input: setFieldValue(
        current.input as unknown as Record<string, unknown>,
        key,
        value,
      ) as PetInput,
      updatedAt: new Date().toISOString(),
    }));
    setResultMode("cache");
    setScan(null);
  }
  function chooseSpecies(next: "cat" | "dog" | "other") {
    const nextSave = {
      ...save,
      species: next,
      configured: false,
      input: {
        ...save.input,
        species: next === "other" ? ("cat" as const) : next,
      },
      updatedAt: new Date().toISOString(),
    };
    saveRef.current = nextSave;
    setSave(nextSave);
    go(next === "other" ? "blocked" : "route");
  }
  function useExample(index: number) {
    if (!previewBackup.current)
      previewBackup.current = { save, record, mode: resultMode };
    setPreview(true);
    const example = EXAMPLES[index]!;
    const exampleInput = PetInputSchema.parse(example.input);
    const exampleResult = StandardCalcResultSchema.parse(example.result);
    sequence.current += 1;
    setSave((current) => ({
      ...current,
      name: exampleInput.species === "cat" ? "小橘" : "豆包",
      species: exampleInput.species,
      input: exampleInput,
      configured: true,
      updatedAt: new Date().toISOString(),
    }));
    setRecord({
      inputKey: JSON.stringify(exampleInput),
      result: exampleResult,
    });
    setResultMode("example");
    setError("");
    setPage("travel");
    window.history.pushState({ journeyPage: "travel" }, "", "#travel");
    setSheet(null);
    window.scrollTo({ top: 0 });
  }
  function leaveExample() {
    const backup = previewBackup.current;
    if (backup) {
      setSave(backup.save);
      setRecord(backup.record);
      setResultMode(backup.mode);
      saveRef.current = backup.save;
    }
    previewBackup.current = null;
    setPreview(false);
    setError("");
    go(backup?.save.configured ? "home" : "cover");
  }
  function openProfile() {
    if (preview) {
      setNotice("当前是预置示例，请先退出示例，再编辑自己的档案。");
      return;
    }
    setProfileFocus(null);
    setSelectedMaterialId(null);
    setSheet("profile");
  }
  function editMaterial(id: string) { openProfile(); setProfileFocus(id); }
  function openMaterial(id: string) { setSheet(null); setSelectedMaterialId(id); }
  function openSources(ids?: string[]) { setSelectedMaterialId(null); setSourceIds(ids ?? null); setSheet("sources"); }
  function showStage(stage: PreparationStage) { setPreparationStage(stage); go("travel"); }
  function openPending() { setSelectedMaterialId(null); book.acknowledgePolicy(); setSheet("pending"); }
  function toggleReturnTask(taskId: string) {
    if (preview) return;
    const id = input.route + ":" + species + ":" + taskId;
    setSave(current => ({ ...current, landingChecked: current.landingChecked.includes(id) ? current.landingChecked.filter(value => value !== id) : [...current.landingChecked, id] }));
  }
  async function toggleTC() {
    if (tc) {
      setTc(false);
      return;
    }
    setTcBusy(true);
    try {
      await loadTC();
      setTc(true);
    } catch {
      setNotice("繁体资源暂时不可用，请联网后再试。");
    } finally {
      setTcBusy(false);
    }
  }
  const warnings =
    extra?.materials.filter((item) => item.status !== "have").length ?? 0;
  const tone =
    extra?.feasibility.status === "blocked"
      ? "danger"
      : warnings > 0 || extra?.feasibility.status === "conditional"
        ? "amber"
        : "mint";
  const mood = busy
    ? "checking"
    : extra?.feasibility.status === "blocked" || extra?.feasibility.status === "conditional" || warnings > 0
      ? "alert"
      : extra?.feasibility.status === "feasible" && !extra.touchpoints.some(item => item.pending)
        ? "pass"
        : "idle";
  const subtitle =
    page === "home"
      ? "把准备的每一步，慢慢装进行李箱。"
      : page === "travel"
        ? "先看结论，再一起补齐出发条件。"
        : page === "customs"
          ? "逐项核对记录，出发前少一点遗漏。"
          : "小小行李箱，装下我们的下一站。";
  const pageTitles: Record<PageId, string> = {
    cover: "宠物行李箱",
    species: "谁和你一起出发？",
    route: "这次，想去哪里？",
    home: `${save.name}的小屋`,
    travel: "一起准备这趟旅行",
    customs: "出发前，检查一下",
    landing: outbound ? "回程与落地" : "入境与落地",
    materials: "收好这趟旅行的材料",
    assistant: "有问题，一起弄清楚",
    crossing: "过关模式",
    blocked: "先为它换个安排",
  };
  const evidenceButton = (ids?: string[]) => (
    <button
      className="j-text-button"
      onClick={() => {
        setSourceIds(ids ?? null);
        setSheet("sources");
      }}
    >
      <JourneyIcon name="book" size={16} />
      {t("查看依据")}
    </button>
  );
  const [sourceIds, setSourceIds] = useState<string[] | null>(null);
  const visibleSources = (extra?.policyRefs ?? []).filter(
    (ref) => !sourceIds || sourceIds.includes(ref.id),
  );
  const canAct = Boolean(result && resultMode === "live" && !busy && !error);
  const renderData = () => (
    <>
      {busy && (
        <p className="j-notice" role="status">
          {t("正在按当前档案重新测算…")}
        </p>
      )}
      {error && (
        <div className="j-notice amber" role="alert">
          <strong>{t("暂未更新测算")}</strong>
          <p>{t(error)}</p>
          <button
            className="j-text-button"
            onClick={() => setRetry((value) => value + 1)}
          >
            {t("重新连接")}
          </button>
        </div>
      )}
      {!matching && record && (
        <p className="j-notice amber">
          {t("档案已修改，旧结果不适用于当前输入。请等待测算，或联网后重试。")}
        </p>
      )}
      {result && resultMode !== "live" && (
        <p className="j-notice amber">
          {t(
            resultMode === "example"
              ? "预置示例 · 仅展示示例档案的规则结果"
              : "缓存结果 · 请联网重新测算",
          )}{" "}
          · {result.computedAt.slice(0, 10)}
          <br />
          {t("不代表当前政策已重新核验。")}
        </p>
      )}
      {!result && !busy && (
        <div className="j-card j-empty">
          <JourneyIcon name="travel" size={42} />
          <h2>{t("先完善档案，再看看能否出发")}</h2>
          <p>{t("你也可以查看下面的预置示例，了解完整准备流程。")}</p>
          <button className="j-button primary" onClick={openProfile}>
            {t("完善行程与材料")}
          </button>
          <button className="j-text-button" onClick={() => useExample(0)}>
            {t("查看澳门示例")}
          </button>
        </div>
      )}
    </>
  );
  return (
    <TCContext.Provider
      value={{ enabled: tc, toggle: () => void toggleTC(), t }}
    >
      <div className={`journey-app preparation-experience${page === "home" ? " scene-home" : ""}`}>
        <header className="j-header">
          <button
            className="j-brand"
            onClick={() => go(save.configured ? "home" : "cover")}
          >
            <span className="j-logo">
              <JourneyIcon name="travel" size={24} />
            </span>
            <span>
              {t("宠物行李箱")}
              <small>PET SUITCASE</small>
            </span>
          </button>
          <div className="j-settings">
            <button
              aria-label={t("切换繁简")}
              onClick={() => void toggleTC()}
              disabled={tcBusy}
              aria-pressed={tc}
            >
              {tc ? "简" : "繁"}
            </button>
            <button
              aria-label={t("适老大字")}
              onClick={() => setSenior((value) => !value)}
              aria-pressed={senior}
            >
              Aa
            </button>
            <button
              aria-label={t("切换夜间模式")}
              onClick={() =>
                setTheme((value) => (value === "light" ? "night" : "light"))
              }
              aria-pressed={theme === "night"}
            >
              <JourneyIcon
                name={theme === "night" ? "sun" : "moon"}
                size={19}
              />
            </button>
          </div>
        </header>
        <main className={`j-main j-page-${page}`} ref={pageContent}>
          {preview && (
            <div className="j-notice amber">
              {t("正在浏览预置示例，不会覆盖你的档案。 ")}
              <button className="j-text-button" onClick={leaveExample}>
                {t("退出示例，回到我的档案")}
              </button>
            </div>
          )}
          {notice && (
            <div className="j-notice amber" role="status">
              {t(notice)}
              <button className="j-text-button" onClick={() => setNotice("")}>
                {t("知道了")}
              </button>
            </div>
          )}
          {page !== "cover" && (
            <div className="j-breadcrumb">
              <button
                className="j-text-button"
                onClick={() => go(save.configured ? "home" : "cover")}
              >
                <JourneyIcon name="back" size={16} />
                {t(save.configured ? "回小屋" : "回到封面")}
              </button>
              <span>
                {page === "species" || page === "route"
                  ? t("为下一站做准备")
                  : t(routeTitle(input.route))}
              </span>
            </div>
          )}
          {page === "cover" ? (
            <section className="j-cover">
              <span className="j-eyebrow">A LITTLE HOME, A BIG JOURNEY</span>
              <h1>
                {t("带上毛孩子，")}
                <br />
                <em>{t("安心去下一站。")}</em>
              </h1>
              <p>
                {t("把芯片、疫苗和通关手续装进行李箱。")}
                <br />
                {t("先看看能不能走，再一起准备出发。")}
              </p>
              <div className="j-cover-art">
                <span className="j-floating-tag">
                  <JourneyIcon name="spark" size={17} />
                  {t("我们的旅行，从小屋开始")}
                </span>
                <div className="scrapbook-cover-scene" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}assets/rooms/room-macau.webp)` }}><div className="scrapbook-cover-pet"><CompanionPortrait species={species} appearance={dogAppearance} /></div>
                  <span className="scrapbook-cover-bag"><TravelSticker kind="suitcase" /></span><span className="scrapbook-cover-passport"><TravelSticker kind="passport" /></span>
                  <span className="scrapbook-cover-note">{t("下一站，和你一起")} ♡</span>
                </div>
              </div>
              <div className="j-cover-actions">
                <button
                  className="j-button primary large"
                  onClick={() => go("species")}
                >
                  {t("推门进入")}
                  <JourneyIcon name="arrow" size={20} />
                </button>
                {save.configured && (
                  <button className="j-button" onClick={() => go("home")}>
                    {t("回到小屋")}
                  </button>
                )}
              </div>
              <div className="j-cover-foot">
                <span>{t("不用登录")}</span>
                <span>{t("档案保存在本机")}</span>
                <span>{t("依据可以查看")}</span>
              </div>
              <div className="j-example-links">
                <span>{t("先逛逛：")}</span>
                <button onClick={() => useExample(0)}>{t("猫咪去澳门")}</button>
                <button onClick={() => useExample(1)}>{t("狗狗去香港")}</button>
              </div>
            </section>
          ) : (
            <>
              <div className="j-page-heading">
                <span className="j-eyebrow">
                  {page === "home"
                    ? "HOME SWEET HOME"
                    : page === "travel"
                      ? "OUR NEXT ADVENTURE"
                      : "ONE LITTLE STEP AT A TIME"}
                </span>
                <h1>{t(pageTitles[page])}</h1>
                <p>{t(subtitle)}</p>
              </div>
              {page === "species" && (
                <div className="j-onboarding">
                  <div className="j-step-label">
                    {t("01 选择旅伴")}
                    <span>—</span>
                    {t("02 选择路线")}
                  </div>
                  <div className="j-species-grid">
                    {(["cat", "dog"] as const).map((value) => (
                      <button
                        className="j-pet-option"
                        key={value}
                        onClick={() => chooseSpecies(value)}
                      >
                        <div className="j-pet-preview">
                          <CompanionPortrait species={value} appearance={dogAppearance} />
                          <span className="scrapbook-pet-label">{value === "cat" ? "CURIOUS LITTLE SOUL" : "YOUR LOYAL COMPANION"}</span>
                        </div>
                        <h2>{t(value === "cat" ? "猫咪" : "狗狗")}</h2>
                        <span>
                          {t(
                            value === "cat"
                              ? "好奇心也一起打包"
                              : "每一站都想陪着你",
                          )}
                          <JourneyIcon name="arrow" size={17} />
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    className="j-other-option"
                    onClick={() => chooseSpecies("other")}
                  >
                    <span>
                      <strong>{t("是其他小伙伴")}</strong>
                      <small>{t("先查看本工具的适用范围")}</small>
                    </span>
                    <JourneyIcon name="arrow" size={20} />
                  </button>
                  <label className="journey-field">
                    {t("怎么称呼它？（可选）")}
                    <input
                      className="input"
                      maxLength={12}
                      value={save.name === "毛孩子" ? "" : save.name}
                      onChange={(event) =>
                        setSave((current) => ({
                          ...current,
                          name: event.target.value || "毛孩子",
                        }))
                      }
                      placeholder={t("给旅伴留个名字")}
                    />
                  </label>
                </div>
              )}
              {page === "route" && (
                <div className="j-onboarding">
                  <div className="j-step-label">
                    {t("01 选择旅伴")}
                    <span>—</span>
                    {t("02 选择路线")}
                  </div>
                  <div className="j-route-grid">
                    {ROUTES.map((route) => (
                      <button
                        key={route.id}
                        className={`j-route-option ${input.route === route.id ? "selected" : ""}`}
                        aria-pressed={input.route === route.id}
                        onClick={() => changeField("route", route.id)}
                      >
                        <span
                          className={`j-tag ${route.id === "mainland-macau" ? "mint" : ""}`}
                        >
                          {t(route.tag)}
                        </span>
                        <h2>{t(route.title)}</h2>
                        <p>{t(route.subtitle)}</p>
                        <span className="j-radio">
                          {input.route === route.id && (
                            <JourneyIcon name="check" size={15} />
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="journey-caption">
                    {t(
                      "路线随时可以更换，档案会保留。入境内地方向按单程计算。",
                    )}
                  </p>
                  <button
                    className="j-button primary large"
                    onClick={() => {
                      saveRef.current = { ...save, configured: true };
                      setSave(saveRef.current);
                      go("home");
                    }}
                  >
                    {t("收好路线，进入小屋")}
                    <JourneyIcon name="arrow" size={20} />
                  </button>
                </div>
              )}
              {page === "blocked" && (
                <Panel title={t("这里暂时只核对猫和狗的跨境行程")}>
                  <div className="j-empty">
                    <JourneyIcon name="pet" size={60} />
                    <p>
                      {t(
                        "其他动物的准入、许可和运输要求不同，当前规则引擎尚未覆盖，不能为它生成可靠的通关结论。",
                      )}
                    </p>
                  </div>
                  <div className="journey-stack">
                    {[
                      "向目的地官方咨询物种准入",
                      "这次先安排可信的照护",
                      "确认运输要求后另做计划",
                    ].map((value) => (
                      <div className="j-notice" key={value}>
                        {t(value)}
                      </div>
                    ))}
                  </div>
                  <button
                    className="j-button primary"
                    onClick={() => go("species")}
                  >
                    {t("重新选择旅伴")}
                  </button>
                </Panel>
              )}
              {page === "home" && (
                <div className="prep-home">
                  <section className="prep-trip-header" aria-label={t("这趟旅行")}>
                    <div><span className="prep-kicker">{t("一起，把下一站准备好")}</span><h1>{t(save.name)}{t("的出发小屋")}</h1></div>
                    <div className="prep-trip-actions"><button onClick={() => go("route")}><JourneyIcon name="travel" size={16} />{t(routeTitle(input.route))}</button><button onClick={() => editMaterial("travel-date")}><JourneyIcon name="edit" size={16} />{input.travelDate || t("设置出发日期")}</button><button aria-label={t("编辑宠物档案")} onClick={openProfile}><JourneyIcon name="pet" size={17} /></button></div>
                  </section>
                  <div className="prep-dashboard">
                    <div className="prep-home-scene">
                      <RealRoom petName={save.name} route={routeTitle(input.route)} routeId={input.route} species={species} mood={mood}
                        happy={petHappy} onPet={() => setPetHappy(true)} dogAppearance={dogAppearance} onDogAppearanceChange={setDogAppearance}
                        onCabinet={() => setSheet("cabinet")} onProfile={openProfile}
                        onTravel={() => showStage("procedures")} onMaterials={() => go("materials")}
                        onCustoms={() => go("customs")} onPending={openPending} onRoute={() => go("route")}
                        progress={{ count: counts.have, total: counts.total, chip: extra?.materials.some(item => item.id === "chip-scan" && item.status === "have") ?? false, pending: extra?.pending.length ?? 0 }}
                        feedback={book.feedback} hideHeading
                        bubble={t(busy ? "让我帮你检查一下行李…" : extra?.feasibility.status === "blocked" ? "先别急，我们一起看看哪里要调整。" : "一步一步，把准备装好。")}
                      />
                    </div>
                    <aside className="prep-home-sidebar">
                      <NextTaskCard extra={extra} input={input} onMaterial={openMaterial} onStage={showStage} onEdit={() => editMaterial("travel-date")} />
                      <section className="prep-home-progress">
                        <SuitcaseArt count={counts.have} total={counts.total} chip={extra?.materials.some(item => item.id === "chip-scan" && item.status === "have") ?? false} active={book.feedback?.kind === "tag" || book.feedback?.kind === "file"} />
                        <RecordSummary extra={extra} compact />
                        <button className="j-text-button" onClick={() => go("materials")}>{t("打开材料行李箱")} ↗</button>
                      </section>
                      <div className="prep-button-row"><button className="j-button" onClick={() => showStage("profile")}>{t("分阶段准备")}</button><button className="j-button" onClick={() => go("customs")}>{t("出发检查")}</button></div>
                      {extra && book.notebook.lastPolicyVersion && book.notebook.lastPolicyVersion !== extra.asOf && <button className="j-notice amber" onClick={openPending}>{t("规则包版本有变化，请查看待核事项。")}</button>}
                    </aside>
                  </div>
                  <JourneyKeepsakes input={input} extra={extra} name={save.name} appearance={dogAppearance} book={book}
                    onMaterial={openMaterial} onProfile={openProfile} onDate={() => editMaterial("travel-date")} onRoute={() => go("route")} onCheck={() => go("customs")} />
                  {renderData()}
                </div>
              )}
              {["travel", "landing", "materials", "customs", "crossing", "assistant"].includes(page) && renderData()}
              {(page === "travel" || page === "landing") && extra && (
                <PreparationPlan stage={page === "landing" ? "return" : preparationStage} onStage={showStage}
                  extra={extra} input={input} name={save.name} book={book} onEdit={openProfile} onMaterial={openMaterial}
                  onMaterials={() => go("materials")} onCheck={() => go("customs")} onCrossing={() => go("crossing")} onEvidence={openSources}
                  landingChecked={save.landingChecked} onReturnToggle={toggleReturnTask}
                  references={<>
                    <details className="prep-paper-card" onToggle={event => setShowIntel(event.currentTarget.open)}><summary>{t("需要更多参考？核对官方口径与社区经验")}</summary>
                      {showIntel && <PanelBoundary><Suspense fallback={<Loading />}><DualIntel key={inputKey} scenario="pet" input={input as unknown as Record<string, unknown>} /></Suspense></PanelBoundary>}
                    </details>
                    <details className="prep-paper-card" onToggle={event => setShowCharts(event.currentTarget.open)}><summary>{t("费用与规划参考图表")}</summary>
                      <p>{t("已列明费用")}：HK$ {extra.cost?.totalHkd.toLocaleString() ?? "—"} · {t("其他费用未计入")}</p>
                      {showCharts && result && <PanelBoundary><Suspense fallback={<Loading />}><Charts result={result} /></Suspense></PanelBoundary>}
                      <p className="prep-muted">{t("规划分值不是通关概率或官方评级。")}</p>
                    </details>
                    <details className="prep-paper-card"><summary>{t("测算假设与边界")}</summary>{extra.assumptions.map(value => <p key={value}>{t(value)}</p>)}</details>
                  </>}
                />
              )}
              {page === "materials" && extra && <MaterialsSuitcase extra={extra} onMaterial={openMaterial} />}
              {page === "customs" && extra && <DepartureCheck extra={extra} input={input} name={save.name} route={routeTitle(input.route)}
                mood={mood} dogAppearance={dogAppearance} book={book} onMaterial={openMaterial} onCrossing={() => go("crossing")} onMaterials={() => go("materials")} />}
              {page === "crossing" && extra && <CrossingMode extra={extra} input={input} name={save.name} route={routeTitle(input.route)}
                book={book} onMaterial={openMaterial} onMaterials={() => go("materials")} onEvidence={openSources} onPending={openPending} />}
              {page === "assistant" && (
                <div className="journey-stack prep-assistant">
                  <NextTaskCard extra={extra} input={input} onMaterial={openMaterial} onStage={showStage} onEdit={() => editMaterial("travel-date")} />
                  <section className="prep-paper-card"><span className="prep-kicker">{t("把问题，一件一件弄清楚")}</span><h2>{t("这趟旅行的准备助手")}</h2>
                    <div className="scrapbook-assistant-letter"><TravelSticker kind="letter" /><p>{t("写下你的疑问，让准备多一点底气。")}</p><span aria-hidden="true">♡</span></div>
                    <p>{t("可带着当前路线、档案与测算结果继续提问，也可以核对网上看到的攻略。")}</p>
                    <div className="prep-button-row"><button className="j-button primary" disabled={!canAct} onClick={() => setSheet("chat")}><JourneyIcon name="chat" size={18} />{t("带着档案问助手")}</button><button className="j-button" onClick={() => setSheet("guide")}>{t("聊聊出行准备")}</button></div>
                    {!canAct && <p className="j-notice amber">{t("AI 追问需要当前档案的在线测算结果。离线时仍可查看清单、依据和已保存的个人记录。")}</p>}
                  </section>
                  <section className="prep-paper-card"><h2>{t("把重要信息带在身边")}</h2><div className="prep-button-row">
                    <button className="j-button" disabled={!extra} onClick={() => { if (extra) downloadOfflineGuide(extra, input, save.name, routeTitle(input.route)); }}>{t("保存离线行动卡")}</button>
                    <button className="j-button" disabled={!canAct} onClick={() => setSheet("card")}>{t("生成个性化行动卡")}</button>
                    <button className="j-button" onClick={openPending}>{t("官方联系方式与待核事项")}</button>
                    <button className="j-button" onClick={() => openSources()}>{t("查看政策依据")}</button>
                  </div></section>
                </div>
              )}
            </>
          )}
          {book.saveError && <p className="j-notice amber" role="status">{t("准备手账暂时无法保存，本次操作仍在当前页面保留。")}</p>}
          <footer className="j-footer">
            <JourneyIcon name="pet" size={20} />
            <p>{t("每次出发，都为它多准备一点。")}</p>
            <small>
              {t("测算仅作规划参考，政策与现场检疫以官方为准。")}
              {extra && ` ${t("依据日期")} ${extra.asOf}`}
            </small>
          </footer>
        </main>
        <PawPageTransition pageKey={page + (page === "travel" ? ":" + preparationStage : "")} content={pageContent} />
        {save.configured && !["cover", "species", "route", "blocked"].includes(page) && <PreparationBottomNav page={page} onPage={go} />}
        {selectedMaterialId && extra && extra.materials.some(item => item.id === selectedMaterialId) && <MaterialDetail key={selectedMaterialId}
          item={extra.materials.find(item => item.id === selectedMaterialId)!} extra={extra} input={input} book={book}
          onClose={() => setSelectedMaterialId(null)} onEdit={() => editMaterial(selectedMaterialId)} onEvidence={openSources} />}
        {sheet === "pending" && <PendingMailbox extra={extra} onClose={() => setSheet(null)} onEvidence={openSources} />}
        {sheet === "profile" && (
          <Drawer
            open
            title={profileFocus ? "补充这一步的旅行资料" : "收好这趟旅行的资料"}
            subtitle={t("修改后自动测算；档案保存在本机。")}
            onClose={() => setSheet(null)}
          >
            <label className="journey-field">
              {t("宠物名字")}
              <input
                className="input"
                maxLength={12}
                value={save.name}
                onChange={(event) =>
                  setSave((current) => ({
                    ...current,
                    name: event.target.value || "毛孩子",
                  }))
                }
              />
            </label>
            {profileFocus && <button className="j-text-button" onClick={() => setProfileFocus(null)}>{t("查看全部旅行资料")} ↗</button>}
            <InputForm
              fields={petFields
                .filter(
                  (field) => field.key !== "species" && field.key !== "route" && (!profileFocus || !MATERIAL_FIELD_KEYS[profileFocus] || MATERIAL_FIELD_KEYS[profileFocus]!.includes(field.key)),
                )
                .map((field) =>
                  field.key === "purpose" && field.type === "select"
                    ? {
                        ...field,
                        options: [
                          {
                            value: "trip",
                            label: "短途旅行（计划不超过 30 天）",
                          },
                          { value: "relocate", label: "移居 / 长住" },
                        ],
                      }
                    : field,
                )}
              values={input as unknown as Record<string, unknown>}
              onChange={changeField}
            />
            <p className="j-notice">
              {t(
                "当前跨境表单是一组同行宠物的共同资料。多宠信息不同，请分别核对；日常档案柜暂不自动同步跨境字段。",
              )}
            </p>
            <button
              className="j-button primary full"
              onClick={() => setSheet(null)}
            >
              {t("收好资料")}
            </button>
          </Drawer>
        )}
        {sheet === "sources" && (
          <Drawer
            open
            title="这次测算的政策依据"
            onClose={() => setSheet(null)}
          >
            <p className="j-notice">
              {t(
                "A / B / C 为本地政策包的证据等级；未注明生效日期的条目会如实显示。",
              )}
            </p>
            {!visibleSources.length && (
              <p className="j-notice amber">
                {t("暂无可展示的引用，请完成测算或连接已更新的服务端。")}
              </p>
            )}
            <div className="journey-stack">
              {visibleSources.map((ref) => (
                <article className="j-card" key={ref.id}>
                  <div className="j-chip-row">
                    <span
                      className={`j-tag ${ref.status === "pending" ? "amber" : "mint"}`}
                    >
                      {t(ref.status === "pending" ? "待核" : "政策包已收录")}
                    </span>
                    <span className="j-tag">
                      {t("证据等级")} {ref.authorityLevel ?? t("未注明")}
                    </span>
                  </div>
                  <h2>{t(ref.title)}</h2>
                  <p>
                    {t("生效日期")}：{ref.effectiveFrom ?? t("未注明")}
                  </p>
                  {ref.sources.length === 0 && (
                    <p>{t("暂无链接，请联系办理机构确认。")}</p>
                  )}
                  {ref.sources.map((source) => (
                    <a
                      className="j-source-link"
                      key={source.url}
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t(source.name)} ↗
                    </a>
                  ))}
                </article>
              ))}
            </div>
          </Drawer>
        )}
        <PanelBoundary key={sheet}>
          <Suspense fallback={<Loading />}>
            {sheet === "cabinet" && (
              <Cabinet
                onClose={() => setSheet(null)}
                registerBack={(handler) => {
                  cabinetBack.current = handler;
                }}
              />
            )}
            {sheet === "guide" && (
              <GuideCheck
                key={inputKey}
                input={input}
                onClose={() => setSheet(null)}
              />
            )}
            {sheet === "card" && canAct && (
              <ActionCard
                open
                onClose={() => setSheet(null)}
                scenario="pet"
                input={input as unknown as Record<string, unknown>}
                calcResult={result}
              />
            )}
            {sheet === "chat" && canAct && (
              <ChatAdvisor
                open
                onClose={() => setSheet(null)}
                scenario="pet"
                contextSummary={JSON.stringify({
                  route: input.route,
                  input,
                  verdict: result?.verdict,
                  pet: extra,
                })}
                alerts={result?.alerts}
              />
            )}
          </Suspense>
        </PanelBoundary>
      </div>
    </TCContext.Provider>
  );
}
