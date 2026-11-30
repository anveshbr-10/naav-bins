import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { UserRound, Settings, Users, KeyRound, LogOut, Loader2, Check, Mail, Palette, Languages, Trash2 } from 'lucide-react';
import { formatInr, formatCount } from './format';
import api, { apiErrorMessage } from './api';
import { supabase, AUTH_REDIRECTS, authErrorMessage } from './supabase';
import { useAuth } from './authContext';
import { useI18n, localized, LANGUAGES, tk } from './i18n';
import AppShell, { Avatar, ThemeChooser } from './layout';
import { ROLE_LABELS } from './account';
import { useLogout } from './logout';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Reveal } from '@/components/Motion';
import { indicatorTransition } from '@/lib/motion';

const input = 'w-full h-11 px-3 rounded-xl border border-input bg-background text-foreground shadow-sm transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

function Card({ icon, title, children, id, delay = 0 }) {
  return (
    <Reveal as="section" delay={delay} id={id} className="bg-card border border-border rounded-2xl p-5 sm:p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800 mb-4">
        {React.createElement(icon, { size: 20, className: 'text-green-600', 'aria-hidden': true })} {title}
      </h2>
      {children}
    </Reveal>
  );
}

function Status({ error, saved }) {
  const { t } = useI18n();
  if (error) return <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>;
  if (saved) return <p role="status" className="text-sm text-green-700 mt-2 inline-flex items-center gap-1"><Check size={16} /> {t('Saved')}</p>;
  return null;
}

function NameForm() {
  const { profile, reloadProfile } = useAuth();
  const { t } = useI18n();
  const [name, setName] = useState(profile?.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setError(null); setSaved(false);
    try {
      await api.post('/api/me/profile', { name: name.trim() });
      setSaved(true);
      toast.success(t('Saved'));
      reloadProfile();
    } catch (err) {
      setError(apiErrorMessage(err, tk('Could not save. Please try again.')));
    } finally {
      setSaving(false);
    }
  };

  const unchanged = name.trim() === (profile?.name || '');
  return (
    <form onSubmit={save}>
      <label htmlFor="profile-name" className="block text-sm font-semibold text-gray-700 mb-1">{t('Display name')}</label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input id="profile-name" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setSaved(false); }} className={input} disabled={saving} />
        <Button type="submit" disabled={unchanged || !name.trim()} loading={saving} className="h-11 px-5 font-bold">
          {t('Save')}
        </Button>
      </div>
      <Status error={error} saved={saved} />
    </form>
  );
}

function TeamForm() {
  const { profile, reloadProfile } = useAuth();
  const { t, lang } = useI18n();
  const [groups, setGroups] = useState(null);
  const [department, setDepartment] = useState(profile?.department || '');
  const [hostel, setHostel] = useState(profile?.hostel || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/api/campus-groups').then((res) => setGroups(res.data.groups || [])).catch(() => setGroups([]));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setError(null); setSaved(false);
    try {
      await api.post('/api/me/profile', { department: department || null, hostel: hostel || null });
      setSaved(true);
      toast.success(t('Saved'));
      reloadProfile();
    } catch (err) {
      setError(apiErrorMessage(err, tk('Could not save. Please try again.')));
    } finally {
      setSaving(false);
    }
  };

  const options = (kind) => (groups || []).filter((g) => g.kind === kind);
  const unchanged = (department || null) === (profile?.department || null) && (hostel || null) === (profile?.hostel || null);
  return (
    <form onSubmit={save}>
      <p className="text-sm text-gray-600 mb-4">{t('Every item you recycle also scores for your department and hostel in the weekly leagues.')}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block">
          <span className="block text-sm font-semibold text-gray-700 mb-1">{t('Department')}</span>
          <select value={department} onChange={(e) => { setDepartment(e.target.value); setSaved(false); }} className={input} disabled={!groups || saving}>
            <option value="">{t('Not set')}</option>
            {options('department').map((g) => <option key={g.id} value={g.id}>{localized(g, 'name', lang)}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-sm font-semibold text-gray-700 mb-1">{t('Hostel')}</span>
          <select value={hostel} onChange={(e) => { setHostel(e.target.value); setSaved(false); }} className={input} disabled={!groups || saving}>
            <option value="">{t('Not set')}</option>
            {options('hostel').map((g) => <option key={g.id} value={g.id}>{localized(g, 'name', lang)}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3">
        <Button type="submit" disabled={unchanged} loading={saving} className="h-11 px-5 font-bold">
          {t('Save')}
        </Button>
      </div>
      <Status error={error} saved={saved} />
    </form>
  );
}

function PasswordReset({ email }) {
  const { t } = useI18n();
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);
  const send = async () => {
    setState('sending'); setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: AUTH_REDIRECTS.resetPassword() });
    if (err) { setError(authErrorMessage(err)); setState('idle'); } else setState('sent');
  };
  return (
    <div>
      <p className="text-sm text-gray-600 mb-3">{t('We will email you a link to choose a new password.')}</p>
      {state === 'sent'
        ? <p role="status" className="text-sm text-green-700 inline-flex items-center gap-1"><Mail size={16} /> {t('Check your inbox for the reset link.')}</p>
        : (
          <Button type="button" variant="outline" onClick={send} disabled={!email} loading={state === 'sending'} className="h-11">
            {state !== 'sending' && <KeyRound size={16} aria-hidden="true" />} {t('Send password reset email')}
          </Button>
        )}
      {error && <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>}
    </div>
  );
}

// Delete my account (students only). Shows what will be lost and asks for a typed DELETE.
function DeleteAccount() {
  const { t } = useI18n();
  const logout = useLogout();
  const [wallet, setWallet] = useState(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open || wallet) return;
    api.get('/api/wallet').then((res) => setWallet(res.data.wallet || { inr: 0, points: 0 })).catch(() => setWallet({ inr: 0, points: 0 }));
  }, [open, wallet]);

  const remove = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api.post('/api/me/delete', { confirm: typed.trim() });
      await logout();
    } catch (err) {
      setError(apiErrorMessage(err, tk('Could not delete your account. Please try again.')));
      setBusy(false);
    }
  };

  const close = (next) => {
    if (next || busy) return;
    setOpen(false); setTyped(''); setError(null);
  };

  return (
    <div>
      <p className="text-sm text-gray-600 mb-3">{t('Permanently delete your account, your recycling history and your campus wallet.')}</p>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} className="h-11 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive">
        <Trash2 size={16} aria-hidden="true" /> {t('Delete my account')}
      </Button>
      <AlertDialog open={open} onOpenChange={close}>
        <AlertDialogContent className="rounded-2xl max-h-[90dvh] overflow-y-auto">
          <form onSubmit={remove} className="space-y-4">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-destructive"><Trash2 size={20} aria-hidden="true" /> {t('Delete account')}</AlertDialogTitle>
              <AlertDialogDescription className="font-bold text-foreground">{t('This cannot be undone.')}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 space-y-1">
              {wallet
                ? <p>{t('You will lose {inr} in your campus wallet and {points} Eco-Points. There are no withdrawals, so spend them first if you can.', { inr: formatInr(wallet.inr), points: formatCount(wallet.points) })}</p>
                : <p className="inline-flex items-center gap-1"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> {t('Checking your balance…')}</p>}
              <p>{t('Your profile, badges and league points are removed. Items you recycled and payments made at counters stay in campus records, without your name.')}</p>
              <p>{t('Your points will no longer count towards your department and hostel totals.')}</p>
            </div>
            <div>
              <label htmlFor="delete-confirm" className="block text-sm font-semibold text-gray-700 mb-1">{t('Type DELETE to confirm.')}</label>
              <input id="delete-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={input} disabled={busy} />
            </div>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel type="button" disabled={busy} className="h-11 rounded-xl">{t('Cancel')}</AlertDialogCancel>
              <Button type="submit" variant="destructive" disabled={typed.trim() !== 'DELETE'} loading={busy} className="h-11 font-bold">
                {!busy && <Trash2 size={16} aria-hidden="true" />} {t('Delete my account')}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProfileTab() {
  const { user, profile } = useAuth();
  const { t } = useI18n();
  const email = profile?.email || user?.email || '';
  const role = profile?.role;
  return (
    <div className="space-y-6">
      <Card icon={UserRound} title={t('Account')}>
        <div className="flex items-center gap-4 mb-6">
          <Avatar name={profile?.name} email={email} size={64} />
          <div className="min-w-0">
            <p className="text-xl font-bold text-gray-800 truncate">{profile?.name || email}</p>
            <p className="text-sm text-gray-500 truncate">{email}</p>
            {role && <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{t(ROLE_LABELS[role] || role)}</span>}
          </div>
        </div>
        <NameForm key={profile?.name} />
      </Card>
      {role === 'user' && (
        <Card icon={Users} title={t('Campus team')} delay={0.05}>
          <TeamForm key={`${profile?.department}|${profile?.hostel}`} />
        </Card>
      )}
      {role === 'user' && (
        <Card icon={Trash2} title={t('Delete account')} delay={0.1}>
          <DeleteAccount />
        </Card>
      )}
    </div>
  );
}

function SettingsTab() {
  const { user, profile } = useAuth();
  const { t, lang, setLang } = useI18n();
  const logout = useLogout();
  return (
    <div className="space-y-6">
      <Card icon={Palette} title={t('Appearance')}>
        <p className="text-sm text-gray-600 mb-3">{t('Choose a theme, or follow your device setting.')}</p>
        <ThemeChooser className="max-w-sm" />
      </Card>
      <Card icon={Languages} title={t('Language')} delay={0.05}>
        <div className="grid grid-cols-3 gap-2 max-w-sm" role="radiogroup" aria-label={t('Language')}>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={l.code === lang}
              lang={l.code}
              onClick={() => setLang(l.code)}
              className={`relative px-3 py-2 rounded-xl border text-sm font-semibold transition-colors ${l.code === lang ? 'border-primary text-primary' : 'border-border text-gray-700 hover:bg-accent'}`}
            >
              {l.code === lang && <motion.span layoutId="settings-lang" transition={indicatorTransition} className="absolute inset-0 rounded-[11px] bg-primary/10" aria-hidden="true" />}
              <span className="relative">{l.native}</span>
            </button>
          ))}
        </div>
      </Card>
      <Card icon={KeyRound} title={t('Security')} delay={0.1}>
        <PasswordReset email={profile?.email || user?.email || ''} />
        <div className="border-t border-gray-100 mt-5 pt-5">
          <Button type="button" variant="outline" onClick={logout} className="h-11 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive">
            <LogOut size={16} aria-hidden="true" /> {t('Log out')}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default function ProfilePage() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const settings = pathname === '/settings';
  const tab = ({ isActive }) =>
    `relative inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`;
  const pill = (isActive) => isActive && <motion.span layoutId="profile-tab" transition={indicatorTransition} className="absolute inset-0 rounded-xl bg-card shadow-sm" aria-hidden="true" />;
  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-800 mb-6">{settings ? t('Settings') : t('My profile')}</h1>
        <nav aria-label={t('Account sections')} className="inline-flex gap-1 p-1 rounded-2xl bg-muted mb-6">
          <NavLink to="/profile" replace className={tab}>{({ isActive }) => <>{pill(isActive)}<span className="relative inline-flex items-center gap-2"><UserRound size={16} aria-hidden="true" /> {t('Profile')}</span></>}</NavLink>
          <NavLink to="/settings" replace className={tab}>{({ isActive }) => <>{pill(isActive)}<span className="relative inline-flex items-center gap-2"><Settings size={16} aria-hidden="true" /> {t('Settings')}</span></>}</NavLink>
        </nav>
        {settings ? <SettingsTab /> : <ProfileTab />}
      </div>
    </AppShell>
  );
}
