import { createContext, useContext } from 'react';

type Converter = (text: string) => string;

let converter: Converter | null = null;
let pending: Promise<Converter> | null = null;

export function isTCReady(): boolean {
  return converter !== null;
}

export function loadTC(): Promise<Converter> {
  if (converter) return Promise.resolve(converter);
  if (!pending) {
    pending = import('opencc-js/cn2t')
      .then((mod) => {
        converter = mod.Converter({ from: 'cn', to: 'hk' });
        return converter;
      })
      .catch((err) => {
        pending = null;
        throw err;
      });
  }
  return pending;
}

export function toHongKong(text: string): string {
  if (!converter || !text) return text;
  try {
    return converter(text);
  } catch {
    return text;
  }
}

export interface TCState {
  enabled: boolean;
  toggle: () => void;
  t: (text: string) => string;
}

export const TCContext = createContext<TCState>({
  enabled: false,
  toggle: () => undefined,
  t: (text) => text,
});

export function useTC(): TCState {
  return useContext(TCContext);
}
