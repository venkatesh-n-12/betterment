import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  ArrowRight,
  AlertCircle,
  Loader2,
  X,
} from 'lucide-react';
import { AuthUser, UserFinancialProfile } from '../types';
import { useRegion } from '../context/RegionContext';
import { apiSignIn, apiSignUp, setAuthToken } from '../services/apiClient';
import { BrandLogo } from './BrandLogo';

interface AuthScreenProps {
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
  onAuthenticated: (user: AuthUser, profile?: UserFinancialProfile | null) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'signin',
  onClose,
  onAuthenticated,
}) => {
  const { region, config } = useRegion();
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});

  useEffect(() => {
    setMode(initialMode);
    setErrors({});
    setServerError(null);
  }, [initialMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const validate = () => {
    const nextErrors: { name?: string; email?: string; password?: string } = {};
    if (mode === 'signup' && fullName.trim().length < 2) {
      nextErrors.name = 'Please enter your full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const response =
        mode === 'signup'
          ? await apiSignUp({
              name: fullName.trim(),
              email: email.trim().toLowerCase(),
              password,
              role: 'user',
              region,
            })
          : await apiSignIn({
              email: email.trim().toLowerCase(),
              password,
              role: 'user',
            });

      setAuthToken(response.token);
      onAuthenticated(response.user, response.financialProfile);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Blurred Backdrop over Landing Page */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-[#0E427E]/60 backdrop-blur-md"
      />

      {/* Floating Modal Card (Landing Page Palette: Crisp White + Royal Blue + Golden Yellow) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md rounded-2xl bg-white text-slate-900 shadow-[0_32px_80px_-15px_rgba(7,27,54,0.65)] border border-white/60 overflow-hidden my-auto"
      >
        {/* Top Blue Accent Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#1B6BC2] via-[#3B82F6] to-[#10B981]" />

        <div className="p-6 sm:p-7">
          {/* Header with New BrandLogo + Close Button */}
          <div className="flex items-center justify-between gap-3 mb-5">
            <BrandLogo
              size="sm"
              tone="light"
              subtitle={`${config.flag} ${config.shortLabel} • ${config.currencyCode}`}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close login dialog"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Sign In / Create Account Tabs */}
          <div className="mb-4">
            <h2 className="text-xl font-bold text-slate-900">
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'signup'
                ? 'Includes the 3-step Smart Monthly Target setup'
                : 'Sign in with your registered email and password'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrors({});
                setServerError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                mode === 'signin'
                  ? 'bg-[#1B6BC2]/10 border-[#1B6BC2] text-[#1B6BC2]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrors({});
                setServerError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold border transition-colors ${
                mode === 'signup'
                  ? 'bg-[#1B6BC2]/10 border-[#1B6BC2] text-[#1B6BC2]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Create Account
            </button>
          </div>

          {serverError && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            <AnimatePresence mode="wait">
              {mode === 'signup' && (
                <motion.div
                  key="name-field"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                >
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={region === 'india' ? 'Rohan Kulkarni' : 'Jordan Taylor'}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1B6BC2] focus:ring-2 focus:ring-[#1B6BC2]/20 transition-all"
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {errors.name}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  region === 'india'
                    ? 'investor@wealth.in'
                    : 'investor@domain.com'
                }
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1B6BC2] focus:ring-2 focus:ring-[#1B6BC2]/20 transition-all"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#1B6BC2] focus:ring-2 focus:ring-[#1B6BC2]/20 transition-all"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {errors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-60 text-[#0F172A] font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] mt-1"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === 'signup'
                      ? 'Create Account & Personalize Trades'
                      : 'Sign In'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Strict Verification Notice */}
          <div className="mt-5 p-3 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 flex items-center justify-center shrink-0">
                <Lock className="w-3.5 h-3.5 text-[#10B981]" />
              </div>
              <div className="text-[11px] leading-snug text-slate-600">
                <span className="font-bold text-slate-900 block">
                  {config.regulatorBadge} • Supabase Auth
                </span>
                Strict password & role verification enabled
              </div>
            </div>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-blue-200 text-[#1B6BC2] font-bold shrink-0">
              JWT
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
