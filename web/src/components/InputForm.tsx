import { useId } from 'react';
import type { ChangeEvent } from 'react';
import type { Field } from '../lib/fields';
import { getFieldValue } from '../lib/fields';
import { useTC } from '../lib/tc';

interface Props {
  fields: Field[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  onlyGroup?: string;
}

export function InputForm({ fields, values, onChange, onlyGroup }: Props) {
  const { t } = useTC();
  const idPrefix = useId();
  const fieldId = (field: Field) => idPrefix + '-' + field.key;

  function renderField(field: Field) {
    const raw = getFieldValue(values, field.key);
    if (field.type === 'select') {
      return (
        <select
          id={fieldId(field)}
          className="input"
          value={String(raw ?? '')}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(field.key, e.target.value)}
        >
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {t(opt.label)}
            </option>
          ))}
        </select>
      );
    }
    if (field.type === 'boolean') {
      return (
        <button
          id={fieldId(field)}
          type="button"
          aria-pressed={Boolean(raw)}
          className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-sm ${
            raw ? 'border-teal-600 bg-[var(--bb-accent-soft)] text-[var(--bb-accent-ink)]' : ''
          }`}
          style={{ borderColor: raw ? 'var(--bb-accent)' : 'var(--bb-line)' }}
          onClick={() => onChange(field.key, !raw)}
        >
          <span>{raw ? t('是') : t('否')}</span>
          <span className={`h-5 w-9 rounded-full p-0.5 ${raw ? 'bg-teal-600' : 'bg-slate-300'}`}>
            <span className={`block h-4 w-4 rounded-full bg-white transition ${raw ? 'translate-x-4' : ''}`} />
          </span>
        </button>
      );
    }
    if (field.type === 'slider') {
      const num = Number(raw ?? field.min);
      return (
        <div>
          <div className="mb-1 flex items-center justify-between text-xs muted">
            <span>{t(field.hint ?? '')}</span>
            <span className="font-semibold text-slate-700">
              {num}
              {field.suffix ?? ''}
            </span>
          </div>
          <input
            id={fieldId(field)}
            type="range"
            className="w-full accent-teal-600"
            min={field.min}
            max={field.max}
            step={field.step}
            value={num}
            onChange={(e) => onChange(field.key, Number(e.target.value))}
          />
        </div>
      );
    }
    if (field.type === 'date') {
      return (
        <input
          id={fieldId(field)}
          type="date"
          className="input"
          value={typeof raw === 'string' ? raw : ''}
          min={field.min}
          max={field.max}
          onChange={(e) => onChange(field.key, e.target.value || undefined)}
        />
      );
    }
    if (field.type === 'text') {
      return (
        <input
          id={fieldId(field)}
          type="text"
          className="input"
          value={typeof raw === 'string' ? raw : ''}
          placeholder={field.placeholder}
          onChange={(e) => onChange(field.key, e.target.value || undefined)}
        />
      );
    }
    const blank = field.optional && (raw === undefined || raw === null || raw === '');
    return (
      <div className="relative">
        <input
          id={fieldId(field)}
          type="number"
          className="input pr-14"
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          value={blank ? '' : Number(raw ?? 0)}
          onChange={(e) =>
            onChange(field.key, field.optional && e.target.value === '' ? undefined : Number(e.target.value))
          }
        />
        {field.suffix ? (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs muted">
            {field.suffix}
          </span>
        ) : null}
      </div>
    );
  }

  const visible = fields.filter(
    (field) =>
      (!onlyGroup || field.group === onlyGroup) && (!field.visibleWhen || field.visibleWhen(values))
  );
  const groups = new Map<string | undefined, Field[]>();
  for (const field of visible) {
    const list = groups.get(field.group) ?? [];
    list.push(field);
    groups.set(field.group, list);
  }

  return (
    <div className="space-y-5">
      {[...groups.entries()].map(([group, list]) => (
        <div key={group ?? '__default'}>
          {group ? (
            <h4 className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{t(group)}</h4>
          ) : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {list.map((field) => (
              <div key={field.key}>
                <label className="label" htmlFor={fieldId(field)}>{t(field.label)}</label>
                {renderField(field)}
                {field.type !== 'slider' && field.hint ? (
                  <p className="mt-1 text-[11px] muted">{t(field.hint)}</p>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
