import { useEffect, useRef, useState } from 'react';
import { API_ROUTES, ReadinessChatResponseSchema, type PetInput, type ReadinessChatResponse } from '@baybridge/shared';
import { Drawer } from '../components/shared/Drawer';
import { authFetch } from '../lib/api';
import { useTC } from '../lib/tc';
import './出行准备对话.css';

type Message = { id: number; role: 'user' | 'assistant'; text: string; response?: ReadinessChatResponse; failed?: boolean };
const routeLabels = { 'mainland-hk': '内地 → 香港', 'mainland-macau': '内地 → 澳门', 'hk-mainland': '香港 → 内地', 'macau-mainland': '澳门 → 内地' };

function tripSummary(input: PetInput) {
  return `${routeLabels[input.route]}，${input.petCount}只${input.species === 'cat' ? '猫' : '狗'}，${input.partySize}人同行，${input.travelDate ? `${input.travelDate}出发` : '出发日期尚未确认'}，${input.transport === 'air_cargo' ? '航空货运' : '陆路自驾'}，${input.purpose === 'relocate' ? '搬迁长住' : '短途旅行'}。`;
}

export function TravelReadiness({ input, onClose, onApply }: { input: PetInput; onClose: () => void; onApply?: (input: PetInput) => Promise<void> | void }) {
  const { t } = useTC();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [state, setState] = useState<ReadinessChatResponse | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [retryMessage, setRetryMessage] = useState<{ text: string; id: number } | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const applyingRef = useRef(false);
  const mounted = useRef(false);
  const sequence = useRef(0);
  const context = useRef(input); context.current = input;
  const log = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; controllerRef.current?.abort(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    let disposed = false;
    setBusy(true); setError(''); setState(null); setMessages([]); setRetryMessage(null); setApplied(false);
    authFetch(API_ROUTES.PET_READINESS_CHAT, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: context.current, message: '' }), signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('暂时无法开始对话，请重试。');
      const data = ReadinessChatResponseSchema.parse(await response.json());
      if (!disposed) {
        setState(data);
        setMessages([{ id: ++sequence.current, role: 'assistant', text: data.reply, response: data }]);
      }
    }).catch((err: unknown) => { if (!disposed) setError(controller.signal.aborted ? '连接超时，请重新连接。' : err instanceof Error ? err.message : '连接失败'); })
      .finally(() => {
        window.clearTimeout(timeout);
        if (!disposed) { setBusy(false); controllerRef.current = null; }
      });
    return () => { disposed = true; window.clearTimeout(timeout); controller.abort(); };
    // 保存资料会更新input，但不应清空正在进行的对话；仅显式新对话重建会话。
  }, [resetKey]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy, applying, error]);
  useEffect(() => {
    if (!composer.current) return;
    composer.current.style.height = 'auto';
    composer.current.style.height = `${Math.min(composer.current.scrollHeight, 132)}px`;
  }, [text]);
  async function send(message = text.trim(), retryId?: number) {
    if (!message || controllerRef.current || busy || applyingRef.current || !state) return;
    const controller = new AbortController(); controllerRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 90000);
    const id = retryId ?? ++sequence.current;
    setMessages(old => retryId
      ? old.map(item => item.id === retryId ? { ...item, failed: false } : item)
      : [...old, { id, role: 'user', text: message }]);
    setText(''); setBusy(true); setError(''); setRetryMessage(null); setApplied(false);
    try {
      const response = await authFetch(API_ROUTES.PET_READINESS_CHAT, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: state.sessionId, message }), signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : '本轮识别失败，请重试。');
      const parsed = ReadinessChatResponseSchema.parse(data);
      if (!mounted.current || controller.signal.aborted) return;
      setState(parsed);
      setMessages(old => [...old, { id: ++sequence.current, role: 'assistant', text: parsed.reply, response: parsed }]);
    } catch (err) {
      if (mounted.current && controllerRef.current === controller) {
        setError(controller.signal.aborted ? '本轮连接超时，暂未确认这条回答，请重试。' : err instanceof Error ? err.message : '网络连接失败');
        setRetryMessage({ text: message, id });
        setMessages(old => old.map(item => item.id === id ? { ...item, failed: true } : item));
      }
    } finally {
      window.clearTimeout(timeout);
      if (mounted.current && controllerRef.current === controller) { setBusy(false); controllerRef.current = null; }
    }
  }
  async function applyConfirmedInput() {
    if (!onApply || !state?.confirmedInput || busy || applyingRef.current || applied || retryMessage) return;
    applyingRef.current = true; setApplying(true); setError('');
    try {
      // 仅显式确认后采用服务端有原文依据的类型化资料，不从消息文字推断字段。
      await onApply(state.confirmedInput);
      if (!mounted.current) return;
      setApplied(true);
      setMessages(old => [...old, { id: ++sequence.current, role: 'assistant', text: '资料已存入当前旅程。我们可以接着聊；保存资料不会代你完成阶段或通关。' }]);
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : '资料暂未保存，请稍后重试。');
    } finally { applyingRef.current = false; if (mounted.current) setApplying(false); }
  }
  return <Drawer open title={t('聊聊出行准备')} onClose={() => { controllerRef.current?.abort(); onClose(); }}>
    <div className="readiness-chat">
      <div className="readiness-chat-toolbar"><button type="button" className="readiness-chat-reset" aria-label={t('开始新对话')} disabled={busy || applying}
        onClick={() => { setText(''); setResetKey(key => key + 1); }}>{t('新对话')}</button></div>
      <div ref={log} role="log" aria-label={t('准备对话记录')} aria-live="polite" className="readiness-chat-log" tabIndex={0}>
        {messages.map(message => <article className="readiness-message" data-role={message.role} key={message.id}>
          <span className="readiness-message-author">{t(message.role === 'user' ? '你' : '准备助手')}</span>
          <div className="readiness-message-bubble">
            <p>{message.role === 'user' ? message.text : t(message.text)}</p>
            {message.failed && <small>{t('本条暂未确认')}</small>}
            {message.response?.assessment && <>
              <p>{t(message.response.assessment.readinessScore === null ? '目前还有缺少或待核的信息，暂不评分。' : `按你提供的情况，准备度为${message.response.assessment.readinessScore}/100；这不是通关成功率。`)}</p>
              {message.response.assessment.blockers.map(item => <p key={item.code}>{t(`${item.title}：${item.detail}`)}</p>)}
              {message.response.phase !== 'collecting' && message.response.assessment.nextSteps.length > 0 && <p>{t(`接下来：${message.response.assessment.nextSteps.join('；')}`)}</p>}
            </>}
            {message.response?.policyChecks.map(policy => <p key={policy.id}>{t(`${policy.title}：${policy.detail}`)}
              {policy.url && <> <a href={policy.url} target="_blank" rel="noreferrer">{t('查看政策来源')}</a></>}
            </p>)}
            {message.response && (message.response.assessment || message.response.policyChecks.length > 0) && <p className="readiness-message-footnote">{t(`以上基于自报信息及${message.response.meta.asOf}的已载入政策，出发前仍需向主管部门核实。`)}</p>}
            {onApply && message.response === state && state.confirmedInput && !busy && !retryMessage && !applied && <>
              <p>{t(`我整理的行程是：${tripSummary(state.confirmedInput)}要将这次确认的行程与健康资料存入当前旅程吗？现有资料会按这次回答更新，未知资料保持未确认。`)}</p>
              <button className="readiness-chat-confirm" type="button" disabled={applying} onClick={() => void applyConfirmedInput()}>{t(applying ? '正在保存…' : '确认存入行程')}</button>
            </>}
          </div>
        </article>)}
        {busy && <p className="readiness-chat-status" role="status">{t(state ? '正在整理你的回答…' : '正在开始对话…')}</p>}
        {error && <div className="readiness-message" data-role="assistant" role="alert"><span className="readiness-message-author">{t('准备助手')}</span><div className="readiness-message-bubble">
          <p>{t(error)}</p>
          {retryMessage && <button className="readiness-chat-confirm" disabled={busy} onClick={() => void send(retryMessage.text, retryMessage.id)}>{t('重试这条回答')}</button>}
          {!state && <button className="readiness-chat-confirm" disabled={busy} onClick={() => setResetKey(key => key + 1)}>{t('重新连接')}</button>}
        </div></div>}
      </div>
      <form className="readiness-chat-composer" onSubmit={event => { event.preventDefault(); void send(); }}>
        <textarea ref={composer} aria-label={t('告诉我你的情况')} rows={1} maxLength={4000} value={text} disabled={busy || applying || !state}
          onChange={event => setText(event.target.value)} placeholder={t('说说你的出行计划…')} />
        <button type="submit" className="readiness-chat-send" disabled={busy || applying || !state || !text.trim()}>{t('发送')}</button>
        {text.length >= 3600 && <small className="readiness-chat-count">{text.length}/4000</small>}
      </form>
    </div>
  </Drawer>;
}
