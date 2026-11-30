import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/components/ui/button';
import { DURATION, EASE_OUT, indicatorTransition } from '@/lib/motion';
import {
  ShieldCheck, RefreshCw, Gauge, Trash2, Percent, ShieldAlert, Landmark, Users, Leaf, Store,
  LayoutDashboard, Boxes, Coins, Wallet, UserX,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../layout';
import { useI18n, tk } from '../i18n';
import { formatCo2, formatCount, formatInr, formatKg } from '../format';
import { useAdminData } from './useAdminApi';
import { Stat, Loading, LoadError } from './ui';
import OpsMap from './OpsMap';
import BinsPanel from './BinsPanel';
import FlagsPanel from './FlagsPanel';
import UsersPanel from './UsersPanel';
import RewardsPanel from './RewardsPanel';
import VendorsPanel from './VendorsPanel';
import PaymentsPanel from './PaymentsPanel';
import DeletedPanel from './DeletedPanel';

const TABS = [
  { id: 'overview', label: tk('Overview'), icon: LayoutDashboard },
  { id: 'bins', label: tk('Bins'), icon: Boxes },
  { id: 'flags', label: tk('Fraud flags'), icon: ShieldAlert },
  { id: 'users', label: tk('Users'), icon: Users },
  { id: 'vendors', label: tk('Vendors'), icon: Store },
  { id: 'payments', label: tk('Payments'), icon: Landmark },
  { id: 'rewards', label: tk('Rewards'), icon: Coins },
  { id: 'deleted', label: tk('Deleted accounts'), icon: UserX },
];

// Operations console: what a campus or municipality runs the fleet from.
export default function AdminConsole() {
  const { t } = useI18n();
  const [tab, setTab] = useState('overview');
  const [days, setDays] = useState(7);
  const overview = useAdminData('/api/admin/overview');
  const ops = useAdminData('/api/admin/ops', { days });

  const refresh = () => { overview.reload(); ops.reload(); };
  const refreshing = overview.status === 'loading' || ops.status === 'loading';
  const o = overview.data;
  const totals = ops.data?.totals;

  return (
    <AppShell footer={false}>
      <div className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-5 flex justify-between items-center gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-indigo-600 p-2 rounded-lg flex-shrink-0"><ShieldCheck className="text-white w-6 h-6" aria-hidden="true" /></div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-slate-800">{t('Operations console')}</h1>
              <p className="text-xs text-slate-500">{t('Fleet, collections, contamination, fraud and payouts')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="ops-days">{t('Reporting period')}</label>
            <select id="ops-days" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 px-2 rounded-lg border border-input bg-background text-sm text-foreground shadow-sm transition-colors hover:bg-accent cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {[1, 7, 30, 90].map((d) => <option key={d} value={d}>{t('Last {n} days', { n: d })}</option>)}
            </select>
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex h-9">
              <Link to="/counter"><Store size={16} aria-hidden="true" /> {t('Counter')}</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={refresh} className="group h-9">
              <RefreshCw size={16} aria-hidden="true" className={`transition-transform duration-500 group-hover:rotate-180 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t('Refresh')}</span>
            </Button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 md:px-8 overflow-x-auto">
          <div role="tablist" aria-label={t('Console sections')} className="flex gap-1">
            {TABS.map(({ id, label, icon }) => {
              const Icon = icon;
              return (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                  className={`relative flex items-center gap-2 px-4 py-3 text-sm font-bold whitespace-nowrap rounded-t-lg transition-colors ${tab === id ? 'text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-accent/60'}`}>
                  {tab === id && <motion.span layoutId="admin-tab" transition={indicatorTransition} className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" aria-hidden="true" />}
                  <Icon size={16} aria-hidden="true" /> {t(label)}
                  {id === 'flags' && o?.openFlags > 0 && <span className="ml-1 px-1.5 rounded-full bg-red-600 text-white text-[11px]">{o.openFlags}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } }}
        exit={{ opacity: 0, transition: { duration: DURATION.fast } }}
        className="p-4 md:p-8 max-w-7xl mx-auto space-y-6"
      >
        {tab === 'overview' && (
          <>
            {(overview.status === 'error' || ops.status === 'error') && <LoadError onRetry={refresh} />}
            {(o || totals) && (
              <div className="rows-in grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Stat icon={Gauge} tint="bg-indigo-50 text-indigo-600" label={t('Bins active')}
                  value={totals ? `${totals.active}/${totals.bins}` : '…'} note={totals ? t('{n} at 80%+ full', { n: totals.nearlyFull }) : ''} />
                <Stat icon={Trash2} tint="bg-green-50 text-green-600" label={t('Items · last {n} days', { n: days })}
                  value={totals ? formatCount(totals.items) : '…'}
                  note={totals ? t('{kg} collected · {measured} weighed', { kg: formatKg(totals.weightKg), measured: formatKg(totals.measuredKg) }) : ''} />
                <Stat icon={Percent} tint="bg-amber-50 text-amber-600" label={t('Contamination rate')}
                  value={totals ? (totals.contaminationRate === null ? '—' : `${totals.contaminationRate}%`) : '…'}
                  note={totals ? t('{n} wrong-stream items', { n: totals.wrongStream }) : ''} />
                <Stat icon={ShieldAlert} tint="bg-red-50 text-red-600" label={t('Open fraud flags')}
                  value={o ? formatCount(o.openFlags) : '…'} note={o ? t('{n} high severity · {b} blocked', { n: o.highFlags, b: o.blocked }) : ''} />
                <Stat icon={Users} tint="bg-blue-50 text-blue-600" label={t('Registered users')}
                  value={o ? formatCount(o.users) : '…'} note={o ? t('{a} admin · {v} vendor', { a: o.admins, v: o.vendors }) : ''} />
                <Stat icon={Landmark} tint="bg-indigo-50 text-indigo-600" label={t('Spent at counters')}
                  value={o ? formatInr(o.spentInr) : '…'} note={o ? t('{n} payments all time', { n: formatCount(o.paymentsCount) }) : ''} />
                <Stat icon={Leaf} tint="bg-emerald-50 text-emerald-600" label={t('CO₂ saved (est.)')}
                  value={o ? formatCo2(o.co2Kg) : '…'} note={o ? t('{n} items all time', { n: formatCount(o.items) }) : ''} />
                <Stat icon={Wallet} tint="bg-yellow-50 text-yellow-600" label={t('In campus wallets')}
                  value={o ? formatInr(o.walletTotal) : '…'} note={o ? t('{n} Eco-Points not yet redeemed', { n: formatCount(o.pointsTotal) }) : ''} />
              </div>
            )}
            {ops.status === 'loading' && !ops.data && <Loading />}
            {ops.data && <OpsMap bins={ops.data.bins} depot={ops.data.depot} />}
          </>
        )}

        {tab === 'bins' && (
          ops.data ? <BinsPanel bins={ops.data.bins} days={days} onChanged={refresh} />
            : ops.status === 'error' ? <LoadError onRetry={ops.reload} /> : <Loading />
        )}
        {tab === 'flags' && <FlagsPanel onChanged={refresh} />}
        {tab === 'users' && <UsersPanel onChanged={overview.reload} />}
        {tab === 'vendors' && <VendorsPanel days={days} />}
        {tab === 'payments' && <PaymentsPanel />}
        {tab === 'rewards' && <RewardsPanel />}
        {tab === 'deleted' && <DeletedPanel />}
      </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}
