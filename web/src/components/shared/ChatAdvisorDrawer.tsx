import { useEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatModelTier, RuleAlert, ScenarioId } from '@baybridge/shared';
import { streamChat } from '../../lib/api';
import { useTC } from '../../lib/tc';
import { Drawer } from './Drawer';

interface Props {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioId;
  contextSummary: string;
  alerts?: RuleAlert[];
}

const TIERS: { value: ChatModelTier; label: string; hint: string }[] = [
  { value: 'fast', label: '快速追问', hint: 'deepseek-v4-flash' },
  { value: 'deep', label: '深度分析', hint: 'gpt-6.1-sol' },
  { value: 'zhida', label: '知乎直答', hint: 'zhida-fast-1p5' },
];

const SUGGESTIONS: Record<ScenarioId, string[]> = {
  pet: ['抗体检测要提前多少天？', '30 天隔离可以缩短吗？', '芯片不符合 ISO 怎么办？'],
};

function renderRich(content: string) {
  return content.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

type UiMessage =
  | { id: number; kind: 'text'; role: 'user' | 'assistant'; content: string }
  | { id: number; kind: 'error'; content: string };

export function ChatAdvisorDrawer({ open, onClose, scenario, contextSummary, alerts = [] }: Props) {
  const { t } = useTC();
  const [tier, setTier] = useState<ChatModelTier>('fast');
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const idRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, streaming]);

  async function send(textArg?: string) {
    const text = (textArg ?? input).trim();
    if (!text || streaming) return;
    const userId = ++idRef.current;
    const assistantId = ++idRef.current;
    const userMsg: UiMessage = { id: userId, kind: 'text', role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg, { id: assistantId, kind: 'text', role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);

    const history: ChatMessage[] = [...messages, userMsg]
      .filter((m): m is Extract<UiMessage, { kind: 'text' }> => m.kind === 'text' && m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }))
      .slice(-10);

    try {
      await streamChat({ scenario, modelTier: tier, messages: history, contextSummary }, (delta) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && m.kind === 'text' ? { ...m, content: m.content + delta } : m
          )
        );
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : '流式请求失败';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { id: assistantId, kind: 'error', content: `连接中断：${message}` } : m
        )
      );
    } finally {
      setStreaming(false);
    }
  }

  return (
    <Drawer
      open={open}
      title="场景追问顾问"
      subtitle="基于当前测算上下文，支持快速 / 深度 / 知乎直答三档模型"
      onClose={onClose}
      width="max-w-2xl"
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {TIERS.map((item) => (
          <button
            key={item.value}
            className={`btn min-h-11 ${tier === item.value ? 'btn-primary' : ''}`}
            onClick={() => setTier(item.value)}
            aria-pressed={tier === item.value}
          >
            {t(item.label)}
            <span className="text-[10px] opacity-70">{item.hint}</span>
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        className="card mb-3 flex h-[52vh] min-h-[300px] flex-col gap-3 overflow-y-auto scroll-thin"
        role="log"
        aria-label={t('对话记录')}
      >
        {messages.length === 0 && alerts.length > 0 ? (
          <div className="rounded-2xl border border-teal-200 bg-[var(--bb-accent-soft)]/70 p-3">
            <p className="text-[11px] font-bold text-[var(--bb-accent-ink)]">{t('本场景确定性政策依据')}</p>
            <ul className="mt-2 space-y-1.5">
              {alerts.slice(0, 3).map((alert) => (
                <li key={alert.id} className="text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold">{alert.title}</span>
                  {alert.citationUrl ? (
                    <a
                      className="ml-1 text-[var(--bb-accent-ink)] underline underline-offset-2"
                      href={alert.citationUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {alert.citationLabel ?? t('官方来源')}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {messages.length === 0 ? (
          <div className="text-sm muted">{t('选一个问题快速开始，或直接输入你的疑问；回答只引用当前测算上下文，不编造政策数字。')}</div>
        ) : (
          messages.map((msg) => {
            if (msg.kind === 'error') {
              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                    {msg.content}
                  </div>
                </div>
              );
            }
            const isUser = msg.role === 'user';
            const isPending = !isUser && msg.content.length === 0 && streaming;
            return (
              <div key={msg.id} className={isUser ? 'flex justify-end' : 'flex justify-start'}>
                {isPending ? (
                  <div className="w-40 space-y-1.5 rounded-2xl bg-slate-100 px-3 py-2.5" aria-label={t('正在生成回答')}>
                    <span className="block h-2 w-full animate-pulse rounded bg-slate-300" />
                    <span className="block h-2 w-4/5 animate-pulse rounded bg-slate-300" />
                    <span className="block h-2 w-2/3 animate-pulse rounded bg-slate-300" />
                  </div>
                ) : (
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                      isUser ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {isUser ? msg.content : renderRich(msg.content)}
                  </div>
                )}
              </div>
            );
          })
        )}
        <p className="sr-only" role="status">
          {streaming ? t('正在生成回答') : ''}
        </p>
      </div>

      {!streaming ? (
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 scroll-thin">
          {SUGGESTIONS[scenario].map((question) => (
            <button
              key={question}
              className="chip shrink-0 whitespace-nowrap"
              onClick={() => void send(question)}
            >
              {question}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex items-end gap-2">
        <textarea
          className="input min-h-11 flex-1 resize-none"
          rows={2}
          maxLength={500}
          placeholder={t('输入你的问题…（Enter 发送，Shift+Enter 换行）')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          aria-label={t('输入你的问题')}
        />
        <button className="btn btn-primary min-h-11 min-w-[72px]" onClick={() => void send()} disabled={streaming || !input.trim()}>
          {streaming ? t('生成中…') : t('发送')}
        </button>
      </div>
    </Drawer>
  );
}
