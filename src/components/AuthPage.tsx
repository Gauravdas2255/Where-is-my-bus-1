import React, { useState } from 'react';
import { createUserWithEmailAndPassword, deleteUser, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { ArrowRight, Building2, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Account, UserRole } from '../types/transit';
import { setSignupInProgress } from '../authFlow';

interface ActiveCompany {
  companyId: string;
  companyName: string;
}

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:10000'
).replace(/\/+$/, '');

type AuthMode = 'login' | 'signup' | 'reset';

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)', short: 'IN +91' },
  { code: '+1', label: 'USA / Canada (+1)', short: 'US +1' },
  { code: '+44', label: 'United Kingdom (+44)', short: 'UK +44' },
  { code: '+971', label: 'UAE (+971)', short: 'AE +971' },
  { code: '+977', label: 'Nepal (+977)', short: 'NP +977' },
  { code: '+880', label: 'Bangladesh (+880)', short: 'BD +880' },
  { code: '+94', label: 'Sri Lanka (+94)', short: 'LK +94' },
  { code: '+65', label: 'Singapore (+65)', short: 'SG +65' },
  { code: '+61', label: 'Australia (+61)', short: 'AU +61' },
  { code: '+49', label: 'Germany (+49)', short: 'DE +49' },
  { code: '+33', label: 'France (+33)', short: 'FR +33' },
  { code: '+81', label: 'Japan (+81)', short: 'JP +81' },
  { code: '+966', label: 'Saudi Arabia (+966)', short: 'SA +966' },
];



function normalizePhone(val: string): string {
  return val.replace(/\D/g, '');
}

function matchesIdentifier(acc: Account, identifier: string): boolean {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) return acc.email === trimmed.toLowerCase();
  const inputDigits = normalizePhone(trimmed);
  if (!inputDigits) return false;
  const savedDigits = acc.phoneDigits || normalizePhone(acc.phone);
  if (!savedDigits) return false;
  return savedDigits === inputDigits || (inputDigits.length >= 7 && savedDigits.endsWith(inputDigits));
}

export const AuthPage: React.FC = () => {
  const { setAccount, setActivePage, language, authPrompt, authRole, setAuthRole, authMode, setAuthMode } = useApp();
  const hi = language === 'hi';

  const [mode, setMode] = useState<AuthMode>(authMode);
  const [message, setMessage] = useState<{ text: string; type: 'error' | 'success' } | null>(null);

  // Login / Reset state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Signup state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<UserRole>(authRole || 'Passenger');
  const [driverCompanies, setDriverCompanies] = useState<ActiveCompany[]>([]);
const [driverCompanyId, setDriverCompanyId] = useState('');
const [driverCompaniesLoading, setDriverCompaniesLoading] = useState(false);
const [driverCompaniesError, setDriverCompaniesError] = useState('');
  const [operatorCompany, setOperatorCompany] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [showLoginPass, setShowLoginPass] = useState(false);

  React.useEffect(() => {
    setMode(authMode);
    setMessage(null);
  }, [authMode]);

  React.useEffect(() => {
    if (authRole) {
      setRole(authRole);
      setMessage(null);
    }
  }, [authRole]);
  React.useEffect(() => {
  if (role !== 'Driver' && role !== 'Conductor') return;

  const controller = new AbortController();

  const loadCompanies = async () => {
    setDriverCompaniesLoading(true);
    setDriverCompaniesError('');

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/companies`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error('Unable to load registered companies.');
      }

      const data = await response.json();

      const companies: ActiveCompany[] = Array.isArray(data.companies)
        ? data.companies.filter(
            (company: ActiveCompany) =>
              typeof company.companyId === 'string' &&
              typeof company.companyName === 'string' &&
              company.companyId.trim() &&
              company.companyName.trim()
          )
        : [];

      setDriverCompanies(companies);

      setDriverCompanyId((current) =>
        companies.some((company) => company.companyId === current)
          ? current
          : companies[0]?.companyId || ''
      );

      if (companies.length === 0) {
        setDriverCompaniesError(
          'No active registered companies are currently available.'
        );
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        console.error('Company loading failed:', error);
        setDriverCompanies([]);
        setDriverCompanyId('');
        setDriverCompaniesError(
          'Could not load companies. Please try again.'
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setDriverCompaniesLoading(false);
      }
    }
  };

  loadCompanies();

  return () => controller.abort();
}, [role]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const loginEmail = identifier.trim().toLowerCase();

    if (!loginEmail.includes('@')) {
      setMessage({
        type: 'error',
        text: 'Please sign in using your registered email address.',
      });
      return;
    }

    try {
      const credential = await signInWithEmailAndPassword(auth, loginEmail, password);
      const profileSnapshot = await getDoc(doc(db, 'users', credential.user.uid));

      if (!profileSnapshot.exists()) {
        await signOut(auth);
        throw new Error('Your user profile was not found. Please contact the administrator.');
      }

      const profile = profileSnapshot.data();
      const allowedRoles: UserRole[] = ['Passenger', 'Driver', 'Operator', 'Admin'];

      if (!allowedRoles.includes(profile.role)) {
        await signOut(auth);
        throw new Error('Your account has an invalid role.');
      }

      if (profile.status === 'pending') {
  await signOut(auth);
  throw new Error(
    'Your account is awaiting Admin approval. Please try logging in after approval.'
  );
}

if (profile.status !== 'active') {
  await signOut(auth);
  throw new Error(
    'Your account is not active. Please contact the administrator.'
  );
}

      const verifiedRole = profile.role as UserRole;

      if (authRole && authRole !== verifiedRole) {
        await signOut(auth);
        throw new Error(`This account is not registered as ${authRole}.`);
      }
      const account: Account = {
      uid: credential.user.uid,
      name: profile.name || credential.user.displayName || 'User',
        email: credential.user.email || loginEmail,
        phone: profile.phone || '',
        phoneDigits: profile.phoneDigits || '',
        role: verifiedRole,
        ...(profile.companyName ? { companyName: profile.companyName } : {}),
      };

      setAccount(account);
      setActivePage('workspace');
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Login failed. Please try again.',
      });
    }
  };


const handleSignup = async (e: React.FormEvent) => {
  e.preventDefault();
  setMessage(null);

  const trimmedName = name.trim();
  const signupEmail = email.trim().toLowerCase();
  const localDigits = normalizePhone(phone);
  const codeDigits = normalizePhone(countryCode);
  const phoneDigits = `${codeDigits}${localDigits}`;

  if (!trimmedName) {
    setMessage({ type: 'error', text: 'Please enter your full name.' });
    return;
  }

  if (!signupEmail || !signupEmail.includes('@')) {
    setMessage({ type: 'error', text: 'Please enter a valid email address.' });
    return;
  }

  if (localDigits.length < 7 || localDigits.length > 15) {
    setMessage({ type: 'error', text: 'Enter a valid 7–15 digit mobile number.' });
    return;
  }

  if (password.length < 6) {
    setMessage({ type: 'error', text: 'Password must be at least 6 characters.' });
    return;
  }

  if (password !== confirmPassword) {
    setMessage({ type: 'error', text: 'Passwords do not match.' });
    return;
  }

  if (role === 'Admin') {
    setMessage({
      type: 'error',
      text: 'Admin accounts cannot be created through public signup.',
    });
    return;
  }

  if (role === 'Operator' && !operatorCompany.trim()) {
  setMessage({
    type: 'error',
    text: 'Please enter your company name.',
  });
  return;
}

 if (
  (role === 'Driver' || role === 'Conductor') &&
  !driverCompanies.some(
    (company) => company.companyId === driverCompanyId
  )
) {
  setMessage({
    type: 'error',
    text: 'Please select a valid active registered company.',
  });
  return;
}
  setSignupInProgress(true);
  let createdUser = null;

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      signupEmail,
      password
    );

    createdUser = credential.user;

    const accountStatus = role === 'Passenger' ? 'active' : 'pending';

    const profileData = {
      name: trimmedName,
      email: signupEmail,
      phone: `${countryCode} ${phone.trim()}`,
      phoneDigits,
      role,
      status: accountStatus,
      createdAt: serverTimestamp(),
     ...(['Driver', 'Conductor'].includes(role)
  ? {
      companyId: driverCompanyId,
      companyName: driverCompanies.find(
        (company) => company.companyId === driverCompanyId
      )!.companyName,
    }
  : {}),
...(role === 'Operator'
  ? { companyName: operatorCompany.trim() }
  : {}),
    };


    try {
      await setDoc(
        doc(db, 'users', credential.user.uid),
        profileData
      );
    } catch (profileError) {
      await deleteUser(credential.user);
      await signOut(auth);
      throw profileError;
    }
    finally {
    setSignupInProgress(false);
  }

    if (role === 'Passenger') {
      const account: Account = {
        uid: credential.user.uid,
        name: trimmedName,
        email: signupEmail,
        phone: `${countryCode} ${phone.trim()}`,
        phoneDigits,
        role: 'Passenger',
      };

      setAccount(account);
      setActivePage('workspace');
      return;
    }

    await signOut(auth);

    setMessage({
      type: 'success',
      text: `Your ${role} registration was successful. Your account is awaiting Admin approval. You can log in after approval.`,
    });

    setPassword('');
    setConfirmPassword('');
  } catch (error) {
    if (createdUser && auth.currentUser?.uid === createdUser.uid) {
      try {
        await signOut(auth);
      } catch {
        // Ignore cleanup errors.
      }
    }

    setMessage({
      type: 'error',
      text: error instanceof Error
        ? error.message
        : 'Registration failed. Please try again.',
    });
  }
};


  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const resetEmail = identifier.trim().toLowerCase();

    if (!resetEmail.includes('@')) {
      setMessage({
        type: 'error',
        text: 'Please enter your registered email address.',
      });
      return;
    }

    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setMessage({
        type: 'success',
        text: 'Password reset email sent. Please check your inbox.',
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not send the reset email.',
      });
    }
  };
  return (
    <div className="min-h-[calc(100dvh-140px)] flex items-center justify-center p-4 sm:p-6 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-[900px] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid md:grid-cols-[0.85fr_1.15fr] shadow-sm">
        {/* Brand Side Panel */}
        <div className="p-6 sm:p-10 bg-gradient-to-br from-[#eaf3ff] via-[#f5f9ff] to-[#eef6e6] dark:from-[#15243a] dark:via-[#17253a] dark:to-[#1d2c20] flex flex-col items-center justify-center text-center space-y-3 sm:space-y-4">
          <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl bg-white p-2.5 border border-slate-200/80 shadow-sm flex items-center justify-center">
            <img
              src="/assets/aistudio/logo.png_37446751.png"
              alt="Where Is My Bus logo"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <h2 className="text-xl font-bold text-[#092766] dark:text-white">
            {hi ? 'à¤®à¥‡à¤°à¥€ à¤¬à¤¸ à¤•à¤¹à¤¾à¤ à¤¹à¥ˆ' : 'Where Is My Bus'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xs leading-relaxed">
            {hi
              ? 'à¤µà¤¿à¤¶à¥à¤µà¤¾à¤¸ à¤•à¥‡ à¤¸à¤¾à¤¥ à¤¯à¤¾à¤¤à¥à¤°à¤¾ à¤•à¤°à¥‡à¤‚à¥¤ à¤¹à¤° à¤¸à¤«à¤¼à¤° à¤•à¥‹ à¤°à¤¿à¤¯à¤² à¤Ÿà¤¾à¤‡à¤® à¤®à¥‡à¤‚ à¤Ÿà¥à¤°à¥ˆà¤• à¤•à¤°à¥‡à¤‚à¥¤'
              : 'Travel with confidence. Track every journey in real time.'}
          </p>
        </div>

        {/* Form Side Panel */}
        <div className="p-5 sm:p-8 lg:p-10 flex flex-col justify-center min-w-0">
          <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6 w-full max-w-[260px]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setAuthMode('login');
                setMessage(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-colors ${
                mode === 'login' || mode === 'reset'
                  ? 'bg-white dark:bg-slate-950 text-[#1769df] dark:text-[#79aaff] shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {hi ? 'à¤²à¥‰à¤— à¤‡à¤¨' : 'Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setAuthMode('signup');
                setMessage(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-colors ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-950 text-[#1769df] dark:text-[#79aaff] shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {hi ? 'à¤¸à¤¾à¤‡à¤¨ à¤…à¤ª' : 'Sign up'}
            </button>
          </div>

          {authPrompt && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-slate-800 text-xs font-medium text-[#092766] dark:text-blue-200">
              {hi
                ? 'à¤¬à¤¸ à¤Ÿà¥à¤°à¥ˆà¤•à¤¿à¤‚à¤— à¤¶à¥à¤°à¥‚ à¤•à¤°à¤¨à¥‡ à¤•à¥‡ à¤²à¤¿à¤ à¤•à¥ƒà¤ªà¤¯à¤¾ à¤ªà¤¹à¤²à¥‡ à¤¯à¤¾à¤¤à¥à¤°à¥€ à¤…à¤¨à¥à¤­à¤¾à¤— à¤®à¥‡à¤‚ à¤²à¥‰à¤— à¤‡à¤¨ à¤•à¤°à¥‡à¤‚à¥¤'
                : 'Please log in first to enter the Passenger section and track live buses.'}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold mb-3">
                  {(['Driver', 'Operator', 'Admin', 'Passenger'] as UserRole[]).map((r) => {
                    const isCur = (authRole || 'Passenger') === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setAuthRole(r);
                          setRole(r);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-center transition-colors text-[11px] truncate ${
                          isCur
                            ? 'bg-[#1769df] text-white shadow-xs font-bold'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {r === 'Driver' ? (hi ? 'à¤šà¤¾à¤²à¤•' : 'Driver') : r === 'Operator' ? (hi ? 'à¤¸à¤‚à¤šà¤¾à¤²à¤•' : 'Operator') : r === 'Admin' ? (hi ? 'à¤à¤¡à¤®à¤¿à¤¨' : 'Admin') : (hi ? 'à¤¯à¤¾à¤¤à¥à¤°à¥€' : 'Passenger')}
                      </button>
                    );
                  })}
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold text-[#092766] dark:text-white tracking-tight">
                  {authRole === 'Driver'
                    ? (hi ? 'à¤šà¤¾à¤²à¤• à¤²à¥‰à¤—à¤¿à¤¨' : 'Driver Login')
                    : authRole === 'Operator'
                      ? (hi ? 'à¤¸à¤‚à¤šà¤¾à¤²à¤• à¤²à¥‰à¤—à¤¿à¤¨' : 'Operator Login')
                      : authRole === 'Admin'
                        ? (hi ? 'à¤à¤¡à¤®à¤¿à¤¨ à¤²à¥‰à¤—à¤¿à¤¨' : 'Admin Login')
                        : (hi ? 'à¤¯à¤¾à¤¤à¥à¤°à¥€ à¤²à¥‰à¤—à¤¿à¤¨' : 'Login')}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {authRole === 'Driver'
                    ? (hi ? 'à¤šà¤¾à¤²à¤• à¤•à¤‚à¤¸à¥‹à¤² à¤”à¤° à¤²à¤¾à¤‡à¤µ à¤¬à¤¸ GPS à¤ªà¥à¤°à¤¸à¤¾à¤°à¤£ à¤•à¥‡ à¤²à¤¿à¤ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚à¥¤' : 'Sign in to access your Driver console and broadcast live GPS.')
                    : authRole === 'Operator'
                      ? (hi ? 'à¤«à¥à¤²à¥€à¤Ÿ, à¤šà¤¾à¤²à¤• à¤”à¤° à¤¸à¤®à¤¯-à¤¸à¤¾à¤°à¤£à¥€ à¤ªà¥à¤°à¤¬à¤‚à¤§à¤¨ à¤•à¥‡ à¤²à¤¿à¤ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚à¥¤' : 'Sign in to manage buses, drivers, and published schedules.')
                      : authRole === 'Admin'
                        ? (hi ? 'à¤¸à¤¿à¤¸à¥à¤Ÿà¤® à¤à¤¡à¤®à¤¿à¤¨à¤¿à¤¸à¥à¤Ÿà¥à¤°à¥‡à¤¶à¤¨ à¤”à¤° à¤«à¥à¤²à¥€à¤Ÿ à¤“à¤µà¤°à¤µà¥à¤¯à¥‚ à¤•à¥‡ à¤²à¤¿à¤ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚à¥¤' : 'Sign in to system administration and network controls.')
                        : (hi ? 'à¤…à¤ªà¤¨à¥‡ à¤–à¤¾à¤¤à¥‡ à¤®à¥‡à¤‚ à¤ªà¥à¤°à¤µà¥‡à¤¶ à¤•à¤°à¤¨à¥‡ à¤•à¥‡ à¤²à¤¿à¤ à¤²à¥‰à¤— à¤‡à¤¨ à¤•à¤°à¥‡à¤‚à¥¤' : 'Sign in to access your workspace and live bus tracking.')}
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {hi ? 'à¤ˆà¤®à¥‡à¤² à¤¯à¤¾ à¤«à¤¼à¥‹à¤¨ à¤¨à¤‚à¤¬à¤°' : 'Email or phone number'}
                </span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@example.com or phone"
                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {hi ? 'à¤ªà¤¾à¤¸à¤µà¤°à¥à¤¡' : 'Password'}
                </span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 pl-10 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass(!showLoginPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setMessage(null);
                  }}
                  className="text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
                >
                  {hi ? 'à¤ªà¤¾à¤¸à¤µà¤°à¥à¤¡ à¤­à¥‚à¤² à¤—à¤?' : 'Forgot password?'}
                </button>
              </div>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#9ed14a] hover:bg-[#90c43d] text-[#10203b] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>
                  {authRole === 'Driver'
                    ? (hi ? 'à¤šà¤¾à¤²à¤• à¤•à¥‡ à¤°à¥‚à¤ª à¤®à¥‡à¤‚ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚' : 'Login as Driver')
                    : authRole === 'Operator'
                      ? (hi ? 'à¤¸à¤‚à¤šà¤¾à¤²à¤• à¤•à¥‡ à¤°à¥‚à¤ª à¤®à¥‡à¤‚ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚' : 'Login as Operator')
                      : authRole === 'Admin'
                        ? (hi ? 'à¤à¤¡à¤®à¤¿à¤¨ à¤•à¥‡ à¤°à¥‚à¤ª à¤®à¥‡à¤‚ à¤²à¥‰à¤—à¤¿à¤¨ à¤•à¤°à¥‡à¤‚' : 'Login as Admin')
                        : (hi ? 'à¤²à¥‰à¤— à¤‡à¤¨ à¤•à¤°à¥‡à¤‚' : 'Login')}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold text-[#092766] dark:text-white tracking-tight">
                  {hi ? 'à¤ªà¤¾à¤¸à¤µà¤°à¥à¤¡ à¤°à¥€à¤¸à¥‡à¤Ÿ à¤•à¤°à¥‡à¤‚' : 'Reset password'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {hi
                    ? 'à¤…à¤ªà¤¨à¥‡ à¤–à¤¾à¤¤à¥‡ à¤•à¤¾ à¤ˆà¤®à¥‡à¤² à¤¯à¤¾ à¤«à¤¼à¥‹à¤¨ à¤¨à¤‚à¤¬à¤° à¤¦à¤°à¥à¤œ à¤•à¤°à¥‡à¤‚ à¤”à¤° à¤¨à¤¯à¤¾ à¤ªà¤¾à¤¸à¤µà¤°à¥à¤¡ à¤šà¥à¤¨à¥‡à¤‚à¥¤'
                    : 'Enter your account email or phone and choose a new password.'}
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {hi ? 'à¤ˆà¤®à¥‡à¤² à¤¯à¤¾ à¤«à¤¼à¥‹à¤¨ à¤¨à¤‚à¤¬à¤°' : 'Email or phone number'}
                </span>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@example.com or phone"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {hi ? 'à¤¨à¤¯à¤¾ à¤ªà¤¾à¤¸à¤µà¤°à¥à¤¡' : 'New password'}
                </span>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a new password"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                />
              </label>

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#9ed14a] hover:bg-[#90c43d] text-[#10203b] font-bold text-sm transition-colors"
              >
                {hi ? 'à¤ªà¤¾à¤¸à¤µà¤°à¥à¤¡ à¤°à¥€à¤¸à¥‡à¤Ÿ à¤•à¤°à¥‡à¤‚' : 'Reset password'}
              </button>

              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full text-xs font-semibold text-[#1769df] dark:text-[#79aaff] hover:underline"
              >
                â† {hi ? 'à¤²à¥‰à¤— à¤‡à¤¨ à¤ªà¤° à¤µà¤¾à¤ªà¤¸ à¤œà¤¾à¤à¤' : 'Back to login'}
              </button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignup} className="space-y-3.5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#092766] dark:text-white tracking-tight">
                  {hi ? 'à¤–à¤¾à¤¤à¤¾ à¤¬à¤¨à¤¾à¤à¤' : 'Create account'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {hi ? 'Where Is My Bus à¤•à¤¾ à¤‰à¤ªà¤¯à¥‹à¤— à¤¶à¥à¤°à¥‚ à¤•à¤°à¥‡à¤‚à¥¤' : 'Sign up to start using Where Is My Bus.'}
                </p>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {hi ? 'à¤ªà¥‚à¤°à¤¾ à¤¨à¤¾à¤®' : 'Full name'}
                </span>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                  />
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {hi ? 'à¤ˆà¤®à¥‡à¤²' : 'Email'}
                </span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                  />
                </div>
              </label>

              <div className="space-y-1">
                <label htmlFor="signup-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {hi ? 'à¤®à¥‹à¤¬à¤¾à¤‡à¤² à¤¨à¤‚à¤¬à¤°' : 'Mobile number'}
                </label>
                <div className="flex gap-2">
                  <select
                    aria-label={hi ? 'à¤¦à¥‡à¤¶ à¤•à¥‹à¤¡ à¤šà¥à¤¨à¥‡à¤‚' : 'Select country code'}
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df] shrink-0"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.short}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1 min-w-0">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="signup-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="98765 43210"
                      className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'à¤ªà¤¾à¤¸à¤µà¤°à¥à¤¡' : 'Password'}
                  </span>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full h-10 pl-3 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hi ? 'à¤ªà¥à¤·à¥à¤Ÿà¤¿ à¤•à¤°à¥‡à¤‚' : 'Confirm'}
                  </span>
                  <div className="relative">
                    <input
                      type={showConfirmPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-10 pl-3 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass(!showConfirmPass)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      aria-label={showConfirmPass ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>
              </div>

            <div className="space-y-1.5">
  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
    Account Type
  </span>

  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
    {(['Passenger', 'Driver', 'Conductor', 'Operator'] as UserRole[]).map((r) => (
      <button
        key={r}
        type="button"
        onClick={() => setRole(r)}
        className={`py-2 px-2 rounded-xl border text-xs font-bold transition-colors ${
          role === r
            ? 'border-[#1769df] bg-blue-50 dark:bg-slate-800 text-[#1769df] dark:text-[#79aaff]'
            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
        }`}
      >
        {r}
      </button>
    ))}
  </div>
</div>

{(role === 'Driver' || role === 'Conductor') && (
  <label className="block space-y-1">
    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      Select Company / Owner Name
    </span>

    <div className="relative">
      <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />


<select
  value={driverCompanyId}
  onChange={(e) => setDriverCompanyId(e.target.value)}
  required
  disabled={driverCompaniesLoading || driverCompanies.length === 0}
  className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
>
  {driverCompaniesLoading ? (
    <option value="">Loading active companies...</option>
  ) : driverCompanies.length === 0 ? (
    <option value="">No active companies available</option>
  ) : (
    driverCompanies.map((company) => (
      <option key={company.companyId} value={company.companyId}>
        {company.companyName}
      </option>
    ))
  )}
</select>

{driverCompaniesError && (
  <p className="mt-2 text-xs text-red-500">
    {driverCompaniesError}
  </p>
)}

    </div>
  </label>
)}
{role === 'Operator' && (
  <label className="block space-y-1">
    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
      Company Name
    </span>

    <div className="relative">
      <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />

      <input
        type="text"
        value={operatorCompany}
        onChange={(e) => setOperatorCompany(e.target.value)}
        placeholder="Enter your company name"
        maxLength={120}
        required
        className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#1769df]"
      />
    </div>
  </label>
)}

              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-[#9ed14a] hover:bg-[#90c43d] text-[#10203b] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{hi ? 'à¤–à¤¾à¤¤à¤¾ à¤¬à¤¨à¤¾à¤à¤' : 'Create account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {message && (
            <p
              className={`mt-3 text-xs font-semibold text-center ${
                message.type === 'error' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
              role="alert"
            >
              {message.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
