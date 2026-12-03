import { useState } from "react";
import {
  GuideCheckResponseSchema,
  type GuideCheckResponse,
  type PetInput,
} from "@baybridge/shared";
import { apiUrl } from "../lib/api";
import { useTC } from "../lib/tc";
import { Drawer } from "../components/shared/Drawer";
const LABEL = {
  contradicted: "与依据不符",
  outdated: "口径过期",
  overgeneralized: "表述过宽",
  pending: "待核实",
  consistent: "与依据一致",
};
export function GuideCheck({
  input,
  onClose,
}: {
  input: PetInput;
  onClose: () => void;
}) {
  const { t } = useTC();
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<GuideCheckResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function check() {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch(apiUrl("/api/guide/check"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          route: input.route,
          species: input.species,
          text,
          articleDate: date || undefined,
        }),
        signal: controller.signal,
      });
      if (!response.ok)
        throw new Error(`体检服务暂不可用（${response.status}），请稍后重试`);
      setResult(GuideCheckResponseSchema.parse(await response.json()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "连接失败，请检查网络");
    } finally {
      window.clearTimeout(timeout);
      setBusy(false);
    }
  }
  return (
    <Drawer
      open
      title="体检一篇攻略"
      subtitle={t("把看到的攻略贴过来，逐条核对政策依据。")}
      onClose={onClose}
    >
      <p className="j-notice">{t(`正在核对：${input.route === 'mainland-macau' ? '内地 → 澳门' : input.route === 'mainland-hk' ? '内地 → 香港' : input.route === 'hk-mainland' ? '香港 → 内地' : '澳门 → 内地'} · ${input.species === 'cat' ? '猫' : '狗'}`)}<br />{t('请粘贴这条路线的攻略；不同路线的规定不能直接混用。')}</p>
      <label className="journey-field">
        {t("攻略正文")}
        <textarea
          className="input"
          rows={7}
          disabled={busy}
          maxLength={4000}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
          placeholder={t("粘贴攻略正文，最多 4000 字")}
        />
      </label>
      <label className="journey-field">
        {t("发布日期（可选）")}
        <input
          className="input"
          type="date"
          disabled={busy}
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setResult(null);
          }}
        />
      </label>
      <p className="journey-caption">
        {text.length}/4000 ·{" "}
        {t("结果仅针对当前路线和物种；无法核实的内容保留为待核。")}
      </p>
      <button
        className="j-button primary"
        onClick={() => void check()}
        disabled={busy || !text.trim()}
      >
        {t(busy ? "正在抽取与核验…" : "开始核对")}
      </button>
      {error && (
        <p className="j-notice danger" role="alert">
          {t(error)}
        </p>
      )}
      {result && (
        <div className="journey-stack" aria-live="polite">
          <div className="j-notice">
            {result.summary.score === null ? t('未评分：没有足够的核验依据') : `${t('核对得分')} ${result.summary.score}/100`} · {result.summary.total}{" "}
            {t("条表述")}
            <br />
            {t("依据日期")} {result.meta.asOf}
          </div>
          {(result.meta.degraded || result.meta.modelCalls === 0) && (
            <p className="j-notice">
              {t("本次使用有限抽取或降级结果，可能遗漏表述，请人工复核。")}
            </p>
          )}
          {result.claims.length === 0 && (
            <p className="j-notice">
              {t("未识别出可核对的表述，不代表整篇攻略正确。")}
            </p>
          )}
          {result.claims.map((claim) => (
            <article className="j-card" key={claim.id}>
              <span
                className={`j-tag ${claim.verdict === "consistent" ? "mint" : "amber"}`}
              >
                {t(LABEL[claim.verdict])}
              </span>
              <blockquote>“{claim.quote}”</blockquote>
              <p>{t(claim.advice)}</p>
              {claim.evidence.map((ev) => (
                <a
                  className="j-source-link"
                  key={ev.policyId}
                  href={ev.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {ev.authorityLevel} · {t(ev.title)}{" "}
                  {ev.effectiveFrom && ` · ${ev.effectiveFrom}`}
                </a>
              ))}
            </article>
          ))}
        </div>
      )}
    </Drawer>
  );
}
