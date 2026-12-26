import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  Clock,
  Compass,
  Info,
  Loader2,
  Shield,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import {
  AuthUser,
  GoalHorizon,
  RiskTolerance,
  UserFinancialProfile,
} from '../types';
import { useRegion } from '../context/RegionContext';
import {
  calculateMinimumMonthly,
  getAdjustmentOptions,
} from '../../shared/monthlyTarget.js';
import { BrandLogo } from './BrandLogo';
import { RegionSwitcher } from './RegionSwitcher';

interface OnboardingWizardProps {
  user: AuthUser;
  initialProfile?: UserFinancialProfile | null;
  onComplete: (profile: UserFinancialProfile) => Promise<void> | void;
  onCancel?: () => void;
}

const RISK_CARDS_META: {
  value: RiskTolerance;
  title: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'Conservative',
    title: 'Conservative',
    desc: 'Lower volatility focus with heavier debt & gold ballast.',
    icon: <Shield className="w-4 h-4 text-teal-600" />,
  },
  {
    value: 'Balanced',
    title: 'Balanced',
    desc: 'Core mix of equity compounding and defensive stability.',
    icon: <TrendingUp className="w-4 h-4 text-[#1B6BC2]" />,
  },
  {
    value: 'Aggressive',
    title: 'Aggressive',
    desc: 'Growth-tilted equity weights for multi-year horizons.',
    icon: <Zap className="w-4 h-4 text-[#10B981]" />,
  },
];

const HORIZON_OPTIONS: {
  value: GoalHorizon;
  title: string;
  tag: string;
  descIndia: string;
  descGlobal: string;
}[] = [
  {
    value: 'Short-Term',
    title: 'Short-Term (1–3 Years)',
    tag: 'Liquidity Focus',
    descIndia: 'Prioritize RBI T-Bill liquid funds and high-safety debt for near-term milestones.',
    descGlobal: 'Prioritize US Treasury liquidity (BND/SGOV) and capital safety for near-term goals.',
  },
  {
    value: 'Long-Term',
    title: 'Long-Term (5+ Years)',
    tag: 'Compounding Focus',
    descIndia: 'Maximize equity SIP compounding across NIFTY 50, Reliance & TCS with SGB hedges.',
    descGlobal: 'Maximize tax-advantaged equity compounding across SPY, AAPL & MSFT.',
  },
  {
    value: 'Both',
    title: 'Both (Hybrid Strategy)',
    tag: 'Recommended',
    descIndia: 'Bucket near-term emergency cash separately from long-horizon NIFTY 50 wealth.',
    descGlobal: 'Bucket near-term cash reserves separately from long-horizon retirement equities.',
  },
];

const INDIA_GOAL_MIN = 100000; // ₹1 Lakh
const INDIA_GOAL_MAX = 990000000; // ₹99 Crore
const GLOBAL_GOAL_MIN = 10000; // $10K
const GLOBAL_GOAL_MAX = 10000000; // $10M

function goalAmountToSlider(amount: number, region: 'india' | 'global'): number {
  const min = region === 'india' ? INDIA_GOAL_MIN : GLOBAL_GOAL_MIN;
  const max = region === 'india' ? INDIA_GOAL_MAX : GLOBAL_GOAL_MAX;
  const clamped = Math.min(max, Math.max(min, Number.isFinite(amount) ? amount : min));
  const ratio = (Math.log(clamped) - Math.log(min)) / (Math.log(max) - Math.log(min));
  return Math.round(ratio * 1000);
}

function sliderToGoalAmount(pos: number, region: 'india' | 'global'): number {
  const min = region === 'india' ? INDIA_GOAL_MIN : GLOBAL_GOAL_MIN;
  const max = region === 'india' ? INDIA_GOAL_MAX : GLOBAL_GOAL_MAX;
  const raw = Math.exp(Math.log(min) + (pos / 1000) * (Math.log(max) - Math.log(min)));

  if (region === 'india') {
    if (raw < 10000000) return Math.round(raw / 100000) * 100000; // ₹1L steps under ₹1 Cr
    if (raw < 100000000) return Math.round(raw / 500000) * 500000; // ₹5L steps ₹1–10 Cr
    return Math.round(raw / 10000000) * 10000000; // ₹1 Cr steps ₹10–99 Cr
  }
  if (raw < 100000) return Math.round(raw / 5000) * 5000;
  if (raw < 1000000) return Math.round(raw / 25000) * 25000;
  return Math.round(raw / 100000) * 100000;
}

const SPECIFIC_GOAL_CHIPS = [
  'Emergency Fund',
  'Home Down Payment',
  'Early Retirement',
  'Wealth Compounding',
  'Education',
  'Travel',
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  user,
  initialProfile,
  onComplete,
  onCancel,
}) => {
  const { region, config, formatCurrency, formatCompactCurrency } = useRegion();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!onCancel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const goalPresets = useMemo(
    () =>
      region === 'india'
        ? [
            { label: '₹50 Lakh', value: 5000000 },
            { label: '₹1 Crore', value: 10000000 },
            { label: '₹2.5 Crore', value: 25000000 },
            { label: '₹5 Crore', value: 50000000 },
          ]
        : [
            { label: '$250K', value: 250000 },
            { label: '$500K', value: 500000 },
            { label: '$1M', value: 1000000 },
            { label: '$2M', value: 2000000 },
          ],
    [region]
  );

  // Step 1 State: Age, Target Retirement Age, Goal Amount, Risk Tolerance
  const [age, setAge] = useState<number>(initialProfile?.age ?? 28);
  const [targetRetirementAge, setTargetRetirementAge] = useState<number>(
    initialProfile?.targetRetirementAge ?? 58
  );
  const [retirementGoalAmount, setRetirementGoalAmount] = useState<number>(
    initialProfile?.retirementGoalAmount ?? (region === 'india' ? 10000000 : 1000000)
  );
  const [riskTolerance, setRiskTolerance] = useState<RiskTolerance>(
    initialProfile?.riskTolerance ?? 'Balanced'
  );

  const targetCalc = useMemo(
    () =>
      calculateMinimumMonthly({
        age,
        targetRetirementAge,
        goalAmount: retirementGoalAmount,
        riskTolerance,
        region,
      }),
    [age, targetRetirementAge, retirementGoalAmount, riskTolerance, region]
  );

  const adjustments = useMemo(
    () =>
      targetCalc.valid
        ? getAdjustmentOptions({
            age,
            targetRetirementAge,
            goalAmount: retirementGoalAmount,
            riskTolerance,
            region,
          })
        : { laterRetirement: [], smallerGoals: [] },
    [age, targetRetirementAge, retirementGoalAmount, riskTolerance, region, targetCalc.valid]
  );

  const [monthlyTarget, setMonthlyTarget] = useState<number>(() => {
    if (initialProfile?.monthlyTarget && initialProfile.monthlyTarget > 0) {
      return initialProfile.monthlyTarget;
    }
    if (initialProfile?.investmentRange?.min && initialProfile.investmentRange.min > 0) {
      return initialProfile.investmentRange.min;
    }
    const initCalc = calculateMinimumMonthly({
      age: initialProfile?.age ?? 28,
      targetRetirementAge: initialProfile?.targetRetirementAge ?? 58,
      goalAmount:
        initialProfile?.retirementGoalAmount ?? (region === 'india' ? 10000000 : 1000000),
      riskTolerance: initialProfile?.riskTolerance ?? 'Balanced',
      region,
    });
    return initCalc.valid && initCalc.minimumMonthly ? initCalc.minimumMonthly : 0;
  });

  const prevRegionRef = useRef(region);
  useEffect(() => {
    if (prevRegionRef.current !== region) {
      prevRegionRef.current = region;
      const nextGoal = region === 'india' ? 10000000 : 1000000;
      setRetirementGoalAmount(nextGoal);
      const nextCalc = calculateMinimumMonthly({
        age,
        targetRetirementAge,
        goalAmount: nextGoal,
        riskTolerance,
        region,
      });
      if (nextCalc.valid && nextCalc.minimumMonthly) {
        setMonthlyTarget(nextCalc.minimumMonthly);
      }
      setSubmitError(null);
    }
  }, [region, age, targetRetirementAge, riskTolerance]);

  const [goalHorizon, setGoalHorizon] = useState<GoalHorizon>(
    initialProfile?.goalHorizon ?? 'Both'
  );
  const [selectedGoals, setSelectedGoals] = useState<string[]>(
    initialProfile?.selectedGoals ?? ['Home Down Payment', 'Early Retirement']
  );

  const isStep1Valid = targetCalc.valid;
  const minimumMonthly = targetCalc.valid ? targetCalc.minimumMonthly ?? 0 : 0;
  const isTargetValid =
    targetCalc.valid && Number.isFinite(monthlyTarget) && monthlyTarget >= minimumMonthly;

  const toggleGoalTag = (tag: string) => {
    setSelectedGoals((prev) =>
      prev.includes(tag) ? prev.filter((g) => g !== tag) : [...prev, tag]
    );
  };

  const handleNext = () => {
    setSubmitError(null);
    if (step === 1 && !isStep1Valid) return;
    if (step === 2 && !isTargetValid) return;
    setStep((s) => (s === 1 ? 2 : 3));
  };

  const handleFinish = async () => {
    setSubmitError(null);
    if (!targetCalc.valid) {
      setStep(1);
      return;
    }
    if (!isTargetValid) {
      setStep(2);
      return;
    }

    const normalizedGoals =
      selectedGoals.length > 0 ? selectedGoals : ['Wealth Compounding'];

    const profile: UserFinancialProfile = {
      userId: user.id,
      age,
      targetRetirementAge,
      retirementGoalAmount,
      investmentRange: {
        min: monthlyTarget,
        max: monthlyTarget,
        frequency: 'monthly',
      },
      monthlyTarget,
      minimumMonthly,
      assumedAnnualReturn: targetCalc.annualReturn,
      region,
      riskTolerance,
      goalHorizon,
      selectedGoals: normalizedGoals,
      onboardingCompleted: true,
      createdAt: initialProfile?.createdAt ?? new Date().toISOString(),
    };

    setSaving(true);
    try {
      await onComplete(profile);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save financial profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  const progressPct = step === 1 ? 33.33 : step === 2 ? 66.66 : 100;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 sm:p-6">
      {/* Blurred Royal Blue Backdrop matching Landing Page / Login Pop-Up */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
        className="fixed inset-0 bg-[#1B6BC2]/35 backdrop-blur-sm"
      />

      {/* Crisp Floating Modal Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-2xl rounded-2xl bg-white text-slate-900 border border-white/60 shadow-[0_32px_80px_-15px_rgba(7,27,54,0.65)] overflow-hidden my-auto"
      >
        {/* Top Blue-to-Emerald Accent Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#1B6BC2] via-[#3B82F6] to-[#10B981]" />

        {/* Header & Progress Bar */}
        <div className="px-6 sm:px-7 pt-5 pb-4 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <BrandLogo size="sm" tone="light" subtitle={`Welcome, ${user.name}`} />
            <div className="flex flex-wrap items-center gap-2">
              <RegionSwitcher compact tone="light" />
              <span className="text-xs font-bold text-[#1B6BC2] bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full tabular-nums">
                Step {step} of 3
              </span>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  aria-label="Close onboarding window"
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-[#1B6BC2] to-[#10B981] rounded-full"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>

          <div className="mt-2.5 grid grid-cols-3 text-[11px] font-medium text-slate-500">
            <span className={step >= 1 ? 'text-[#1B6BC2] font-bold' : ''}>
              1. Horizon & Risk
            </span>
            <span className={`text-center ${step >= 2 ? 'text-[#1B6BC2] font-bold' : ''}`}>
              2. Monthly Target
            </span>
            <span className={`text-right ${step === 3 ? 'text-[#1B6BC2] font-bold' : ''}`}>
              3. Goals & Strategy
            </span>
          </div>
        </div>

        {/* Animated Step Body */}
        <div className="p-6 sm:p-7 max-h-[75vh] overflow-y-auto">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-[#1B6BC2]" />
                    <span>Horizon, Goal & Risk Profile</span>
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500">
                    Enter your age, target retirement age, goal amount, and risk tolerance so we
                    can calculate your exact minimum monthly investment.
                  </p>
                </div>

                {/* Current Age & Target Retirement Age */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Current Age (18+)
                      </label>
                      <input
                        type="number"
                        min={18}
                        max={84}
                        value={Number.isNaN(age) ? '' : age}
                        onChange={(e) => setAge(parseInt(e.target.value, 10))}
                        className="w-20 px-2.5 py-1 rounded-lg text-right font-bold tabular-nums text-sm bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-[#1B6BC2]"
                      />
                    </div>
                    <input
                      type="range"
                      min={18}
                      max={80}
                      value={Math.min(80, Math.max(18, Number.isFinite(age) ? age : 18))}
                      onChange={(e) => setAge(parseInt(e.target.value, 10))}
                      className="w-full fintech-slider bg-blue-100"
                    />
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Retirement Age
                      </label>
                      <input
                        type="number"
                        min={19}
                        max={85}
                        value={Number.isNaN(targetRetirementAge) ? '' : targetRetirementAge}
                        onChange={(e) => setTargetRetirementAge(parseInt(e.target.value, 10))}
                        className="w-20 px-2.5 py-1 rounded-lg text-right font-bold tabular-nums text-sm bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-[#1B6BC2]"
                      />
                    </div>
                    <input
                      type="range"
                      min={19}
                      max={85}
                      value={Math.min(85, Math.max(19, Number.isFinite(targetRetirementAge) ? targetRetirementAge : 58))}
                      onChange={(e) => setTargetRetirementAge(parseInt(e.target.value, 10))}
                      className="w-full fintech-slider bg-blue-100"
                    />
                    {targetCalc.valid && (
                      <div className="mt-2 flex justify-end">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold tabular-nums">
                          {targetCalc.years} {targetCalc.years === 1 ? 'year' : 'years'} ({targetCalc.months} months)
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Goal Amount */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Goal Amount ({config.currencyCode})
                    </label>
                    <span className="text-sm font-extrabold text-[#1B6BC2] tabular-nums">
                      {retirementGoalAmount > 0 ? formatCompactCurrency(retirementGoalAmount) : '—'}
                    </span>
                  </div>

                  {/* Smooth Logarithmic Goal Slider (₹1L to ₹99 Cr / $10K to $10M) */}
                  <div>
                    <input
                      type="range"
                      min={0}
                      max={1000}
                      step={1}
                      aria-label={
                        region === 'india'
                          ? 'Goal amount slider from 1 Lakh to 99 Crore'
                          : 'Goal amount slider'
                      }
                      value={goalAmountToSlider(retirementGoalAmount, region)}
                      onChange={(e) =>
                        setRetirementGoalAmount(
                          sliderToGoalAmount(parseInt(e.target.value, 10), region)
                        )
                      }
                      className="w-full fintech-slider bg-blue-100"
                    />
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 tabular-nums">
                      <span>{region === 'india' ? '₹1L' : '$10K'}</span>
                      <span>{region === 'india' ? '₹1 Cr' : '$500K'}</span>
                      <span>{region === 'india' ? '₹10 Cr' : '$2M'}</span>
                      <span>{region === 'india' ? '₹99 Cr' : '$10M'}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {goalPresets.map((preset) => {
                      const active = retirementGoalAmount === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => setRetirementGoalAmount(preset.value)}
                          className={`py-2 px-2.5 rounded-xl text-xs sm:text-sm font-bold tabular-nums border transition-all ${
                            active
                              ? 'bg-[#1B6BC2] border-[#1B6BC2] text-white shadow-sm'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-[#1B6BC2]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="relative">
                    <span className="text-sm font-bold text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2">
                      {config.currencySymbol}
                    </span>
                    <input
                      type="number"
                      min={region === 'india' ? INDIA_GOAL_MIN : GLOBAL_GOAL_MIN}
                      max={region === 'india' ? INDIA_GOAL_MAX : GLOBAL_GOAL_MAX}
                      step={region === 'india' ? 100000 : 10000}
                      value={Number.isNaN(retirementGoalAmount) ? '' : retirementGoalAmount}
                      onChange={(e) => setRetirementGoalAmount(Number(e.target.value))}
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm font-bold tabular-nums bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#1B6BC2] focus:ring-2 focus:ring-[#1B6BC2]/20"
                    />
                  </div>
                </div>

                {/* Risk Tolerance */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Risk Tolerance
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {RISK_CARDS_META.map((card) => {
                      const active = riskTolerance === card.value;
                      return (
                        <button
                          key={card.value}
                          type="button"
                          onClick={() => setRiskTolerance(card.value)}
                          className={`p-3.5 rounded-xl text-left border transition-all ${
                            active
                              ? 'bg-blue-50 border-[#1B6BC2] ring-1 ring-[#1B6BC2]/30'
                              : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                              {card.icon}
                              {card.title}
                            </span>
                            {active && (
                              <span className="w-4 h-4 rounded-full bg-[#1B6BC2] text-white flex items-center justify-center">
                                <Check className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {card.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Minimum Preview */}
                {targetCalc.valid ? (
                  <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-700 font-medium">
                      Live Minimum Monthly Target ({Math.round((targetCalc.annualReturn ?? 0) * 100)}% assumed/yr):
                    </span>
                    <span className="text-base font-extrabold text-[#1B6BC2] tabular-nums">
                      {formatCurrency(targetCalc.minimumMonthly ?? 0)}/mo
                    </span>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{targetCalc.error}</span>
                  </div>
                )}
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Calculator className="w-5 h-5 text-[#1B6BC2]" />
                    <span>Smart Monthly Target</span>
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500">
                    Calculated deterministically from your {targetCalc.years}-year horizon,{' '}
                    {formatCompactCurrency(retirementGoalAmount)} goal, and{' '}
                    <strong className="text-slate-800">{riskTolerance}</strong> risk profile.
                  </p>
                </div>

                {/* Calculated Minimum Hero Box */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-[#13549D] to-[#1B6BC2] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/80 block">
                      Minimum Monthly Investment Required
                    </span>
                    <span className="text-3xl font-extrabold tabular-nums text-white mt-1 block">
                      {formatCurrency(minimumMonthly)}/mo
                    </span>
                    <span className="text-xs text-white/85 tabular-nums mt-0.5 block">
                      Assumed annual return: <strong>{Math.round((targetCalc.annualReturn ?? 0) * 100)}%</strong> •{' '}
                      {targetCalc.months} monthly contributions
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMonthlyTarget(minimumMonthly)}
                    className="self-start sm:self-center px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#0F172A] text-xs font-bold transition-colors shrink-0 shadow-sm"
                  >
                    Use Minimum ({formatCurrency(minimumMonthly)})
                  </button>
                </div>

                {/* User Monthly Target Input */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                    Your Monthly Target ({config.currencySymbol}/month)
                  </label>
                  <div className="relative">
                    <span className="text-sm font-bold text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2">
                      {config.currencySymbol}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={region === 'india' ? 100 : 10}
                      value={Number.isNaN(monthlyTarget) ? '' : monthlyTarget}
                      onChange={(e) => setMonthlyTarget(Number(e.target.value))}
                      className={`w-full pl-9 pr-4 py-3 rounded-xl text-base font-bold tabular-nums bg-slate-50 border text-slate-900 focus:outline-none focus:bg-white ${
                        isTargetValid
                          ? 'border-[#10B981] focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20'
                          : 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-200'
                      }`}
                    />
                  </div>

                  {!isTargetValid ? (
                    <p className="mt-2 text-xs font-medium text-red-600 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        Your monthly target must be at least{' '}
                        <strong>{formatCurrency(minimumMonthly)}/mo</strong> to reach{' '}
                        {formatCompactCurrency(retirementGoalAmount)} by age {targetRetirementAge}.
                      </span>
                    </p>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                      <Check className="w-4 h-4 shrink-0 text-[#10B981]" />
                      <span>
                        Target meets the required minimum. Your trade suggestions will deploy{' '}
                        <strong>{formatCurrency(monthlyTarget)}/mo</strong>.
                      </span>
                    </p>
                  )}
                </div>

                {/* Alternative options if minimum is too high */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="text-xs font-bold text-slate-700">
                    Minimum too high? Adjust your plan to lower it:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {adjustments.laterRetirement.map((opt) => (
                      <button
                        key={opt.targetRetirementAge}
                        type="button"
                        onClick={() => {
                          setTargetRetirementAge(opt.targetRetirementAge);
                          setMonthlyTarget(opt.minimumMonthly);
                        }}
                        className="p-3 rounded-xl text-left bg-white border border-slate-200 hover:border-[#1B6BC2] transition-colors flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="text-xs font-bold text-slate-900 block">
                            {opt.label}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {Math.round(opt.annualReturn * 100)}% assumed/yr
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-[#10B981] tabular-nums shrink-0">
                          {formatCurrency(opt.minimumMonthly)}/mo
                        </span>
                      </button>
                    ))}
                    {adjustments.smallerGoals.map((opt) => (
                      <button
                        key={opt.goalAmount}
                        type="button"
                        onClick={() => {
                          setRetirementGoalAmount(opt.goalAmount);
                          setMonthlyTarget(opt.minimumMonthly);
                        }}
                        className="p-3 rounded-xl text-left bg-white border border-slate-200 hover:border-[#1B6BC2] transition-colors flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="text-xs font-bold text-slate-900 block">
                            Goal: {formatCompactCurrency(opt.goalAmount)} ({opt.ratioLabel})
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Retire at {targetRetirementAge}
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-[#10B981] tabular-nums shrink-0">
                          {formatCurrency(opt.minimumMonthly)}/mo
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-[#1B6BC2] shrink-0 mt-0.5" />
                  <span>
                    Assumed annual returns (6% under 3 yrs, 8% for 3–7 yrs, and 8% / 10% / 12%
                    over 7 yrs) are planning assumptions, not guarantees.
                  </span>
                </p>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Compass className="w-5 h-5 text-[#1B6BC2]" />
                    <span>Goal Horizon & Priorities</span>
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500">
                    Finalizing your horizon and specific goals calibrates your exact ETF & equity
                    trade suggestions.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {HORIZON_OPTIONS.map((opt) => {
                    const active = goalHorizon === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setGoalHorizon(opt.value)}
                        className={`p-4 rounded-xl text-left border transition-all ${
                          active
                            ? 'bg-blue-50 border-[#1B6BC2] ring-1 ring-[#1B6BC2]/30'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-[#1B6BC2]">
                            {opt.tag}
                          </span>
                          {active && (
                            <span className="w-5 h-5 rounded-full bg-[#1B6BC2] text-white flex items-center justify-center">
                              <Check className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 mt-2">
                          {opt.title}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {region === 'india' ? opt.descIndia : opt.descGlobal}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Specific Financial Goals
                    </label>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {selectedGoals.length} selected
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {SPECIFIC_GOAL_CHIPS.map((goal) => {
                      const active = selectedGoals.includes(goal);
                      return (
                        <button
                          key={goal}
                          type="button"
                          onClick={() => toggleGoalTag(goal)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                            active
                              ? 'bg-[#1B6BC2] border-[#1B6BC2] text-white shadow-sm'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#1B6BC2]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{goal}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#1B6BC2]" />
                    <span className="text-xs text-slate-700 tabular-nums">
                      <strong>{formatCurrency(monthlyTarget)}/mo</strong> (min{' '}
                      {formatCurrency(minimumMonthly)}/mo) • <strong>{riskTolerance}</strong> •{' '}
                      <strong>{targetCalc.years}yr</strong> runway •{' '}
                      <strong>{formatCompactCurrency(retirementGoalAmount)}</strong> goal
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#10B981]">
                    {goalHorizon}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {submitError && (
            <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-600 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 1 || saving}
              onClick={() => {
                setSubmitError(null);
                setStep((s) => (s === 3 ? 2 : 1));
              }}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 border transition-colors ${
                step === 1
                  ? 'opacity-40 cursor-not-allowed border-slate-200 text-slate-400'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            {step < 3 ? (
              <button
                type="button"
                disabled={(step === 1 && !isStep1Valid) || (step === 2 && !isTargetValid)}
                onClick={handleNext}
                className={`px-6 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${
                  (step === 1 && !isStep1Valid) || (step === 2 && !isTargetValid)
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-[#FACC15] hover:bg-[#FDE047] text-[#0F172A] shadow-md'
                }`}
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving || !isTargetValid}
                onClick={() => void handleFinish()}
                className="px-6 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-50 text-[#0F172A] text-sm font-bold flex items-center gap-2 shadow-md transition-all"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>Activate Personalized Trade Plan</span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
