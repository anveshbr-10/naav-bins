import React, { useState } from 'react';
import { Plus, Pencil, Download, Store, MapPin, Users } from 'lucide-react';
import api, { apiErrorMessage } from '../api';
import { useI18n, tk, localized } from '../i18n';
import { formatCount, formatInr } from '../format';
import { useAdminData, useAuthErrorHandler } from './useAdminApi';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Field, Panel, Loading, LoadError, Modal, Pill, inputClass, buttonPrimary, buttonGhost } from './ui';

const VENDOR_CATEGORIES = [
  { id: 'canteen', label: tk('Canteen') },
  { id: 'snacks', label: tk('Snack stall') },
  { id: 'stationery', label: tk('Stationery') },
  { id: 'print', label: tk('Xerox / print') },
  { id: 'other', label: tk('Other') },
];
const CATEGORY_LABEL = Object.fromEntries(VENDOR_CATEGORIES.map((c) => [c.id, c.label]));

// CSV cell: quote everything and neutralise spreadsheet formulas (CSV injection).
function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function VendorForm({ vendor, onClose, onSaved }) {
  const { t } = useI18n();
  const handleAuthError = useAuthErrorHandler();
  const isNew = !vendor;
  const [form, setForm] = useState({
    id: vendor?.id || '',
    name: vendor?.name || '',
    category: vendor?.category || 'canteen',
    location: vendor?.location || '',
    maxTxnInr: vendor?.max_txn_inr ?? 500,
    dailyLimitInr: vendor?.daily_limit_inr ?? 20000,
    active: vendor?.active ?? true,
    kn: (vendor?.labels && typeof vendor.labels.kn === 'string' && vendor.labels.kn) || '',
    hi: (vendor?.labels && typeof vendor.labels.hi === 'string' && vendor.labels.hi) || '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      name: form.name, category: form.category, location: form.location,
      active: form.active, labels: { kn: form.kn, hi: form.hi },
      maxTxnInr: Number(form.maxTxnInr), dailyLimitInr: Number(form.dailyLimitInr),
    };
    try {
      if (isNew) await api.post('/api/admin/vendors', { id: form.id, ...body });
      else await api.post(`/api/admin/vendors/${vendor.id}`, body);
      onSaved();
    } catch (err) {
      if (!handleAuthError(err)) setError(apiErrorMessage(err, tk('Could not save.')));
      setBusy(false);
    }
  };

  return (
    <Modal title={isNew ? t('Add a counter') : t('Edit {name}', { name: vendor.name })} onClose={onClose} busy={busy}>
      <form onSubmit={save} className="space-y-4 text-sm">
        {isNew && (
          <Field label={t('Vendor ID')} hint={t('Lowercase letters, numbers and dashes. Cannot be changed later.')}>
            <input className={inputClass} value={form.id} onChange={set('id')} placeholder="night-canteen" required pattern="[a-z0-9\-]{2,40}" />
          </Field>
        )}
        <Field label={t('Name')}>
          <input className={inputClass} value={form.name} onChange={set('name')} required minLength={2} maxLength={80} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t('Name in Kannada')}>
            <input className={inputClass} value={form.kn} onChange={set('kn')} maxLength={80} lang="kn" />
          </Field>
          <Field label={t('Name in Hindi')}>
            <input className={inputClass} value={form.hi} onChange={set('hi')} maxLength={80} lang="hi" />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t('Category')}>
            <select className={`${inputClass} cursor-pointer`} value={form.category} onChange={set('category')}>
              {VENDOR_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{t(c.label)}</option>)}
            </select>
          </Field>
          <Field label={t('Location')}>
            <input className={inputClass} value={form.location} onChange={set('location')} maxLength={120} />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t('Max per payment (₹)')}>
            <input type="number" min="1" max="100000" step="1" className={`${inputClass} tabular-nums`} value={form.maxTxnInr} onChange={set('maxTxnInr')} required />
          </Field>
          <Field label={t('Daily payment limit (₹)')}>
            <input type="number" min="1" max="10000000" step="1" className={`${inputClass} tabular-nums`} value={form.dailyLimitInr} onChange={set('dailyLimitInr')} required />
          </Field>
        </div>
        <label className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 p-3 cursor-pointer transition-colors hover:bg-muted">
          <span className="font-semibold text-foreground leading-snug">{t('Counter is open (students can pay here, staff can confirm payments)')}</span>
          <Switch checked={form.active} onCheckedChange={(v) => setForm({ ...form, active: v })} />
        </label>
        {error && <p role="alert" className="text-red-600 bg-red-50 rounded-lg p-3">{error}</p>}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-border">
          <Button type="button" variant="outline" onClick={onClose} disabled={busy} className="sm:min-w-24">{t('Cancel')}</Button>
          <Button type="submit" loading={busy} className="sm:min-w-24 font-bold">{t('Save')}</Button>
        </div>
      </form>
    </Modal>
  );
}

// Campus counters: who works there, what they handed out, and what the college owes them.
export default function VendorsPanel({ days }) {
  const { t, lang } = useI18n();
  const { status, data, reload } = useAdminData('/api/admin/vendors', { days });
  const [editing, setEditing] = useState(null); // vendor row, 'new', or null

  const vendors = data?.vendors || [];

  const exportCsv = () => {
    const header = ['Vendor ID', 'Name', 'Category', 'Active', `Payments (last ${data.days} days)`, 'Owed to vendor (INR)', 'Staff'];
    const rows = vendors.map((v) => [
      v.id, v.name, v.category, v.active ? 'yes' : 'no', v.settlement?.payments ?? 0, v.settlement?.paymentsInr ?? 0,
      v.staff.map((s) => s.email).join('; '),
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `naav-bins-vendor-settlement-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <Panel
      title={t('Vendors')}
      subtitle={data
        ? t('Campus counters, their staff and what each is owed for the last {n} days.', { n: data.days })
        : t('Campus counters, their staff and settlement.')}
      actions={
        <div className="flex gap-2">
          <button onClick={exportCsv} disabled={!vendors.length} className={buttonGhost}><Download size={16} /> {t('Export CSV')}</button>
          <button onClick={() => setEditing('new')} className={buttonPrimary}><Plus size={16} /> {t('Add a counter')}</button>
        </div>
      }
    >
      {status === 'loading' && !data && <Loading />}
      {status === 'error' && <LoadError onRetry={reload} />}
      {data && (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {vendors.map((v) => (
            <div key={v.id} className={`row-in lift border rounded-2xl p-5 ${v.active ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-80'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-slate-800 flex items-center gap-2"><Store size={16} aria-hidden="true" /> {localized(v, 'name', lang)}</p>
                  <p className="text-xs text-slate-500 font-mono">{v.id}</p>
                  {v.location && <p className="text-xs text-slate-500 mt-1 flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> {v.location}</p>}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Pill className={v.active ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-100 text-slate-600 border-slate-200'}>{v.active ? t('Open') : t('Switched off')}</Pill>
                  <Pill className="bg-indigo-50 text-indigo-700 border-indigo-200">{t(CATEGORY_LABEL[v.category] || v.category)}</Pill>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-4 text-center">
                <div className="bg-slate-50 rounded-xl p-2">
                  <p className="text-[11px] text-slate-500">{t('Payments')}</p>
                  <p className="font-bold text-slate-800">{formatCount(v.settlement?.payments)}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-2">
                  <p className="text-[11px] text-slate-500">{t('Owed to vendor')}</p>
                  <p className="font-bold text-green-700">{formatInr(v.settlement?.paymentsInr)}</p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-600 flex items-center gap-1 mb-1"><Users size={12} /> {t('Counter staff')} · {t('max ₹{n}/payment', { n: v.max_txn_inr })} · {t('₹{n}/day', { n: v.daily_limit_inr })}</p>
                {v.staff.length === 0
                  ? <p className="text-xs text-slate-400">{t('No staff yet. Give access from Users → a user → Give counter access.')}</p>
                  : <ul className="text-xs text-slate-600 space-y-0.5">{v.staff.map((s) => <li key={s.id} className="truncate">{s.name || '—'} · {s.email}</li>)}</ul>}
              </div>

              <div className="mt-4 flex justify-end">
                <button onClick={() => setEditing(v)} className={buttonGhost}><Pencil size={14} /> {t('Edit')}</button>
              </div>
            </div>
          ))}
          {!vendors.length && <p className="text-sm text-slate-400 p-4">{t('No counters yet. Run server/supabase/003_vendors.sql or add one.')}</p>}
        </div>
      )}
      {editing && (
        <VendorForm
          vendor={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); reload(); }}
        />
      )}
    </Panel>
  );
}
