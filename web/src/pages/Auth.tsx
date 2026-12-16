import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { LuMailCheck } from 'react-icons/lu';
import { api, ApiError, isDemo } from '../api';
import { useDocumentTitle } from '../lib/hooks';
import { Link, useRouter } from '../lib/router';
import { cn, passwordStrength } from '../lib/format';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { Button, Checkbox, PasswordField, TextField } from '../components/ui';
import { Photo } from '../components/product/Photo';
import { DEMO_ADMIN, DEMO_CUSTOMER_PASSWORD, PHOTOS, pexels } from '@shared/seed';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

function AuthShell({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <div className="container-page pt-8">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-sm border border-line bg-surface lg:grid-cols-2">
        <div className="relative hidden min-h-[620px] bg-sunken lg:block">
          <Photo src={pexels(PHOTOS.auth, 1200)} alt="Dried flowers in a handmade ceramic vase" className="absolute inset-0" sizes="50vw" />
        </div>
        <div className="px-6 py-10 sm:px-12 sm:py-14">
          <h1 className="font-display text-5xl">{title}</h1>
          <p className="mt-2 text-ink-2">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  useDocumentTitle('Sign in');
  const { login } = useAuth();
  const toast = useToast();
  const { navigate, query } = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!EMAIL_RE.test(email)) er.email = 'Enter the email you signed up with.';
    if (!password) er.password = 'Enter your password.';
    setErrors(er);
    setFormError(null);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const u = await login(email, password, remember);
      toast({ kind: 'success', text: `Welcome back, ${u.name.split(' ')[0]}.` });
      navigate(safeNext(query.get('next')) ?? (u.role === 'admin' ? '/admin' : '/account'), { replace: true });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not sign you in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const next = query.get('next');
  return (
    <AuthShell title="Welcome back" subtitle={<>New to Kosha? <Link to={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-accent underline underline-offset-2">Create an account</Link></>}>
      {isDemo && (
        <div className="mb-6 rounded-lg border border-line bg-sunken p-4 text-sm">
          <p className="font-semibold">Demo accounts</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <button type="button" className="rounded-md border border-line bg-surface px-3 py-2 text-left hover:border-ink" onClick={() => { setEmail('ananya@example.com'); setPassword(DEMO_CUSTOMER_PASSWORD); }}>
              <span className="block font-semibold">Customer</span>
              <span className="block text-xs text-muted">ananya@example.com</span>
            </button>
            <button type="button" className="rounded-md border border-line bg-surface px-3 py-2 text-left hover:border-ink" onClick={() => { setEmail(DEMO_ADMIN.email); setPassword(DEMO_ADMIN.password); }}>
              <span className="block font-semibold">Admin</span>
              <span className="block text-xs text-muted">{DEMO_ADMIN.email}</span>
            </button>
          </div>
        </div>
      )}
      <form onSubmit={submit} className="space-y-5" noValidate>
        {formError && <p role="alert" className="rounded-lg bg-bad-soft p-3 text-sm text-bad">{formError}</p>}
        <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} autoComplete="email" />
        <PasswordField label="Password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} autoComplete="current-password" />
        <div className="flex items-center justify-between">
          <Checkbox label="Remember me" checked={remember} onChange={setRemember} />
          <Link to="/forgot-password" className="text-sm font-semibold text-accent underline underline-offset-2">Forgot password?</Link>
        </div>
        <Button type="submit" block size="lg" loading={busy}>Sign in</Button>
      </form>
    </AuthShell>
  );
}

export function Signup() {
  useDocumentTitle('Create account');
  const { signup } = useAuth();
  const toast = useToast();
  const { navigate, query } = useRouter();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const strength = passwordStrength(f.password);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().length < 2) er.name = 'Enter your full name.';
    if (!EMAIL_RE.test(f.email)) er.email = 'Enter a valid email, like name@example.com.';
    if (f.phone && !/^[6-9]\d{9}$/.test(f.phone.replace(/\D/g, '').slice(-10))) er.phone = 'Enter a 10-digit Indian mobile number, or leave it blank.';
    if (f.password.length < 8) er.password = 'Use at least 8 characters.';
    else if (strength.score < 2) er.password = 'Add uppercase letters, numbers or symbols to strengthen it.';
    if (f.confirm !== f.password) er.confirm = 'Passwords do not match.';
    if (!terms) er.terms = 'Please accept the terms to continue.';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await signup({ name: f.name, email: f.email, phone: f.phone || undefined, password: f.password });
      toast({ kind: 'success', text: isDemo ? 'Account created. Welcome to Kosha.' : 'Account created. Check your inbox to verify your email.' });
      navigate(safeNext(query.get('next')) ?? '/account', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else toast({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const meterColor = ['bg-line', 'bg-bad', 'bg-warn', 'bg-good', 'bg-good'][strength.score];
  return (
    <AuthShell title="Create your account" subtitle={<>Already have one? <Link to="/login" className="font-semibold text-accent underline underline-offset-2">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <TextField label="Full name" value={f.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <TextField label="Email" type="email" value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <TextField label="Mobile number" optional value={f.phone} onChange={set('phone')} error={errors.phone} inputMode="tel" autoComplete="tel" hint="Used only for delivery updates." />
        <div>
          <PasswordField label="Password" value={f.password} onChange={set('password')} error={errors.password} autoComplete="new-password" hint="At least 8 characters, with a mix of letters, numbers and symbols." />
          {f.password && (
            <div className="mt-2 flex items-center gap-3" aria-live="polite">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} className={cn('h-1.5 flex-1 rounded-full', i <= strength.score ? meterColor : 'bg-line')} />
                ))}
              </div>
              <span className="text-xs font-semibold text-ink-2">{strength.label}</span>
            </div>
          )}
        </div>
        <PasswordField label="Confirm password" value={f.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />
        <div>
          <Checkbox
            checked={terms}
            onChange={setTerms}
            label={<>I agree to the <Link to="/policy/terms" className="underline">terms & conditions</Link> and <Link to="/policy/privacy" className="underline">privacy policy</Link>.</>}
          />
          {errors.terms && <p className="mt-1 text-[0.8rem] text-bad">{errors.terms}</p>}
        </div>
        <Button type="submit" block size="lg" loading={busy}>Create account</Button>
      </form>
    </AuthShell>
  );
}

export function ForgotPassword() {
  useDocumentTitle('Reset password');
  const toast = useToast();
  const { navigate } = useRouter();
  const [stage, setStage] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [devToken, setDevToken] = useState<string | undefined>();
  const [token, setToken] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const request = async (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) return setErr({ email: 'Enter the email on your account.' });
    setErr({});
    setBusy(true);
    try {
      const r = await api.requestPasswordReset(email);
      setDevToken(r.devResetToken);
      setStage('reset');
    } finally {
      setBusy(false);
    }
  };
  const reset = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!token.trim()) er.token = 'Enter the code from your email.';
    if (pw.length < 8) er.pw = 'Use at least 8 characters.';
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await api.resetPassword(token, pw);
      toast({ kind: 'success', text: 'Password updated. Sign in with your new password.' });
      navigate('/login');
    } catch (e2) {
      setErr({ token: (e2 as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle={<>Remembered it? <Link to="/login" className="font-semibold text-accent underline underline-offset-2">Back to sign in</Link></>}>
      {stage === 'request' ? (
        <form onSubmit={request} className="space-y-5" noValidate>
          <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={err.email} autoComplete="email" />
          <Button type="submit" block size="lg" loading={busy}>Send reset code</Button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-5" noValidate>
          <div className="flex gap-3 rounded-lg bg-accent-soft p-4 text-sm">
            <LuMailCheck size={20} className="shrink-0 text-accent" />
            <p>If an account exists for <strong>{email}</strong>, we have sent a 6-character reset code. It expires in 30 minutes.</p>
          </div>
          {devToken && (
            <p className="rounded-lg border border-warn/40 bg-warn-soft p-3 text-sm text-warn">
              Demo mode has no mail server, so here is the code that would have been emailed: <strong className="font-mono tracking-widest">{devToken}</strong>
            </p>
          )}
          <TextField label="Reset code" value={token} onChange={(e) => setToken(e.target.value.toUpperCase())} error={err.token} autoComplete="one-time-code" />
          <PasswordField label="New password" value={pw} onChange={(e) => setPw(e.target.value)} error={err.pw} autoComplete="new-password" />
          <Button type="submit" block size="lg" loading={busy}>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}
