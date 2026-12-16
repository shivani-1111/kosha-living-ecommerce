import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { LuCheck, LuCircleAlert, LuX } from 'react-icons/lu';

interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
  action?: { label: string; onClick: () => void };
}

const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((ts) => [...ts.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), t.kind === 'error' ? 6000 : 3500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[80] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast-in pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-lg bg-ink px-4 py-3 text-sm text-bg shadow-lg">
            {t.kind === 'error' ? <LuCircleAlert className="shrink-0 text-[#F2A38E]" /> : <LuCheck className="shrink-0 text-[#9FD3C1]" />}
            <span className="flex-1">{t.text}</span>
            {t.action && (
              <button className="font-semibold underline underline-offset-2" onClick={t.action.onClick}>
                {t.action.label}
              </button>
            )}
            <button aria-label="Dismiss" onClick={() => setToasts((ts) => ts.filter((x) => x.id !== t.id))} className="opacity-70 hover:opacity-100">
              <LuX />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
