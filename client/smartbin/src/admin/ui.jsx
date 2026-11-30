import { FILL_PARTIAL, FILL_FULL } from './fill';
import React, { useId } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { motion } from 'motion/react';
import { useI18n } from '../i18n';
import ResponsiveDialog from '@/components/ResponsiveDialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { itemVariants, indicatorTransition } from '@/lib/motion';

export function Panel({ title, subtitle, actions, children, className = '' }) {
  return (
    <motion.section variants={itemVariants} initial="initial" animate="animate" className={`rows-in bg-card text-card-foreground rounded-2xl shadow-sm border border-border overflow-hidden ${className}`}>
      {(title || actions) && (
        <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-bold text-slate-800">{title}</h2>}
            {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
        </div>
      )}
      {children}
    </motion.section>
  );
}

export function Stat({ icon, tint, label, value, note }) {
  const Icon = icon;
  return (
    <div className="lift bg-card p-5 rounded-2xl shadow-sm border border-border flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500 mb-1 truncate">{label}</p>
        {/* Placeholder while loading; the real value fades in (keyed, so a change animates too). */}
        {value === '…'
          ? <Skeleton className="h-8 sm:h-9 w-24 my-0.5 rounded-lg" />
          : <p key={value} className="text-2xl sm:text-3xl font-bold text-slate-800 tabular-nums animate-in fade-in slide-in-from-bottom-1 duration-300">{value}</p>}
        {note ? <p key={note} className="text-xs text-slate-400 truncate animate-in fade-in duration-300">{note}</p>
          : value === '…' && <Skeleton className="h-3 w-32 mt-1" />}
      </div>
      <div className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${tint}`}><Icon size={22} aria-hidden="true" /></div>
    </div>
  );
}

export function Loading({ label }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={label || t('Loading…')} className="p-4 sm:p-6 space-y-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadError({ onRetry }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center gap-3 px-4">
      <WifiOff className="text-slate-400" size={36} />
      <p className="font-bold text-slate-800">{t('Could not load this section')}</p>
      <p className="text-sm text-slate-500">{t('The server may be waking up. Please try again.')}</p>
      <Button onClick={onRetry} className="mt-2 font-bold">
        <RefreshCw size={16} aria-hidden="true" /> {t('Try again')}
      </Button>
    </div>
  );
}

// Admin dialogs: centred on larger screens, a bottom sheet on phones. Escape and outside clicks
// are ignored while `busy` so a save in progress is not abandoned.
export function Modal({ title, onClose, children, busy = false, wide = false }) {
  return (
    <ResponsiveDialog title={title} onClose={onClose} canClose={!busy} wide={wide}>
      {children}
    </ResponsiveDialog>
  );
}

// Small toggle group (e.g. Open / All). The highlight slides to the chosen option.
// options: [{ id, label }] with labels already translated.
export function Segmented({ label, options, value, onChange }) {
  const groupId = useId();
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-muted p-1">
      {options.map((o) => {
        const active = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            aria-pressed={active}
            className={`relative px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {active && <motion.span layoutId={`seg-${groupId}`} transition={indicatorTransition} className="absolute inset-0 rounded-md bg-card shadow-sm" aria-hidden="true" />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// A labelled form field: label on top, the control, then an optional hint. Keeps spacing even.
export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-sm font-semibold text-foreground">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Pill({ className = '', children, title }) {
  return <span title={title} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${className}`}>{children}</span>;
}

export function FillBar({ level, source, inactive = false }) {
  const { t } = useI18n();
  if (inactive) {
    return (
      <div className="min-w-[7rem]">
        <div className="text-xs font-bold text-slate-500 mb-1">{t('Inactive')}</div>
        <div className="h-2 bg-slate-100 rounded-full" />
      </div>
    );
  }
  const color = level >= FILL_FULL ? 'bg-red-500' : level >= FILL_PARTIAL ? 'bg-orange-500' : 'bg-emerald-500';
  return (
    <div className="min-w-[7rem]">
      <div className="flex justify-between text-xs text-slate-500 mb-1">
        <span className="font-bold text-slate-700">{level}%</span>
        <span>{source === 'sensor' ? t('sensor') : source === 'manual' ? t('manual') : t('estimate')}</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className={`h-full ${color} rounded-full`} style={{ width: `${level}%` }} /></div>
    </div>
  );
}

// Class strings kept for the panels that style plain elements; they now come from the shadcn
// Button/Input styles so every admin control matches the rest of the app.
export const inputClass = 'w-full h-10 px-3 border border-input bg-background rounded-lg text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';
export const buttonPrimary = buttonVariants({ size: 'sm', className: 'h-9 px-4 font-bold' });
export const buttonGhost = buttonVariants({ variant: 'ghost', size: 'sm', className: 'h-9' });
export const buttonDanger = buttonVariants({ variant: 'destructive', size: 'sm', className: 'h-9 px-4 font-bold' });
