import { BackButton } from './nav';
import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase, AUTH_REDIRECTS, SOCIAL_PROVIDERS, getEnabledProviders, authErrorMessage } from './supabase';
import { useAuth } from './authContext';
import { ProfileLoadError } from './authPages';
import useSignInTransition, { SIGN_IN_BACKDROP_CLASS } from './useSignInTransition';
import { prefetchRoute } from './routes';
import { Logo, BRAND_NAME } from './brand';
import { useI18n } from './i18n';
import api, { apiErrorMessage, apiStatus } from './api';

// Seconds before another confirmation email can be requested from this screen.
const RESEND_COOLDOWN_S = 60;

// Server-side check that the address can receive the confirmation link. Returns null when it can
// (or when the check is unavailable, so a sleeping server never blocks sign-up), else { text, suggestion }.
async function checkRegistrationEmail(email) {
  try {
    await api.post('/api/auth/check-email', { email }, { timeout: 8000 });
    return null;
  } catch (err) {
    if (apiStatus(err) !== 400) return null;
    return { text: apiErrorMessage(err), suggestion: err.response?.data?.i18n?.params?.suggestion || null };
  }
}
import { LanguageSwitcher } from './layout';
import SocialIcon from './socialIcons';

// ─── Inline Styles ────────────────────────────────────────────────────────────
const styles = `

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  .auth-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: 'Nunito', sans-serif;
    background-color: #0d2a1a;
    position: relative;
    overflow: hidden;
    padding: 20px;
  }

  /* ── Animated floating leaves background ── */
  @keyframes floatLeaf {
    0%   { transform: translateY(100vh) rotate(0deg);    opacity: 0; }
    10%  { opacity: 0.55; }
    90%  { opacity: 0.35; }
    100% { transform: translateY(-120px) rotate(360deg); opacity: 0; }
  }

  .leaf {
    position: fixed;
    bottom: -60px;
    animation: floatLeaf linear infinite;
    opacity: 0;
    pointer-events: none;
    z-index: 1;
  }

  /* ── Card ── */
  .auth-wrapper {
    position: relative;
    z-index: 10;
    background: #fff;
    border-radius: 24px;
    box-shadow: 0 30px 80px rgba(0,0,0,0.5);
    width: 860px;
    max-width: 100%;
    min-height: 560px;
    overflow: hidden;
  }

  /* ── Forms ── */
  .auth-form-box {
    position: absolute;
    top: 0;
    height: 100%;
    width: 50%;
    transition: all 0.65s cubic-bezier(0.77,0,0.18,1);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .login-form-box {
    left: 0;
    z-index: 2;
    opacity: 1;
    pointer-events: auto;
  }
  .register-form-box {
    left: 0;
    z-index: 1;
    opacity: 0;
    pointer-events: none;   /* prevents overlap interaction */
  }

  .auth-wrapper.panel-active .login-form-box {
    transform: translateX(100%);
    opacity: 0;
    pointer-events: none;   /* hide completely */
  }

  .auth-wrapper.panel-active .register-form-box {
    transform: translateX(100%);
    opacity: 1;
    z-index: 5;
    pointer-events: auto;   /* enable only active form */
    animation: showForm 0.65s;
  }

  /* Entrance: the dark backdrop fades in, then the card rises into place. */
  .auth-page { animation: authFade 0.3s ease-out both; }
  .auth-wrapper { animation: authRise 0.5s cubic-bezier(0.22,1,0.36,1) 0.05s both; }
  @keyframes authFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes authRise { from { opacity: 0; transform: translateY(16px) scale(0.98); } to { opacity: 1; transform: none; } }
  @keyframes authFormIn { from { opacity: 0; transform: translateX(var(--from-x, 16px)); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) {
    .auth-page, .auth-wrapper, .auth-form-box { animation: none !important; }
  }

  @keyframes showForm {
    0%, 49.99% { opacity: 0; z-index: 1; }
    50%, 100%  { opacity: 1; z-index: 5; }
  }

  form {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 40px 44px;
    width: 100%;
    text-align: center;
  }

  form h1 {
    font-family: 'Playfair Display', serif;
    font-size: 26px;
    color: #1a3a26;
    margin-bottom: 4px;
  }
  .form-subtitle {
    font-size: 13px;
    color: #5f6f69;
    margin-bottom: 18px;
    font-family: 'Nunito', sans-serif;
  }

  .social-links { display: flex; gap: 12px; margin-bottom: 14px; }
  .social-links button {
    background: transparent;
    cursor: pointer;
    width: 42px; height: 42px;
    border: 2px solid #d4edda;
    border-radius: 50%;
    display: inline-flex; align-items: center; justify-content: center;
    color: #2e7d4f;
    font-size: 15px;
    text-decoration: none;
    transition: all 0.25s;
  }

  .social-links button:disabled { opacity: 0.5; cursor: not-allowed; }
  .social-links button:hover:not(:disabled) {
    background: #2e7d4f;
    border-color: #2e7d4f;
    color: #fff;
    transform: translateY(-3px);
    box-shadow: 0 6px 16px rgba(46,125,79,0.35);
  }

  .divider-row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 14px;
  }

  .form-note {
    width: 100%;
    font-size: 13px;
    line-height: 1.45;
    text-align: left;
    border-radius: 10px;
    padding: 10px 12px;
    margin: 2px 0 10px;
  }
  .form-note.error { background: #fef2f2; color: #b91c1c; }
  .form-note.success { background: #f0fdf4; color: #166534; }
  .form-note button {
    background: none; border: none; padding: 0; margin-left: 4px;
    color: inherit; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer;
  }

  .divider-row span { font-size: 12px; color: #66756f; white-space: nowrap; }
  .divider-line { flex: 1; height: 1px; background: #e5e7eb; }
  .auth-input {
    width: 100%;
    background: #f3f9f5;
    border: 2px solid transparent;
    border-radius: 12px;
    padding: 13px 16px;
    font-size: 14px;
    font-family: 'Nunito', sans-serif;
    margin-bottom: 10px;
    transition: all 0.25s;
    color: #1a3a26;
  }
  .auth-input:focus {
    outline: none;
    border-color: #2e7d4f;
    background: #fff;
    box-shadow: 0 0 0 3px rgba(46,125,79,0.12);
  }
  .auth-input:disabled { opacity: 0.6; cursor: not-allowed; }
  .forgot-link {
    align-self: flex-end;
    font-size: 12px;
    color: #2e7d4f;
    text-decoration: none;
    margin-bottom: 16px;
    transition: color 0.2s;
  }
  .forgot-link:hover { color: #1a5c36; text-decoration: underline; }

  .auth-btn {
    width: 100%;
    background: linear-gradient(135deg, #2e7d4f 0%, #1a5c36 100%);
    color: #fff;
    border: none;
    border-radius: 25px;
    padding: 14px 0;
    font-size: 13px;
    font-weight: 700;
    font-family: 'Nunito', sans-serif;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.3s;
    box-shadow: 0 6px 20px rgba(46,125,79,0.35);
    margin-top: 2px;
  }
  .auth-btn:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 10px 28px rgba(46,125,79,0.45);
  }
  .auth-btn:active:not(:disabled) { transform: translateY(0); }
  .auth-btn:disabled { opacity: 0.65; cursor: not-allowed; }

  .wake-note {
    font-size: 11px;
    color: #66756f;
    margin-top: 10px;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  /* ── Slide Panel ── */
  .slide-panel-wrapper {
    position: absolute;
    top: 0; left: 50%;
    width: 50%; height: 100%;
    overflow: hidden;
    z-index: 100;
    transition: transform 0.65s cubic-bezier(0.77,0,0.18,1);
  }
  .auth-wrapper.panel-active .slide-panel-wrapper { transform: translateX(-100%); }

  .slide-panel {
    background: linear-gradient(145deg, #1b5e34 0%, #2e7d4f 45%, #4caf80 100%);
    position: relative;
    left: -100%;
    height: 100%;
    width: 200%;
    transition: transform 0.65s cubic-bezier(0.77,0,0.18,1);
    overflow: hidden;
  }
  .auth-wrapper.panel-active .slide-panel { transform: translateX(50%); }

  .slide-panel::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image:
      radial-gradient(ellipse at 20% 80%, rgba(255,255,255,0.08) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(255,255,255,0.06) 0%, transparent 60%);
    pointer-events: none;
  }

  .panel-content {
    position: absolute;
    top: 0;
    width: 50%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0 40px;
    text-align: center;
    color: #fff;
    transition: transform 0.65s cubic-bezier(0.77,0,0.18,1);
  }
  .panel-content h1 {
    font-family: 'Playfair Display', serif;
    font-size: 26px;
    color: #fff;
    margin-bottom: 0;
  }
  .panel-content p {
    font-size: 14px;
    font-weight: 300;
    line-height: 1.7;
    margin: 14px 0 26px;
    opacity: 0.9;
    font-family: 'Nunito', sans-serif;
  }

  .panel-content-left  { left: 0;  transform: translateX(-15%); }
  .panel-content-right { right: 0; transform: translateX(0); }
  .auth-wrapper.panel-active .panel-content-left  { transform: translateX(0); }
  .auth-wrapper.panel-active .panel-content-right { transform: translateX(15%); }

  .panel-icon {
    width: 68px; height: 68px;
    background: rgba(255,255,255,0.15);
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    margin-bottom: 18px;
    font-size: 30px;
    border: 1.5px solid rgba(255,255,255,0.3);
  }

  .transparent-btn {
    background: transparent;
    border: 2px solid #fff;
    color: #fff;
    border-radius: 25px;
    padding: 12px 44px;
    font-size: 13px;
    font-weight: 700;
    font-family: 'Nunito', sans-serif;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.3s;
  }
  .transparent-btn:hover { background: rgba(255,255,255,0.18); transform: translateY(-2px); }

  .auth-home {
    position: absolute; top: 20px; left: 60px; z-index: 20;
    border-radius: 12px; text-decoration: none;
  }

  /* ── Dark theme ── */
  .dark .auth-page { background-color: #070d0b; }
  .dark .auth-wrapper { background: #141d1a; box-shadow: 0 30px 80px rgba(0,0,0,0.7); }
  .dark form h1 { color: #e9f0ed; }
  .dark .form-subtitle, .dark .divider-row span, .dark .wake-note, .dark .mobile-switch p { color: #93a39d; }
  .dark .divider-line { background: #31423b; }
  .dark .auth-input { background: #1b2622; color: #e9f0ed; }
  .dark .auth-input::placeholder { color: #93a39d; }
  .dark .auth-input:focus { background: #141d1a; border-color: #4ade80; }
  .dark .social-links button { border-color: #31423b; color: #4ade80; }
  .dark .forgot-link { color: #4ade80; }
  .dark .form-note.error { background: rgba(239,68,68,.14); color: #fca5a5; }
  .dark .form-note.success { background: rgba(34,197,94,.13); color: #86efac; }
  .dark .mobile-switch-btn { color: #4ade80; border-color: #4ade80; }
  /* Same green as the rest of the app's primary buttons ("Scan a bin"). */
  .dark .auth-btn { background: linear-gradient(135deg, #16a34a 0%, #059669 100%); box-shadow: 0 8px 22px -6px rgb(22 163 74 / .45); }
  .dark .auth-btn:hover:not(:disabled) { background: linear-gradient(135deg, #15803d 0%, #047857 100%); }
  .dark .slide-panel { background: linear-gradient(145deg, #14532d 0%, #16a34a 50%, #059669 100%); }
  .dark .social-links button:hover:not(:disabled) { background: #16a34a; border-color: #16a34a; color: #fff; box-shadow: 0 6px 16px rgb(22 163 74 / .35); }
  .dark .auth-input:focus { border-color: #22c55e; box-shadow: 0 0 0 3px rgb(34 197 94 / .15); }
  .dark .mobile-switch-btn:hover { background: #16a34a; border-color: #16a34a; color: #fff; }

  /* ── Mobile ── */
  .mobile-switch { display: none; margin-top: 20px; text-align: center; }

  @keyframes spin { to { transform: rotate(360deg); } }
  .spin { animation: spin 1s linear infinite; }

  @media (max-width: 768px) {
    .auth-page { padding: 84px 16px 24px; align-items: flex-start; }
    .auth-wrapper { min-height: auto; border-radius: 16px; }
    .auth-form-box { position: static !important; width: 100% !important; transform: none !important; opacity: 1 !important; transition: none !important; }
    .register-form-box { display: none; }
    .auth-wrapper.panel-active .login-form-box    { display: none !important; }
    .auth-wrapper.panel-active .register-form-box { display: flex !important; }
    /* Phones: the incoming form slides in from the side it is "coming from". */
    .auth-wrapper.switched .login-form-box { --from-x: -16px; animation: authFormIn 0.3s cubic-bezier(0.22,1,0.36,1) both !important; }
    .auth-wrapper.switched.panel-active .register-form-box { --from-x: 16px; animation: authFormIn 0.3s cubic-bezier(0.22,1,0.36,1) both !important; }
    .slide-panel-wrapper { display: none !important; }
    form { padding: 32px 24px; }
    .mobile-switch { display: block; }
    .mobile-switch p { font-size: 13px; color: #666; margin-bottom: 10px; }
    .mobile-switch-btn {
      background: transparent;
      border: 2px solid #2e7d4f;
      color: #2e7d4f;
      border-radius: 25px;
      padding: 10px 32px;
      font-size: 12px;
      font-weight: 700;
      font-family: 'Nunito', sans-serif;
      letter-spacing: 1px;
      text-transform: uppercase;
      cursor: pointer;
      transition: all 0.25s;
    }
    .mobile-switch-btn:hover { background: #2e7d4f; color: #fff; }
  }
  /* ── Light theme: forest & mint (matches the rest of the app). Dark mode keeps the rules above. ── */
  html:not(.dark) .auth-page { background-color: #eef5f0; background-image: radial-gradient(ellipse at 15% 10%, #dff3e7 0%, transparent 55%), radial-gradient(ellipse at 85% 90%, #d8eedf 0%, transparent 55%); }
  html:not(.dark) .auth-wrapper { box-shadow: 0 2px 6px rgb(11 34 25 / .05), 0 30px 70px -20px rgb(11 34 25 / .28); }
  html:not(.dark) form h1 { color: #0b2219; }
  html:not(.dark) .form-subtitle, html:not(.dark) .divider-row span, html:not(.dark) .wake-note { color: #566a60; }
  html:not(.dark) .divider-line { background: #dde9e2; }
  html:not(.dark) .social-links button { border-color: #cdeedb; color: #0f3d2e; background: #fff; }
  html:not(.dark) .social-links button:hover:not(:disabled) { background: #0f3d2e; border-color: #0f3d2e; color: #fff; box-shadow: 0 6px 16px rgb(15 61 46 / .3); }
  html:not(.dark) .auth-input { background: #eef5f0; color: #0b2219; }
  html:not(.dark) .auth-input::placeholder { color: #66786f; }
  html:not(.dark) .auth-input:focus { background: #fff; border-color: #1a6b4c; box-shadow: 0 0 0 3px rgb(26 107 76 / .15); }
  html:not(.dark) .forgot-link { color: #1a6b4c; }
  html:not(.dark) .forgot-link:hover { color: #0f3d2e; }
  html:not(.dark) .auth-btn { background: #0f3d2e; box-shadow: 0 8px 22px -6px rgb(15 61 46 / .45); }
  html:not(.dark) .auth-btn:hover:not(:disabled) { background: #0a2c21; box-shadow: 0 12px 28px -6px rgb(15 61 46 / .5); }
  html:not(.dark) .slide-panel { background: linear-gradient(150deg, #0a2c21 0%, #0f3d2e 50%, #1f6b4f 100%); }
  html:not(.dark) .slide-panel::before { background: radial-gradient(ellipse at 85% 15%, rgb(255 255 255 / .08) 0%, transparent 55%), radial-gradient(ellipse at 15% 85%, rgb(60 191 99 / .18) 0%, transparent 60%); }
  html:not(.dark) .panel-icon { background: rgb(223 243 231 / .14); border-color: rgb(223 243 231 / .4); }
  html:not(.dark) .transparent-btn { border-color: #fff; color: #fff; }
  html:not(.dark) .transparent-btn:hover { background: #dff3e7; border-color: #dff3e7; color: #0f3d2e; }
  html:not(.dark) .form-note.success { background: #dff3e7; color: #0f3d2e; }
  html:not(.dark) .mobile-switch p { color: #566a60; }
  html:not(.dark) .mobile-switch-btn { border-color: #0f3d2e; color: #0f3d2e; }
  html:not(.dark) .mobile-switch-btn:hover { background: #0f3d2e; color: #fff; }

`;

// ─── Leaf SVG clipart ─────────────────────────────────────────────────────────
const LeafSVG = ({ color, size }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M20 3 C10 3 4 12 4 20 C4 30 12 37 20 37 C28 37 36 30 36 20 C36 12 30 3 20 3 Z"
      fill={color}
    />
    <path d="M20 3 Q23 15 20 37" stroke="rgba(255,255,255,0.3)" strokeWidth="1" fill="none" />
    <path d="M20 14 Q26 18 32 16" stroke="rgba(255,255,255,0.2)" strokeWidth="0.8" fill="none" />
    <path d="M20 20 Q27 22 34 20" stroke="rgba(255,255,255,0.2)" strokeWidth="0.8" fill="none" />
    <path d="M20 26 Q25 27 30 25" stroke="rgba(255,255,255,0.2)" strokeWidth="0.8" fill="none" />
  </svg>
);

const LEAVES = [
  { left: '4%', delay: '0s', dur: '13s', size: 22, color: '#4caf80cc' },
  { left: '13%', delay: '2.8s', dur: '16s', size: 15, color: '#66bb6acc' },
  { left: '25%', delay: '5.2s', dur: '11s', size: 30, color: '#388e3ccc' },
  { left: '38%', delay: '1.1s', dur: '14s', size: 17, color: '#81c784cc' },
  { left: '52%', delay: '7.3s', dur: '15s', size: 24, color: '#4caf80cc' },
  { left: '64%', delay: '3.7s', dur: '10s', size: 19, color: '#66bb6acc' },
  { left: '76%', delay: '6.4s', dur: '17s', size: 28, color: '#2e7d4fcc' },
  { left: '88%', delay: '0.6s', dur: '12s', size: 13, color: '#a5d6a7cc' },
  { left: '95%', delay: '4.5s', dur: '14s', size: 20, color: '#388e3ccc' },
];

// ─── Social login buttons ─────────────────────────────────────────────────────
function SocialButtons({ disabled, onSelect }) {
  const { t } = useI18n();
  return (
    <>
      <div className="social-links">
        {SOCIAL_PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-label={t('Continue with {provider}', { provider: p.label })}
            title={t('Continue with {provider}', { provider: p.label })}
            disabled={disabled}
            onClick={() => onSelect(p)}
          >
            <SocialIcon provider={p.id} />
          </button>
        ))}
      </div>
      <div className="divider-row">
        <div className="divider-line"></div>
        <span>{t('or use your email')}</span>
        <div className="divider-line"></div>
      </div>
    </>
  );
}

function Notice({ notice }) {
  if (!notice) return null;
  return (
    <p className={`form-note ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
      {notice.text}
      {typeof notice.action === 'function' ? notice.action() : notice.action}
    </p>
  );
}

// ─── Shared Auth Component ────────────────────────────────────────────────────
function Auth() {
  const { status, profileStatus, home } = useAuth();
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // /login and /register are the same screen; the URL decides which form is showing, so the
  // tab title, Back button and shared links stay correct while the forms slide between each other.
  const panelActive = pathname === '/register';
  const [switched, setSwitched] = useState(false);
  const setPanelActive = (toRegister) => {
    setSwitched(true);
    navigate(toRegister ? '/register' : '/login', { replace: true });
  };

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginNotice, setLoginNotice] = useState(null);

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regLoading, setRegLoading] = useState(false);
  const [regNotice, setRegNotice] = useState(null);

  const [socialBusy, setSocialBusy] = useState(false);
  const [resendWait, setResendWait] = useState(0);

  useEffect(() => {
    if (resendWait <= 0) return undefined;
    const id = setTimeout(() => setResendWait((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendWait]);

  useSignInTransition();

  // Signed in (password, social or email link): go to the right home once the role is known.
  // The branded sign-in cover stays up until that page is on screen.
  if (status === 'signedIn') {
    if (profileStatus === 'error') return <ProfileLoadError />;
    if (profileStatus === 'ready') return <Navigate to={home} replace />;
    return <div className={SIGN_IN_BACKDROP_CLASS} aria-hidden="true" />;
  }

  // Shows a countdown so people do not burn through the email limit by tapping repeatedly.
  function resendButton(onClick) {
    return (
      <button type="button" onClick={onClick} disabled={resendWait > 0}>
        {resendWait > 0 ? t('Resend link in {n}s', { n: resendWait }) : t('Resend link')}
      </button>
    );
  }

  async function resendConfirmation(email, setNotice = setLoginNotice) {
    if (resendWait > 0) return;
    setResendWait(RESEND_COOLDOWN_S);
    setNotice({ type: 'success', text: t('Sending…') });
    const { error } = await supabase.auth.resend({
      type: 'signup', email, options: { emailRedirectTo: AUTH_REDIRECTS.callback() },
    });
    setNotice(error
      ? { type: 'error', text: authErrorMessage(error) }
      : { type: 'success', text: t('We sent a new confirmation link to {email}.', { email }) });
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginNotice(null);
    setLoginLoading(true);
    prefetchRoute('/dashboard'); // most accounts land there; fetch it while the password is checked
    const email = loginEmail.trim();
    const { error } = await supabase.auth.signInWithPassword({ email, password: loginPassword });
    setLoginLoading(false);
    if (!error) return; // the auth state changes and this screen redirects automatically

    const unconfirmed = error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message || '');
    setLoginNotice({
      type: 'error',
      text: authErrorMessage(error),
      action: unconfirmed
        ? () => resendButton(() => resendConfirmation(email))
        : null,
    });
  }

  async function handleRegister(e) {
    e.preventDefault();
    setRegNotice(null);
    setRegLoading(true);
    const email = regEmail.trim();
    const problem = await checkRegistrationEmail(email);
    if (problem) {
      setRegLoading(false);
      setRegNotice({
        type: 'error',
        text: problem.text,
        action: problem.suggestion
          ? <button type="button" onClick={() => { setRegEmail(problem.suggestion); setRegNotice(null); }}>{t('Use {email}', { email: problem.suggestion })}</button>
          : null,
      });
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password: regPassword,
      options: { data: { name: regName.trim() }, emailRedirectTo: AUTH_REDIRECTS.callback() },
    });
    setRegLoading(false);
    if (error) {
      setRegNotice({ type: 'error', text: authErrorMessage(error) });
      return;
    }
    if (!data.session) {
      setRegPassword('');
      setResendWait(RESEND_COOLDOWN_S);
      setRegNotice({
        type: 'success',
        text: t('Almost done! We sent a confirmation link to {email}. Open it to activate your account. Already registered? Just sign in.', { email }),
        action: () => resendButton(() => resendConfirmation(email, setRegNotice)),
      });
    }
    // If email confirmation is switched off, a session is returned and this screen redirects automatically.
  }

  async function handleSocial(provider, setNotice) {
    setNotice(null);
    setSocialBusy(true);
    try {
      const enabled = await getEnabledProviders();
      if (!enabled[provider.id]) {
        setNotice({ type: 'error', text: t('{provider} sign-in is not available yet. Please use your email and password.', { provider: provider.label }) });
        setSocialBusy(false);
        return;
      }
    } catch { /* provider settings unavailable: try the redirect anyway */ }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: provider.id,
      options: { redirectTo: AUTH_REDIRECTS.callback() },
    });
    if (error) {
      setNotice({ type: 'error', text: authErrorMessage(error) });
      setSocialBusy(false);
    }
    // On success the browser leaves for the provider's sign-in page.
  }

  return (
    <>
      <style>{styles}</style>
      <div className="auth-page auth-surface">
        <div style={{ position: 'absolute', top: 20, left: 12, zIndex: 20 }}><BackButton tone="light" /></div>
        <Link to="/" className="auth-home" aria-label={t('{brand} home', { brand: BRAND_NAME })}>
          <Logo size={34} tone="light" />
        </Link>
        <div style={{ position: 'absolute', top: 20, right: 20, zIndex: 20 }}><LanguageSwitcher tone="light" /></div>
        {/* Floating leaves background */}
        {LEAVES.map((l, i) => (
          <div
            key={i}
            className="leaf"
            aria-hidden="true"
            style={{ left: l.left, animationDelay: l.delay, animationDuration: l.dur }}
          >
            <LeafSVG color={l.color} size={l.size} />
          </div>
        ))}
        <div className={`auth-wrapper${panelActive ? ' panel-active' : ''}${switched ? ' switched' : ''}`}>
          {/* ══ Register Form ══ */}
          <div className="auth-form-box register-form-box">
            <form onSubmit={handleRegister}>
              <h1>{t('Create account')}</h1>
              <p className="form-subtitle">{t('Join {brand} and start earning for recycling', { brand: BRAND_NAME })}</p>
              <SocialButtons disabled={regLoading || socialBusy} onSelect={(p) => handleSocial(p, setRegNotice)} />
              <input
                required type="text"
                className="auth-input"
                placeholder={t('Full name')}
                aria-label={t('Full name')}
                maxLength={60}
                autoComplete="name"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                disabled={regLoading}
              />
              <input
                required type="email"
                className="auth-input"
                placeholder={t('Email address')}
                aria-label={t('Email address')}
                autoComplete="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                disabled={regLoading}
              />
              <input
                required type="password"
                className="auth-input"
                placeholder={t('Password (min 8 characters)')}
                aria-label={t('Password (min 8 characters)')}
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                disabled={regLoading}
              />
              <Notice notice={regNotice} />
              <button type="submit" className="auth-btn" disabled={regLoading || socialBusy}>
                {regLoading
                  ? <><Loader2 size={16} className="spin" /> {t('Signing up…')}</>
                  : t('Sign up')}
              </button>
              {/* Mobile toggle */}
              <div className="mobile-switch">
                <p>{t('Already have an account?')}</p>
                <button type="button" className="mobile-switch-btn" onClick={() => setPanelActive(false)}>
                  {t('Sign in')}
                </button>
              </div>
            </form>
          </div>
          {/* ══ Login Form ══ */}
          <div className="auth-form-box login-form-box">
            <form onSubmit={handleLogin}>
              <h1>{t('Welcome back')}</h1>
              <p className="form-subtitle">{t('Sign in to your {brand} account', { brand: BRAND_NAME })}</p>
              <SocialButtons disabled={loginLoading || socialBusy} onSelect={(p) => handleSocial(p, setLoginNotice)} />
              <input
                required type="email"
                className="auth-input"
                placeholder={t('Email address')}
                aria-label={t('Email address')}
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                disabled={loginLoading}
              />
              <input
                required type="password"
                className="auth-input"
                placeholder={t('Password')}
                aria-label={t('Password')}
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                disabled={loginLoading}
              />
              <Link to="/forgot-password" className="forgot-link">{t('Forgot your password?')}</Link>
              <Notice notice={loginNotice} />
              <button type="submit" className="auth-btn" disabled={loginLoading || socialBusy}>
                {loginLoading
                  ? <><Loader2 size={16} className="spin" /> {t('Signing in…')}</>
                  : t('Sign in')}
              </button>
              {/* Mobile toggle */}
              <div className="mobile-switch">
                <p>{t("Don't have an account?")}</p>
                <button type="button" className="mobile-switch-btn" onClick={() => setPanelActive(true)}>
                  {t('Sign up')}
                </button>
              </div>
            </form>
          </div>
          {/* ══ Sliding Overlay Panel ══ */}
          <div className="slide-panel-wrapper">
            <div className="slide-panel">
              {/* Left side — visible when Register is active */}
              <div className="panel-content panel-content-left">
                <div className="panel-icon">🌿</div>
                <h1>{t('Already have an account?')}</h1>
                <p>{t('Stay connected. Sign in and continue your green journey with {brand}.', { brand: BRAND_NAME })}</p>
                <button className="transparent-btn" onClick={() => setPanelActive(false)}>{t('Sign in')}</button>
              </div>
              {/* Right side — visible by default */}
              <div className="panel-content panel-content-right">
                <div className="panel-icon">♻️</div>
                <h1>{t('Using it for the first time?')}</h1>
                <p>{t('Create an account and make a real impact on your campus environment today.')}</p>
                <button className="transparent-btn" onClick={() => setPanelActive(true)}>{t('Sign up')}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
// ─── Named exports (matches App.jsx imports) ──────────────────────────────────
export default Auth;
