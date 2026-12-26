import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  ShieldAlert,
  User,
  UserCheck,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { CustomerTrackingView } from './components/CustomerTrackingView';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  LAUNDRY_IMAGES,
  LaundryBrandMark,
  LaundryBubblesAccent,
  LaundryImageFrame,
} from './components/LaundryDecor';
import { ThemeToggle } from './components/ThemeToggle';
import { WorkerDashboard } from './components/WorkerDashboard';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { BOOTSTRAPPED_ADMIN_EMAIL } from './lib/firebase';

function AppRouter() {
  const {
    user,
    authStatus,
    accessRequest,
    authError,
    authNotice,
    signingIn,
    signInWithCredentials,
    sendAdminPasswordReset,
    logout,
    requestWorkerAccess,
    clearAuthError,
    clearAuthNotice,
  } = useAuth();

  const [initialTrackToken, setInitialTrackToken] = useState('');
  const [showStaffLogin, setShowStaffLogin] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const trackParam = params.get('track');
    if (trackParam) {
      setInitialTrackToken(trackParam);
      setShowStaffLogin(false);
    }
  }, []);

  // If URL explicitly has ?track=..., always prioritize public Customer Tracking View
  if (initialTrackToken && !showStaffLogin && authStatus === 'unauthenticated') {
    return (
      <CustomerTrackingView
        initialToken={initialTrackToken}
        onBackHome={() => {
          setInitialTrackToken('');
          window.history.replaceState({}, '', window.location.pathname);
        }}
        onOpenStaffLogin={() => {
          clearAuthError();
          clearAuthNotice();
          setShowStaffLogin(true);
        }}
      />
    );
  }

  if (authStatus === 'loading' && showStaffLogin) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#0F2547] dark:border-sky-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Verifying account session...
          </p>
        </div>
      </div>
    );
  }

  if (authStatus === 'admin') {
    return <AdminDashboard />;
  }

  if (authStatus === 'worker') {
    return <WorkerDashboard />;
  }

  if (authStatus === 'inactive') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-amber-700 dark:text-amber-400">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-bold text-[#0F2547] dark:text-white">
                Staff Account Deactivated
              </h1>
            </div>
            <ThemeToggle compact />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The account{' '}
            <span className="font-medium text-slate-800 dark:text-slate-100">
              {user?.email}
            </span>{' '}
            is currently inactive. Please contact the D Laundry Express Admin
            to reactivate your access.
          </p>
          <button
            type="button"
            onClick={() => logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (authStatus === 'pending_access') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 relative overflow-hidden">
          <LaundryBubblesAccent className="w-36 h-24 absolute -top-2 -right-2 opacity-75" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <LaundryBrandMark className="w-10 h-10 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
                  D Laundry Express · Staff Verification
                </p>
                <h1 className="text-xl font-bold text-[#0F2547] dark:text-white mt-0.5">
                  Waiting for Admin Approval
                </h1>
              </div>
            </div>
            <ThemeToggle compact />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            You are signed in as{' '}
            <span className="font-medium text-slate-900 dark:text-white">
              {user?.email}
            </span>
            . This account is not yet registered as an Admin or Worker. For direct
            Admin & Staff access, use{' '}
            <span className="font-mono font-medium text-slate-800 dark:text-sky-300">
              {BOOTSTRAPPED_ADMIN_EMAIL}
            </span>{' '}
            (username <span className="font-mono">admin</span>).
          </p>

          {accessRequest ? (
            <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F2547] dark:text-sky-100">
                <UserCheck className="w-4 h-4 text-sky-700 dark:text-sky-400" />
                <span>
                  {accessRequest.status === 'rejected'
                    ? 'Access Request Rejected'
                    : 'Access Request Submitted'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {accessRequest.status === 'rejected'
                  ? 'Please contact the D Laundry Express Admin for more information.'
                  : 'An Admin can approve your account in the Workers & Access menu.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Phone / WhatsApp Number (Optional)
                </label>
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <button
                type="button"
                disabled={submittingReq}
                onClick={async () => {
                  setSubmittingReq(true);
                  try {
                    await requestWorkerAccess(phoneInput);
                  } finally {
                    setSubmittingReq(false);
                  }
                }}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60"
              >
                {submittingReq
                  ? 'Submitting Request...'
                  : 'Request Worker Access'}
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setShowStaffLogin(false);
              }}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline"
            >
              Go to Customer Tracking Page
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (showStaffLogin) {
    const handleAdminSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      const ok = await signInWithCredentials(usernameInput, passwordInput);
      if (ok) {
        setPasswordInput('');
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 shadow-[0_2px_16px_-6px_rgba(15,37,71,0.1)] dark:shadow-[0_2px_16px_-6px_rgba(0,0,0,0.45)]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setShowStaffLogin(false)}
              className="inline-flex items-center gap-2.5 group whitespace-nowrap shrink-0"
            >
              <LaundryBrandMark className="w-9 h-9 shrink-0 group-hover:scale-105 transition-transform duration-200" />
              <span className="text-base sm:text-lg font-bold tracking-tight text-[#0F2547] dark:text-white">
                D Laundry Express
              </span>
            </button>
            <div className="flex items-center gap-2.5 shrink-0">
              <ThemeToggle compact />
              <button
                type="button"
                onClick={() => setShowStaffLogin(false)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-xl hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Tracking</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-3xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
            <div className="hidden md:block md:col-span-5 border-r border-slate-200 dark:border-slate-800">
              <LaundryImageFrame
                src={LAUNDRY_IMAGES.basket}
                alt="Clean towel basket at D Laundry Express"
                caption="D Laundry Express Admin Panel"
                subcaption="Manage orders, payments, and laundry status in one place."
                className="w-full h-full min-h-[380px]"
              />
            </div>

            <div className="md:col-span-7 p-7 sm:p-8 flex flex-col justify-center space-y-5 relative overflow-hidden">
              <LaundryBubblesAccent className="w-40 h-28 absolute -top-3 -right-3 opacity-80" />
              <div className="relative space-y-2.5">
                <LaundryBrandMark className="w-11 h-11" />
                <div>
                  <p className="text-xs font-semibold text-sky-700 dark:text-sky-400">
                    Admin Control Area
                  </p>
                  <h1 className="text-2xl font-bold text-[#0F2547] dark:text-white mt-0.5">
                    Admin Sign In
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    Enter your admin username or email and password to access
                    the management dashboard.
                  </p>
                </div>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="relative p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 leading-relaxed"
                >
                  {authError}
                </div>
              )}

              {authNotice && (
                <div className="relative p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 leading-relaxed">
                  {authNotice}
                </div>
              )}

              <form onSubmit={handleAdminSubmit} className="relative space-y-4">
                <div>
                  <label
                    htmlFor="admin-username"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Admin Username / Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-username"
                      type="text"
                      autoComplete="username"
                      required
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder={`admin or ${BOOTSTRAPPED_ADMIN_EMAIL}`}
                      className="w-full min-h-[46px] pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="admin-password"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => sendAdminPasswordReset(usernameInput)}
                      className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline disabled:opacity-60"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full min-h-[46px] pl-10 pr-11 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white absolute right-2 top-1/2 -translate-y-1/2 rounded-lg"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={signingIn}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-[#0F2547] dark:bg-sky-600 rounded-xl hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{signingIn ? 'Checking Account...' : 'Sign In as Admin'}</span>
                </button>
              </form>

              <p className="relative text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed text-center">
                Username <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">admin</span> automatically connects to{' '}
                <span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>.
                Customers do not need to sign in to track their laundry.
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <CustomerTrackingView
      initialToken={initialTrackToken}
      onOpenStaffLogin={() => {
        clearAuthError();
        clearAuthNotice();
        setShowStaffLogin(true);
      }}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
