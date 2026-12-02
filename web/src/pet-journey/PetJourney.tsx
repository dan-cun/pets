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
import { RealRoom } from "./实景小屋";
import { SceneArt, JourneyIcon } from "./场景插画";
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
  import("./攻略体检").then((m) => ({ default: m.GuideCheck })),
);
const Charts = lazy(() =>
  import("../components/shared/ResultCharts").then((m) => ({
    default: m.ChartsSection,
  })),
);
type Sheet =
  "profile" | "sources" | "guide" | "card" | "chat" | "cabinet" | null;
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
  const [initial] = useState(loadSave);
  const [save, setSave] = useState(initial.save);
  const [page, setPage] = useState<PageId>("cover");
  const [sheet, setSheet] = useState<Sheet>(null);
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
      ["home", "travel", "customs", "landing"].includes(next)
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
    window.scrollTo({ top: 0 });
  }
  function back() {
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
    window.history.replaceState({ journeyPage: "cover" }, "", "#cover");
    const onPop = (event: PopStateEvent) => {
      setSheet(null);
      setPage(
        safePage(
          PAGES.includes(event.state?.journeyPage)
            ? event.state.journeyPage
            : "cover",
        ),
      );
      window.scrollTo({ top: 0 });
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") backRef.current();
    };
    window.addEventListener("popstate", onPop);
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
      window.removeEventListener("popstate", onPop);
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
    setSheet("profile");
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
    : petHappy
      ? "pass"
      : extra?.feasibility.status === "blocked"
        ? "alert"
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
      <div className="journey-app">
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
        <main className={`j-main j-page-${page}`}>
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
                <SceneArt species={species} variant="cover" />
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
                          <SceneArt species={value} />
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
                <>
                  <button className="j-route-pill" onClick={() => go("route")}>
                    <span className="j-dot" />
                    {t(routeTitle(input.route))}
                    <span>{t("换一条路线")} ↗</span>
                  </button>
                  <RealRoom
                    species={species}
                    mood={mood}
                    happy={petHappy}
                    onPet={() => setPetHappy(true)}
                    onCabinet={() => setSheet("cabinet")}
                    onTravel={() => go("travel")}
                    onCustoms={() => go("customs")}
                    bubble={t(
                      busy
                        ? "让我帮你检查一下行李…"
                        : extra?.feasibility.status === "blocked"
                          ? "先别急，我们一起看看哪里要调整。"
                          : warnings > 0
                            ? `还有 ${warnings} 项记录需要补充或确认。`
                            : "下一站想去哪里？我已经准备好陪你啦。",
                    )}
                  />
                  <div className="j-home-bottom">
                    <span>
                      <JourneyIcon name="spark" size={18} />
                      {t("小屋里的每一步，都在为出发做准备。")}
                    </span>
                    <button
                      className="j-text-button"
                      onClick={() => {
                        setSourceIds(null);
                        setSheet("sources");
                      }}
                    >
                      <JourneyIcon name="book" size={17} />
                      {t("政策依据")}
                    </button>
                  </div>
                  {renderData()}
                </>
              )}
              {(page === "travel" ||
                page === "customs" ||
                page === "landing") && (
                <>
                  {renderData()}
                  {extra && (
                    <>
                      <div className={`j-verdict ${tone}`} aria-live="polite">
                        <span className="j-verdict-icon">
                          <JourneyIcon
                            name={
                              tone === "danger"
                                ? "close"
                                : tone === "mint"
                                  ? "check"
                                  : "book"
                            }
                            size={27}
                          />
                        </span>
                        <div>
                          <span className="j-eyebrow">
                            {t(
                              resultMode === "live"
                                ? "当前档案的规则测算"
                                : "留存的规则测算",
                            )}
                          </span>
                          <h2>
                            {t(
                              extra.feasibility.status === "blocked"
                                ? "这趟行程，需要换个安排"
                                : warnings > 0
                                  ? "先补齐记录，再确认出发"
                                  : "时间条件满足，继续核对手续",
                            )}
                          </h2>
                          <p>{t(result!.verdict.headline)}</p>
                          {warnings > 0 && (
                            <p>
                              {t(
                                `仍有 ${warnings} 项材料待补充或确认，不能视为手续齐全。`,
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                      {page === "travel" && (
                        <div className="journey-stack">
                          <div className="j-travel-tools">
                            <button
                              className="j-button primary"
                              onClick={openProfile}
                            >
                              <JourneyIcon name="edit" size={18} />
                              {t("完善行程与材料")}
                            </button>
                            <button
                              className="j-button"
                              onClick={() => go("route")}
                            >
                              {t("更换路线")}
                            </button>
                          </div>
                          <div className="j-summary-grid">
                            <div>
                              <span>{t("时间线参考起点")}</span>
                              <strong>{extra.feasibility.earliestDate}</strong>
                            </div>
                            <div>
                              <span>{t("材料记录")}</span>
                              <strong>
                                {
                                  extra.materials.filter(
                                    (item) => item.status === "have",
                                  ).length
                                }
                                <small>
                                  {" "}
                                  / {extra.materials.length} {t("项")}
                                </small>
                              </strong>
                            </div>
                            <div>
                              <span>{t("已计价项目")}</span>
                              <strong>
                                HK$
                                {extra.cost?.totalHkd.toLocaleString() ?? "—"}
                              </strong>
                              <small>{t("其他费用未计入")}</small>
                            </div>
                          </div>
                          <Panel
                            title={t(
                              outbound
                                ? "把每道手续，排进日程"
                                : "入境手续，一步一步来",
                            )}
                            subtitle={t(
                              `这条路线有 ${extra.touchpoints.length} 个手续节点`,
                            )}
                            action={evidenceButton()}
                          >
                            <ol className="j-timeline">
                              {extra.touchpoints.map((step, index) => (
                                <li key={step.seq}>
                                  <span className="j-timeline-number">
                                    {String(index + 1).padStart(2, "0")}
                                  </span>
                                  <details>
                                    <summary>
                                      {t(step.title)}
                                      <span>＋</span>
                                    </summary>
                                    <p>{t(step.place)}</p>
                                    <p>
                                      {step.window
                                        ? `${step.window.from} — ${step.window.to}`
                                        : t("日期窗口请向办理机构确认")}
                                    </p>
                                    <div className="j-chip-row">
                                      {step.docs.map((doc) => (
                                        <span className="j-tag" key={doc}>
                                          {t(doc)}
                                        </span>
                                      ))}
                                    </div>
                                    {step.pending && (
                                      <p className="j-notice amber">
                                        {t(
                                          "这一步仍有待核要求，请先联系官方确认。",
                                        )}
                                      </p>
                                    )}
                                    {evidenceButton(step.policyIds)}
                                  </details>
                                </li>
                              ))}
                            </ol>
                            <button
                              className="j-button full"
                              onClick={() => go("landing")}
                            >
                              {t(
                                outbound
                                  ? "继续：回程与落地"
                                  : "继续：入境与落地",
                              )}
                              <JourneyIcon name="arrow" size={18} />
                            </button>
                          </Panel>
                          <Panel
                            title={t("材料清单")}
                            subtitle={t(
                              "“已记录”表示档案中有信息，仍需核对正本与现场要求。",
                            )}
                          >
                            <div className="j-material-list">
                              {extra.materials.map((item) => (
                                <div key={item.id}>
                                  <span
                                    className={`j-material-dot ${item.status}`}
                                  />
                                  <div>
                                    <strong>{t(item.label)}</strong>
                                    <p>{t(item.note ?? "")}</p>
                                    {item.due && (
                                      <small>
                                        {t("日期参考")} · {item.due}
                                      </small>
                                    )}
                                  </div>
                                  <span
                                    className={`j-tag ${item.status === "have" ? "mint" : "amber"}`}
                                  >
                                    {t(STATUS[item.status])}
                                  </span>
                                </div>
                              ))}
                            </div>
                            <button
                              className="j-text-button"
                              onClick={() => go("customs")}
                            >
                              {t("去做一次出发检查")} ↗
                            </button>
                          </Panel>
                          {extra.redlines.length > 0 && (
                            <Panel title={t("先处理这些风险")}>
                              <div className="journey-stack">
                                {extra.redlines.map((line) => (
                                  <article
                                    className={`j-notice ${line.severity === "danger" ? "danger" : "amber"}`}
                                    key={line.code}
                                  >
                                    <strong>{t(line.title)}</strong>
                                    <p>{t(line.detail)}</p>
                                    {evidenceButton(line.policyIds)}
                                  </article>
                                ))}
                              </div>
                            </Panel>
                          )}
                          {extra.pending.length > 0 && (
                            <Panel title={t("还有这些，需要问问官方")}>
                              <div className="journey-stack">
                                {extra.pending.map((item) => (
                                  <div className="j-hotline" key={item.topic}>
                                    <div>
                                      <span className="j-tag amber">
                                        {t("待核")}
                                      </span>
                                      <p>{t(item.topic)}</p>
                                    </div>
                                    <a
                                      href={`tel:${item.hotline.replace(/[^\d+]/g, "")}`}
                                    >
                                      {t(item.hotline)}
                                    </a>
                                  </div>
                                ))}
                              </div>
                            </Panel>
                          )}
                          <Panel
                            title={t("跨境档案小卡")}
                            action={
                              <button
                                className="j-text-button"
                                onClick={openProfile}
                              >
                                {t("编辑资料")}
                              </button>
                            }
                          >
                            <div className="j-profile-summary">
                              <JourneyIcon name="pet" size={40} />
                              <div>
                                <strong>
                                  {t(save.name)} ·{" "}
                                  {t(species === "cat" ? "猫咪" : "狗狗")} ·{" "}
                                  {input.petCount} {t("只")}
                                </strong>
                                <p>
                                  {t("芯片")} {input.chip.id || t("尚未填写")}
                                  <br />
                                  {t("最近狂犬疫苗")}{" "}
                                  {input.rabies.latestShotOn || t("尚未填写")}
                                </p>
                              </div>
                            </div>
                          </Panel>
                          {!outbound && (
                            <Panel title={t("之后还要返回港澳吗？")}>
                              <label className="j-check">
                                <input
                                  type="checkbox"
                                  checked={roundTrip}
                                  onChange={(event) =>
                                    setRoundTrip(event.target.checked)
                                  }
                                />
                                {t("行程结束后返回出发地")}
                              </label>
                              {roundTrip && (
                                <div
                                  className={`j-notice ${input.route === "hk-mainland" ? "danger" : "amber"}`}
                                >
                                  <strong>
                                    {t(
                                      input.route === "hk-mainland"
                                        ? "返港要重新核对香港入口要求"
                                        : "返澳要求仍待核实",
                                    )}
                                  </strong>
                                  <p>
                                    {t(
                                      input.route === "hk-mainland"
                                        ? "当前结果只覆盖香港→内地单程，不包含回港检疫、等待与许可。请切换内地→香港路线另算，并联系官方确认返港适用条件。"
                                        : "当前结果只覆盖澳门→内地单程，返澳准照与检疫要求请致电澳门市政署确认。",
                                    )}
                                  </p>
                                  <button
                                    className="j-text-button"
                                    onClick={() => go("route")}
                                  >
                                    {t("重新选择路线")} ↗
                                  </button>
                                </div>
                              )}
                            </Panel>
                          )}
                          <Panel
                            title={t("官方口径 × 社区经验")}
                            subtitle={t(
                              "核对政策，也看看真实准备中容易遗漏的事。",
                            )}
                          >
                            <PanelBoundary>
                              <Suspense fallback={<Loading />}>
                                <DualIntel
                                  key={inputKey}
                                  scenario="pet"
                                  input={
                                    input as unknown as Record<string, unknown>
                                  }
                                />
                              </Suspense>
                            </PanelBoundary>
                          </Panel>
                          <div className="j-action-row">
                            <button
                              className="j-button primary"
                              disabled={!canAct}
                              onClick={() => setSheet("card")}
                            >
                              <JourneyIcon name="share" size={18} />
                              {t("生成行动卡")}
                            </button>
                            <button
                              className="j-button"
                              disabled={!canAct}
                              onClick={() => setSheet("chat")}
                            >
                              <JourneyIcon name="chat" size={18} />
                              {t("问问助手")}
                            </button>
                            <button
                              className="j-button"
                              onClick={() => setSheet("guide")}
                            >
                              <JourneyIcon name="book" size={18} />
                              {t("体检一篇攻略")}
                            </button>
                          </div>
                          {!canAct && (
                            <p className="journey-caption">
                              {t(
                                "行动卡与追问需要先取得当前档案的在线测算结果。",
                              )}
                            </p>
                          )}
                          <details
                            className="j-card"
                            onToggle={(event) =>
                              setShowCharts(event.currentTarget.open)
                            }
                          >
                            <summary>{t("展开费用与规划参考图表")}</summary>
                            {showCharts && (
                              <PanelBoundary>
                                <Suspense fallback={<Loading />}>
                                  <Charts result={result!} />
                                </Suspense>
                              </PanelBoundary>
                            )}
                            <p className="journey-caption">
                              {t(
                                "雷达图为规划参考分值，不能作为通关概率或官方评级。",
                              )}
                            </p>
                          </details>
                          <details className="j-card">
                            <summary>{t("测算采用的假设与边界")}</summary>
                            {extra.assumptions.map((value) => (
                              <p key={value}>{t(value)}</p>
                            ))}
                          </details>
                        </div>
                      )}
                      {page === "customs" && (
                        <div className="journey-stack">
                          <p className="j-notice">
                            {t(
                              "这是档案记录核对，不是证件识别或海关预审。点击材料查看缺项和提醒。",
                            )}
                          </p>
                          <div className="j-customs-gate">
                            <JourneyIcon name="customs" size={62} />
                            <h2>{t("把每一件准备，都确认一遍")}</h2>
                            <span className="j-tag">
                              {t("现场仍需核验原件")}
                            </span>
                          </div>
                          <div className="j-scan-grid">
                            {extra.materials.map((item) => (
                              <button
                                className={`j-scan-card ${scan === item.id ? "active" : ""}`}
                                key={item.id}
                                onClick={() => setScan(item.id)}
                              >
                                <JourneyIcon
                                  name={
                                    item.status === "have" ? "check" : "book"
                                  }
                                  size={26}
                                />
                                <strong>{t(item.label)}</strong>
                                <span
                                  className={`j-tag ${item.status === "have" ? "mint" : "amber"}`}
                                >
                                  {t(STATUS[item.status])}
                                </span>
                              </button>
                            ))}
                          </div>
                          {scan && (
                            <article className="j-card" aria-live="polite">
                              <h2>
                                {t(
                                  extra.materials.find(
                                    (item) => item.id === scan,
                                  )?.label ?? "",
                                )}
                              </h2>
                              <p>
                                {t(
                                  extra.materials.find(
                                    (item) => item.id === scan,
                                  )?.note ?? "请核对正本与现场要求。",
                                )}
                              </p>
                              <button
                                className="j-button primary"
                                onClick={openProfile}
                              >
                                {t("补充档案")}
                              </button>
                            </article>
                          )}
                          <button
                            className="j-button full"
                            onClick={() => go("travel")}
                          >
                            {t("回到完整旅行清单")}
                            <JourneyIcon name="arrow" size={18} />
                          </button>
                        </div>
                      )}
                      {page === "landing" && (
                        <div className="journey-stack">
                          <Panel
                            title={t(
                              outbound
                                ? "回程的手续，也提前留好时间"
                                : "最后两步，核对后再出发",
                            )}
                          >
                            <div className="journey-stack">
                              {extra.touchpoints
                                .slice(outbound ? -2 : 0)
                                .map((item) => (
                                  <article className="j-notice" key={item.seq}>
                                    <strong>{t(item.title)}</strong>
                                    <p>{t(item.docs.join(" · "))}</p>
                                    <p>{t(item.place)}</p>
                                    {evidenceButton(item.policyIds)}
                                  </article>
                                ))}
                            </div>
                            <p className="j-notice amber">
                              {t(
                                "回程日期未单独建模，回程证书窗口请按实际返回日期另行确认。",
                              )}
                            </p>
                          </Panel>
                          <Panel
                            title={t("落地后的小清单")}
                            subtitle={t(
                              "以下是个人准备提醒，具体准入、登记与交通要求请咨询目的地官方。",
                            )}
                          >
                            <div className="journey-stack">
                              {[
                                {
                                  id: "stay",
                                  text: "确认住宿允许携宠，准备宠物安置空间",
                                },
                                {
                                  id: "records",
                                  text: "保留证书与疫苗记录，确认当地兽医联系方式",
                                },
                                {
                                  id: "return",
                                  text: outbound
                                    ? "按实际回程日期向出证机构核对证书与预约"
                                    : "如需返回港澳，另行核对再入境要求",
                                },
                                ...(species === "dog"
                                  ? [
                                      {
                                        id: "dog",
                                        text: "向目的地官方确认犬只登记、牵引与交通要求",
                                      },
                                    ]
                                  : []),
                              ].map((item) => (
                                <label key={item.id} className="j-check">
                                  <input
                                    type="checkbox"
                                    checked={save.landingChecked.includes(
                                      `${input.route}:${species}:${item.id}`,
                                    )}
                                    onChange={() => {
                                      const id = `${input.route}:${species}:${item.id}`;
                                      setSave((current) => ({
                                        ...current,
                                        landingChecked:
                                          current.landingChecked.includes(id)
                                            ? current.landingChecked.filter(
                                                (value) => value !== id,
                                              )
                                            : [...current.landingChecked, id],
                                      }));
                                    }}
                                  />
                                  {t(item.text)}
                                </label>
                              ))}
                            </div>
                          </Panel>
                          <button
                            className="j-button primary full"
                            onClick={() => go("home")}
                          >
                            {t("收好清单，回小屋")}
                            <JourneyIcon name="home" size={18} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
          <footer className="j-footer">
            <JourneyIcon name="pet" size={20} />
            <p>{t("每次出发，都为它多准备一点。")}</p>
            <small>
              {t("测算仅作规划参考，政策与现场检疫以官方为准。")}
              {extra && ` ${t("依据日期")} ${extra.asOf}`}
            </small>
          </footer>
        </main>
        {sheet === "profile" && (
          <Drawer
            open
            title="收好这趟旅行的资料"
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
            <InputForm
              fields={petFields
                .filter(
                  (field) => field.key !== "species" && field.key !== "route",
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
