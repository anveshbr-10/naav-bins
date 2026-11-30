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

const input = 'w-full p-3 rounded-xl border border-gray-300 bg-white text-gray-800 focus:ring-2 focus:ring-green-500 outline-none disabled:opacity-60';
const primaryBtn = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 transition';

function Card({ icon, title, children, id }) {
  return (
    <section id={id} className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800 mb-4">
        {React.createElement(icon, { size: 20, className: 'text-green-600', 'aria-hidden': true })} {title}
      </h2>
      {children}
    </section>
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
        <button type="submit" disabled={saving || unchanged || !name.trim()} className={primaryBtn}>
          {saving && <Loader2 size={16} className="animate-spin" />} {t('Save')}
        </button>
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
        <button type="submit" disabled={saving || unchanged} className={primaryBtn}>
          {saving && <Loader2 size={16} className="animate-spin" />} {t('Save')}
        </button>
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
          <button type="button" onClick={send} disabled={state === 'sending' || !email} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
            {state === 'sending' ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} {t('Send password reset email')}
          </button>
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

  if (!open) {
    return (
      <div>
        <p className="text-sm text-gray-600 mb-3">{t('Permanently delete your account, your recycling history and your campus wallet.')}</p>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-red-600 border border-red-200 hover:bg-red-50">
          <Trash2 size={16} /> {t('Delete my account')}
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={remove} className="space-y-3">
      <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 space-y-1">
        <p className="font-bold">{t('This cannot be undone.')}</p>
        {wallet
          ? <p>{t('You will lose {inr} in your campus wallet and {points} Eco-Points. There are no withdrawals, so spend them first if you can.', { inr: formatInr(wallet.inr), points: formatCount(wallet.points) })}</p>
          : <p className="inline-flex items-center gap-1"><Loader2 size={14} className="animate-spin" /> {t('Checking your balance…')}</p>}
        <p>{t('Your profile, badges and league points are removed. Items you recycled and payments made at counters stay in campus records, without your name.')}</p>
        <p>{t('Your points will no longer count towards your department and hostel totals.')}</p>
      </div>
      <label htmlFor="delete-confirm" className="block text-sm font-semibold text-gray-700">{t('Type DELETE to confirm.')}</label>
      <input id="delete-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={input} disabled={busy} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || typed.trim() !== 'DELETE'} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} {t('Delete my account')}
        </button>
        <button type="button" onClick={() => { setOpen(false); setTyped(''); setError(null); }} disabled={busy} className="px-4 py-2.5 rounded-xl font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50">
          {t('Cancel')}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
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
            {role && <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-green-50 text-green-700 text-xs font-bold">{t(ROLE_LABELS[role] || role)}</span>}
          </div>
        </div>
        <NameForm key={profile?.name} />
      </Card>
      {role === 'user' && (
        <Card icon={Users} title={t('Campus team')}>
          <TeamForm key={`${profile?.department}|${profile?.hostel}`} />
        </Card>
      )}
      {role === 'user' && (
        <Card icon={Trash2} title={t('Delete account')}>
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
      <Card icon={Languages} title={t('Language')}>
        <div className="grid grid-cols-3 gap-2 max-w-sm" role="radiogroup" aria-label={t('Language')}>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={l.code === lang}
              lang={l.code}
              onClick={() => setLang(l.code)}
              className={`px-3 py-2 rounded-xl border text-sm font-semibold transition ${l.code === lang ? 'border-green-600 bg-green-50 text-green-700' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}
            >
              {l.native}
            </button>
          ))}
        </div>
      </Card>
      <Card icon={KeyRound} title={t('Security')}>
        <PasswordReset email={profile?.email || user?.email || ''} />
        <div className="border-t border-gray-100 mt-5 pt-5">
          <button type="button" onClick={logout} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-red-600 border border-red-200 hover:bg-red-50">
            <LogOut size={16} /> {t('Log out')}
          </button>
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
    `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${isActive ? 'bg-white text-green-700 shadow-sm' : 'text-gray-600 hover:text-gray-800'}`;
  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-800 mb-6">{settings ? t('Settings') : t('My profile')}</h1>
        <nav aria-label={t('Account sections')} className="inline-flex gap-1 p-1 rounded-2xl bg-gray-100 mb-6">
          <NavLink to="/profile" replace className={tab}><UserRound size={16} aria-hidden="true" /> {t('Profile')}</NavLink>
          <NavLink to="/settings" replace className={tab}><Settings size={16} aria-hidden="true" /> {t('Settings')}</NavLink>
        </nav>
        {settings ? <SettingsTab /> : <ProfileTab />}
      </div>
    </AppShell>
  );
}
