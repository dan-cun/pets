export type FieldOption = { value: string; label: string };

interface FieldCommon {
  /** 支持嵌套路径，如 chip.id / rabies.latestShotOn */
  key: string;
  label: string;
  hint?: string;
  group?: string;
  visibleWhen?: (values: Record<string, unknown>) => boolean;
}

export type Field =
  | (FieldCommon & {
      type: 'number';
      min?: number;
      max?: number;
      step?: number;
      suffix?: string;
      optional?: boolean;
    })
  | (FieldCommon & { type: 'select'; options: FieldOption[] })
  | (FieldCommon & {
      type: 'slider';
      min: number;
      max: number;
      step: number;
      suffix?: string;
    })
  | (FieldCommon & { type: 'boolean' })
  | (FieldCommon & { type: 'date'; min?: string; max?: string })
  | (FieldCommon & { type: 'text'; placeholder?: string });

export function getFieldValue(values: Record<string, unknown>, key: string): unknown {
  return key.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[part];
    return undefined;
  }, values);
}

export function setFieldValue(
  values: Record<string, unknown>,
  key: string,
  value: unknown
): Record<string, unknown> {
  const parts = key.split('.');
  const root: Record<string, unknown> = { ...values };
  let cursor = root;
  for (const part of parts.slice(0, -1)) {
    const child = cursor[part];
    const next = child && typeof child === 'object' ? { ...(child as Record<string, unknown>) } : {};
    cursor[part] = next;
    cursor = next;
  }
  cursor[parts[parts.length - 1]!] = value;
  return root;
}
