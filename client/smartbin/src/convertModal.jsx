import React, { useState } from 'react';
import { CheckCircle2, Leaf, ArrowDown, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import api, { apiErrorMessage } from './api';
import { useI18n, tk } from './i18n';
import ResponsiveDialog, { DialogCloseButton } from '@/components/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// Redeem Eco-Points into ₹ in the campus wallet (like turning coins into cash in a UPI app).
// wallet = { points, inr, pointsPerRupee, redeemableInr }
export default function ConvertModal({ wallet, onClose, onConverted }) {
  const { t } = useI18n();
  const rate = wallet.pointsPerRupee || 10;
  const max = wallet.redeemableInr || 0;
  const [amount, setAmount] = useState(String(max));
  const [phase, setPhase] = useState('form'); // form | busy | done
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const busy = phase === 'busy';

  const n = Number(amount);
  const valid = Number.isInteger(n) && n >= 1 && n <= max;
  const quick = [...new Set([10, 50, 100].filter((v) => v < max).concat(max > 0 ? [max] : []))];

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setPhase('busy');
    try {
      const res = await api.post('/api/wallet/convert', { amountInr: n });
      setResult(res.data);
      setPhase('done');
      onConverted?.();
    } catch (err) {
      setError(apiErrorMessage(err, tk('Could not redeem your Eco-Points.')));
      setPhase('form');
    }
  };

  return (
    <ResponsiveDialog
      title={t('Redeem Eco-Points')}
      icon={<Leaf size={20} className="text-emerald-600" aria-hidden="true" />}
      onClose={onClose}
      canClose={!busy}
    >

        {phase !== 'done' ? (
          <form onSubmit={submit} className="space-y-4">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
              <p className="text-xs font-semibold text-emerald-800">{t('You have')}</p>
              <p className="text-3xl font-extrabold text-emerald-700">{wallet.points.toLocaleString('en-IN')} <span className="text-base font-bold">{t('Eco-Points')}</span></p>
              <p className="text-xs text-emerald-800 mt-1">{t('{rate} Eco-Points = ₹1', { rate })}</p>
            </div>

            {max < 1 ? (
              <p className="text-sm text-gray-600">{t('You need at least {n} Eco-Points to redeem ₹1.', { n: rate })}</p>
            ) : (
              <>
                <label className="block">
                  <span className="text-xs font-semibold text-gray-600">{t('Add to wallet (₹)')}</span>
                  <Input type="number" inputMode="numeric" min="1" step="1" max={max} value={amount} onChange={(e) => setAmount(e.target.value)}
                    className="mt-1 h-14 rounded-xl text-2xl font-bold" />
                </label>
                <div className="flex flex-wrap gap-2">
                  {quick.map((a) => (
                    <Button type="button" key={a} variant="secondary" size="sm" shape="pill" onClick={() => setAmount(String(a))} className="font-bold">
                      {a === max ? t('Max ₹{n}', { n: a }) : `₹${a}`}
                    </Button>
                  ))}
                </div>
                <div className="rounded-xl border border-gray-200 p-3 text-sm" aria-live="polite">
                  {valid ? (
                    <div className="flex flex-col items-center gap-1 text-center">
                      <span className="font-bold text-gray-800">−{(n * rate).toLocaleString('en-IN')} {t('Eco-Points')}</span>
                      <ArrowDown size={16} className="text-gray-400" aria-hidden="true" />
                      <span className="font-extrabold text-green-700 text-lg">+₹{n} {t('in your wallet')}</span>
                    </div>
                  ) : (
                    <p className="text-red-600">{t('Enter a whole amount from ₹1 to ₹{max}.', { max })}</p>
                  )}
                </div>
              </>
            )}

            {error && <p role="alert" className="text-sm text-red-600 bg-red-50 rounded-lg p-3">{error}</p>}
            {max >= 1 && (
              <Button type="submit" size="lg" disabled={!valid} loading={busy} className="w-full font-bold">
                {!busy && <Wallet size={18} aria-hidden="true" />} {valid ? t('Redeem ₹{n} to wallet', { n }) : t('Redeem to wallet')}
              </Button>
            )}
            <p className="text-xs text-gray-500 text-center">{t('Wallet money can only be spent at campus counters.')}</p>
          </form>
        ) : (
          <div className="mt-2 text-center" role="status">
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
              <CheckCircle2 className="mx-auto text-green-600" size={56} aria-hidden="true" />
            </motion.div>
            <p className="text-2xl font-extrabold text-gray-900 mt-3">{t('₹{n} added to your wallet', { n: result.converted.inr })}</p>
            <p className="text-sm text-gray-500">{t('Wallet balance ₹{inr} · {points} Eco-Points left', { inr: result.wallet.inr, points: result.wallet.points })}</p>
            <DialogCloseButton size="lg" className="mt-6 w-full font-bold">{t('Done')}</DialogCloseButton>
          </div>
        )}
    </ResponsiveDialog>
  );
}
