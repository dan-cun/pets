import { useEffect, useRef, useState } from 'react';
import { API_ROUTES, ReadinessChatResponseSchema, type PetInput, type ReadinessChatResponse } from '@baybridge/shared';
import { Drawer } from '../components/shared/Drawer';
import { authFetch } from '../lib/api';
import { useTC } from '../lib/tc';
import { GuideCheck } from './攻略体检';

type Message = { role: 'user' | 'assistant'; text: string };
const STATUS = { ready: '已准备', missing: '待完成', unknown: '待补充', pending: '待核实' };
const routeLabels = { 'mainland-hk': '内地 → 香港', 'mainland-macau': '内地 → 澳门', 'hk-mainland': '香港 → 内地', 'macau-mainland': '澳门 → 内地' };
export function TravelReadiness({ input, onClose, onApply }: { input: PetInput; onClose: () => void; onApply?: (input: PetInput) => Promise<void> | void }) {
  const { t } = useTC();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [state, setState] = useState<ReadinessChatResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [guide, setGuide] = useState(false);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const tail = useRef<HTMLDivElement>(null);
  useEffect(() => () => controllerRef.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    let disposed = false;
    setBusy(true); setError(''); setState(null); setMessages([]); setRetryMessage(null); setApplied(false);
    authFetch(API_ROUTES.PET_READINESS_CHAT, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: input, message: '' }), signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('暂时无法开始对话，请重试。');
      const data = ReadinessChatResponseSchema.parse(await response.json());
      if (!disposed) { setState(data); setMessages([{ role: 'assistant', text: data.reply }]); }
    }).catch((err: unknown) => { if (!disposed) setError(err instanceof Error ? err.message : '连接失败'); })
      .finally(() => { if (!disposed) { setBusy(false); controllerRef.current = null; } });
    return () => { disposed = true; controller.abort(); };
  }, [input, resetKey]);
  useEffect(() => { tail.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' }); }, [messages, busy]);
  async function send(message = text.trim()) {
    if (!message || busy || applying || !state) return;
    const controller = new AbortController(); controllerRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 90000);
    setBusy(true); setError(''); setRetryMessage(null); setApplied(false);
    try {
      const response = await authFetch(API_ROUTES.PET_READINESS_CHAT, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: state.sessionId, message }), signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : '本轮识别失败，请重试。');
      const parsed = ReadinessChatResponseSchema.parse(data);
      if (controller.signal.aborted) return;
      setState(parsed);
      setMessages((old) => [...old, { role: 'user', text: message }, { role: 'assistant', text: parsed.reply }]);
      setText('');
    } catch (err) {
      if (controllerRef.current === controller) {
        setError(controller.signal.aborted ? '本轮连接超时，暂未确认这条回答，请重试。' : err instanceof Error ? err.message : '网络连接失败');
        setRetryMessage(message);
      }
    } finally {
      window.clearTimeout(timeout);
      if (controllerRef.current === controller) { setBusy(false); controllerRef.current = null; }
    }
  }
  async function applyConfirmedInput() {
    if (!onApply || !state?.confirmedInput || busy || applying) return;
    setApplying(true); setError('');
    try {
      // 只采用服务端按有原文依据的类型化事实构造的资料，不解析facts展示文字。
      await onApply(state.confirmedInput);
      setApplied(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : '资料暂未带入，请稍后重试。'); }
    finally { setApplying(false); }
  }
  const assessment = state?.assessment;
  if (guide) return <GuideCheck input={input} onClose={() => setGuide(false)} />;
  return <Drawer open title={t('聊聊出行准备')} subtitle={t('直接说你的情况，我会只补问缺少的必需信息。')} onClose={() => { controllerRef.current?.abort(); onClose(); }}>
    <div className="journey-stack">
      <p className="j-notice">{t(`档案提示：${routeLabels[input.route]} · ${input.species === 'cat' ? '猫' : '狗'}。请在对话中确认实际行程；预填档案不自动算作已回答。`)}</p>
      <p className="journey-caption">{t('可以一次说多项，也可以逐条回答。没办就说没办，不清楚就说不清楚。只核对适用政策要求，不因无关偏好增加限制。对话暂存30分钟，关闭后需重新开始；请勿发送身份证、电话或密钥。')}</p>
      <div role="log" aria-label={t('准备对话记录')} aria-live="polite" className="journey-stack">
        {messages.map((message, i) => <article className={message.role === 'user' ? 'j-notice' : 'j-card'} key={i}>
          <strong>{t(message.role === 'user' ? '你' : '准备助手')}</strong>
          <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.role === 'user' ? message.text : t(message.text)}</p>
        </article>)}
        {busy && <p role="status">{t(state ? '正在整理你的回答并核对必需条目…' : '正在开始对话…')}</p>}
        <div ref={tail} />
      </div>
      {error && <div className="j-notice danger" role="alert"><p>{t(error)}</p>
        {retryMessage && <button className="j-button" disabled={busy} onClick={() => void send(retryMessage)}>{t('重试这条回答')}</button>}
        {!state && <button className="j-button" disabled={busy} onClick={() => setResetKey((k) => k + 1)}>{t('重新连接')}</button>}
      </div>}
      <form className="journey-stack" onSubmit={(event) => { event.preventDefault(); void send(); }}>
        <label className="journey-field">{t('告诉我你的情况')}
          <textarea className="input" rows={4} maxLength={4000} value={text} disabled={busy || applying || !state}
            onChange={(event) => setText(event.target.value)} placeholder={t('例如：我想从香港带一只猫回内地，两个人同行，下周五出发，陆路自驾。芯片和疫苗都有，但证书还没办。')} />
        </label>
        <p className="journey-caption">{text.length}/4000 · {t('仅基于你明确说出的信息，不自动补全未知答案。')}</p>
        <div className="j-action-row"><button className="j-button primary" disabled={busy || applying || !state || !text.trim()} type="submit">{t('发送回答')}</button>
          <button className="j-button" disabled={busy || applying} type="button" onClick={() => { setText(''); setResetKey((k) => k + 1); }}>{t('开始新对话')}</button></div>
      </form>
      {state && <section className="journey-stack" aria-label={t('本次核对结果')}>
        <p className="j-notice">{t(`必需信息已明确 ${state.coverage.covered}/${state.coverage.required} 项 · 待补充或待核 ${state.coverage.unresolved} 项`)}<br />
          {t(`政策包依据日期：${state.meta.asOf}。按已载入政策核对，不声称实时全量政策已更新。`)}</p>
        {onApply && <article className="j-card">
          <h3>{t('把聊过的资料收进行程')}</h3>
          <p>{t('只带入本次对话明确确认的行程与健康资料，未知资料保持未确认。现有资料会按本次回答重新核对；不会代你确认手续办妥、完成阶段或通关。')}</p>
          {state.confirmedInput ? <button className="j-button primary" type="button" disabled={busy || applying || applied} onClick={() => void applyConfirmedInput()}>{t(applying ? '正在带入资料…' : applied ? '已带入，继续核对本阶段' : '将已确认资料带入行程')}</button>
            : <p className="journey-caption">{t('先在对话里明确路线、宠物、数量、同行人数、出发日、交通和出行目的，再将资料带入行程。')}</p>}
          {applied && <p role="status" className="j-notice">{t('资料已带入。信息完整不等于阶段完成，请继续查看当前阶段要求。')}</p>}
        </article>}
        {assessment && <article className={`j-notice ${assessment.passageStatus === 'blocked' ? 'danger' : ''}`}>
          <strong>{t(assessment.passageStatus === 'blocked' ? '存在明确阻断，请先处理' : assessment.passageStatus === 'needs_review' ? '仍有待完成或待核项目' : '当前填写范围内未发现阻断')}</strong><br />
          {t('准备度')}：{assessment.readinessScore === null ? t('资料不足或存在待核项，暂不评分') : `${assessment.readinessScore}/100`}<br />
          {t('信息收集完整不等于条件满足；结果基于自报信息，不是原件核验或通关成功率。')}
        </article>}
        {assessment?.blockers.map((b) => <article className="j-notice danger" key={b.code}><strong>{t(b.title)}</strong><p>{t(b.detail)}</p></article>)}
        {state.policyChecks.map((p) => <article className="j-card" key={p.id}><span className="j-tag amber">{t(p.status === 'pending' ? '政策待核' : '补充信息命中明文要求')}</span><h3>{t(p.title)}</h3><p>{t(p.detail)}</p>{p.url && <a className="j-source-link" href={p.url} target="_blank" rel="noreferrer">{t('查看政策来源')}</a>}</article>)}
        <details className="j-card"><summary>{t('查看已记录的信息与待办')}</summary>
          {state.facts.map((fact) => <p key={fact.field}>{t(fact.label)}：{t(fact.value)}</p>)}
          {assessment?.items.map((i) => <p key={i.id}>{t(i.label)}：{t(STATUS[i.status])} · {t(i.detail)}</p>)}
          {assessment && <ol>{assessment.nextSteps.map((step) => <li key={step}>{t(step)}</li>)}</ol>}
        </details>
      </section>}
      <button className="j-button" disabled={busy} onClick={() => setGuide(true)}>{t('辅助工具：核对一篇攻略')}</button>
    </div>
  </Drawer>;
}
