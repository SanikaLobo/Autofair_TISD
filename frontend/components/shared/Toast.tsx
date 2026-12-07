'use client';

import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Info, AlertTriangle, X } from '@/components/icons';
import { useUIStore } from '@/store';

const icons = {
  success: CheckCircle,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
};

const iconColors = {
  success: 'bg-success',
  error: 'bg-danger',
  info: 'bg-white/15',
  warning: 'bg-warning',
};

function Toast({ id, type, title, message }: {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}) {
  const { removeToast } = useUIStore();
  const Icon = icons[type];

  useEffect(() => {
    const timer = setTimeout(() => removeToast(id), 4000);
    return () => clearTimeout(timer);
  }, [id, removeToast]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      role="status"
      className="rounded-2xl bg-black text-white shadow-[0_12px_32px_rgba(0,0,0,0.28)] p-3.5 pr-3 flex items-center gap-3 max-w-sm w-full"
    >
      <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${iconColors[type]}`}>
        <Icon className="w-5 h-5 text-white" />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[15px] font-bold leading-snug">{title}</p>
        {message && <p className="text-[13px] text-white/70 leading-snug mt-0.5">{message}</p>}
      </div>
      <button onClick={() => removeToast(id)} className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 shrink-0" aria-label="Close">
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

export function ToastContainer() {
  const { toasts } = useUIStore();

  return (
    <div className="fixed top-[calc(env(safe-area-inset-top,0px)+12px)] inset-x-4 z-[300] flex flex-col items-center gap-2 pointer-events-none [&>*]:pointer-events-auto">
      <AnimatePresence>
        {toasts.map((toast) => (
          <Toast key={toast.id} {...toast} />
        ))}
      </AnimatePresence>
    </div>
  );
}

export function useToast() {
  const { addToast } = useUIStore();

  return {
    success: (title: string, message?: string) =>
      addToast({ type: 'success', title, message }),
    error: (title: string, message?: string) =>
      addToast({ type: 'error', title, message }),
    info: (title: string, message?: string) =>
      addToast({ type: 'info', title, message }),
    warning: (title: string, message?: string) =>
      addToast({ type: 'warning', title, message }),
  };
}
