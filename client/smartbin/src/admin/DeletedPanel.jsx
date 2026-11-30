import React from 'react';
import { useI18n } from '../i18n';
import { formatCount, formatDate, formatDateTime, formatInr } from '../format';
import { useAdminData } from './useAdminApi';
import { Panel, Loading, LoadError, Pill } from './ui';

// Security record of students who deleted their account. They no longer appear anywhere in the app;
// this list keeps who they were and their final balances for fraud checks, until the purge date.
export default function DeletedPanel() {
  const { t } = useI18n();
  const { status, data, reload } = useAdminData('/api/admin/deleted-accounts');
  const rows = data?.accounts || [];
  return (
    <Panel
      title={t('Deleted accounts')}
      subtitle={t('Students who deleted their account. Kept only for fraud checks, then removed automatically on the purge date.')}
    >
      {status === 'loading' && !data && <Loading />}
      {status === 'error' && <LoadError onRetry={reload} />}
      {data && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold">
              <tr>
                <th className="p-3">{t('Student')}</th><th className="p-3">{t('Items')}</th><th className="p-3">{t('Eco-Points')}</th>
                <th className="p-3">{t('Wallet')}</th><th className="p-3">{t('Fraud flags')}</th><th className="p-3">{t('Deleted')}</th><th className="p-3">{t('Purge date')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((a) => (
                <tr key={a.id} className="transition-colors duration-150 hover:bg-muted/60">
                  <td className="p-3">
                    <p className="font-semibold text-slate-800">{a.name || '—'}</p>
                    <p className="text-xs text-slate-500">{a.email}</p>
                  </td>
                  <td className="p-3">{formatCount(a.items)}</td>
                  <td className="p-3">{formatCount(a.eco_points + a.pending_points)}</td>
                  <td className="p-3">{formatInr(a.wallet_inr)}</td>
                  <td className="p-3">
                    {a.flag_count > 0
                      ? <Pill className="bg-red-50 text-red-700 border-red-200">{formatCount(a.flag_count)}</Pill>
                      : <span className="text-slate-400">0</span>}
                    {a.was_blocked && <Pill className="ml-1 bg-red-50 text-red-700 border-red-200">{t('Blocked')}</Pill>}
                  </td>
                  <td className="p-3 whitespace-nowrap">{formatDateTime(a.deleted_at)}</td>
                  <td className="p-3 whitespace-nowrap text-slate-500">{formatDate(a.purge_after)}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan="7" className="p-8 text-center text-slate-400">{t('No deleted accounts.')}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
