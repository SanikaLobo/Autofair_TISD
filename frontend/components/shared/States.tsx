'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'An unexpected error occurred. Please try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center neo-card bg-danger/5 border-danger">
      <div className="w-20 h-20 bg-danger border-[3px] border-black shadow-neo flex items-center justify-center mb-6">
        <AlertTriangle className="w-10 h-10 text-white" />
      </div>
      <h3 className="text-2xl font-black font-display mb-3 uppercase text-danger">{title}</h3>
      <p className="text-sm font-bold text-foreground-muted max-w-xs mb-8 bg-white px-4 py-2 border-2 border-black shadow-neo-sm">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-neo bg-white px-8 py-3 text-sm">
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({ title, subtitle, icon, action }: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center p-12 text-center neo-card bg-white"
    >
      {icon && (
        <div className="w-20 h-20 border-[3px] border-black bg-surface-2 flex items-center justify-center mb-6 text-black shadow-neo">
          {icon}
        </div>
      )}
      <h3 className="text-xl font-black font-display mb-3 uppercase tracking-tight">{title}</h3>
      {subtitle && <p className="text-sm font-bold text-foreground-muted max-w-xs mb-8 bg-surface-2 px-4 py-2 border-2 border-black shadow-neo-sm">{subtitle}</p>}
      {action && <div>{action}</div>}
    </motion.div>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return <div className={`h-24 border-[3px] border-black/10 bg-black/5 animate-pulse ${className}`} />;
}

export function SkeletonText({ className = '' }: { className?: string }) {
  return <div className={`h-4 border-2 border-black/10 bg-black/5 animate-pulse ${className}`} />;
}

export function LoadingGrid() {
  return (
    <div className="space-y-6">
      {[1, 2, 3].map((i) => (
        <div key={i} className="neo-card p-6 space-y-4 bg-white/50">
          <SkeletonText className="w-1/3" />
          <SkeletonCard className="h-20" />
          <SkeletonText className="w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function LoadingPage() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-amber-gradient flex items-center justify-center animate-pulse">
          <span className="font-display font-bold text-background">AF</span>
        </div>
        <div className="space-y-2">
          <SkeletonText className="w-32" />
          <SkeletonText className="w-24 mx-auto" />
        </div>
      </div>
    </div>
  );
}

interface BadgeProps {
  variant: 'amber' | 'green' | 'red' | 'orange' | 'gray';
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant, children, className = '' }: BadgeProps) {
  const classes = {
    amber: 'badge-amber',
    green: 'badge-green',
    red: 'badge-red',
    orange: 'badge-amber', // Fallback to amber
    gray: 'badge-white',   // Fallback to white for gray
  };
  return <span className={`${classes[variant]} ${className}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
    pending: { label: 'Pending', variant: 'amber' },
    in_progress: { label: 'In Progress', variant: 'orange' },
    resolved: { label: 'Resolved', variant: 'green' },
    cleared: { label: 'Cleared', variant: 'gray' },
    active: { label: 'Active', variant: 'red' },
    acknowledged: { label: 'Acknowledged', variant: 'orange' },
  };
  const cfg = config[status] || { label: status, variant: 'gray' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: string }) {
  const config: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
    low: { label: 'Low', variant: 'gray' },
    normal: { label: 'Normal', variant: 'amber' },
    high: { label: 'High', variant: 'orange' },
    critical: { label: 'Critical', variant: 'red' },
  };
  const cfg = config[priority] || { label: priority, variant: 'gray' as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
