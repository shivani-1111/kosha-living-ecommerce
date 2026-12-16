/** localStorage wrapper that degrades to memory when storage is blocked. */
const memory = new Map<string, string>();

function backend(kind: 'local' | 'session'): Storage | null {
  try {
    const s = kind === 'local' ? window.localStorage : window.sessionStorage;
    const k = '__kosha_probe__';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}

export const store = {
  get<T>(key: string, fallback: T, kind: 'local' | 'session' = 'local'): T {
    try {
      const raw = backend(kind)?.getItem(key) ?? memory.get(`${kind}:${key}`) ?? null;
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown, kind: 'local' | 'session' = 'local') {
    const raw = JSON.stringify(value);
    memory.set(`${kind}:${key}`, raw);
    try {
      backend(kind)?.setItem(key, raw);
    } catch {
      /* quota or blocked: memory copy still works for this visit */
    }
  },
  remove(key: string, kind: 'local' | 'session' = 'local') {
    memory.delete(`${kind}:${key}`);
    try {
      backend(kind)?.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};
