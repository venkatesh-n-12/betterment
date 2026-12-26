import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';
import { useRegion } from '../context/RegionContext';

interface LandingPageProps {
  onOpenAuth: (mode: 'signin' | 'signup') => void;
}

interface HeroSlide {
  id: string;
  eyebrow: string;
  exampleLabelIndia?: string;
  exampleLabelGlobal?: string;
  titleIndia: string;
  titleGlobal: string;
  descIndia: string;
  descGlobal: string;
  highlightCodeIndia: string;
  highlightCodeGlobal: string;
  primaryCta: string;
  secondaryCta: string;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'personalized-trades',
    eyebrow: 'PERSONALIZED INVESTING',
    exampleLabelIndia: 'Example • 30 years, 10% assumed, not guaranteed',
    exampleLabelGlobal: 'Example • 30 years, 10% assumed, not guaranteed',
    titleIndia: 'Start with ₹4,900/mo toward ₹1 Crore',
    titleGlobal: 'Start with $490/mo toward $1 Million',
    descIndia:
      'Betterment AI builds a custom NSE & BSE trade plan from your age, retirement target, and risk comfort. Every order is sized to your exact monthly goal.',
    descGlobal:
      'Betterment AI builds a custom ETF & equity trade plan from your age, retirement target, and risk comfort. Every order is sized to your exact monthly goal.',
    highlightCodeIndia: 'Example calculation: 30 years, 10% assumed, not guaranteed',
    highlightCodeGlobal: 'Example calculation: 30 years, 10% assumed, not guaranteed',
    primaryCta: 'Get started',
    secondaryCta: 'Learn more',
  },
  {
    id: 'live-news',
    eyebrow: 'REAL-TIME INTELLIGENCE',
    titleIndia: 'Daily finance news mapped to your trades',
    titleGlobal: 'Daily finance news mapped to your trades',
    descIndia:
      'Live NewsData.io headlines scored for sentiment and market impact (1–10), with direct portfolio implications for NIFTY 50, Reliance, TCS, and Gold.',
    descGlobal:
      'Live NewsData.io headlines scored for sentiment and market impact (1–10), with direct portfolio implications for SPY, MSFT, AAPL, and Bonds.',
    highlightCodeIndia: 'Source: NewsData.io • Live India Business Feed',
    highlightCodeGlobal: 'Source: NewsData.io • Live Global Business Feed',
    primaryCta: 'Get started',
    secondaryCta: 'Learn more',
  },
  {
    id: 'risk-hedging',
    eyebrow: 'PORTFOLIO PROTECTION',
    titleIndia: 'Balance growth with smart risk buffers',
    titleGlobal: 'Balance growth with smart risk buffers',
    descIndia:
      'Whether your horizon is under 3 years or 30 years, our engine dynamically pairs core equities with Sovereign Gold Bonds and Liquid G-Sec reserves.',
    descGlobal:
      'Whether your horizon is under 3 years or 30 years, our engine dynamically pairs core equities with US Treasuries (SGOV/BND) and Gold (GLD).',
    highlightCodeIndia: 'Short-term: 6% • 3–7 yrs: 8% • Long-term: 8–12% assumed',
    highlightCodeGlobal: 'Short-term: 6% • 3–7 yrs: 8% • Long-term: 8–12% assumed',
    primaryCta: 'Get started',
    secondaryCta: 'Learn more',
  },
  {
    id: 'security',
    eyebrow: 'VERIFIED ACCESS',
    titleIndia: 'Bank-grade auth & real order ledger',
    titleGlobal: 'Bank-grade auth & real order ledger',
    descIndia:
      'Strict Supabase authentication protects every account with role enforcement, while your executed trades and onboarding plan persist securely.',
    descGlobal:
      'Strict Supabase authentication protects every account with role enforcement, while your executed trades and onboarding plan persist securely.',
    highlightCodeIndia: 'Strict password verification • Zero bypass',
    highlightCodeGlobal: 'Strict password verification • Zero bypass',
    primaryCta: 'Get started',
    secondaryCta: 'Learn more',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const { region, config } = useRegion();
  const [slideIdx, setSlideIdx] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isIndia = region === 'india';
  const activeSlide = HERO_SLIDES[slideIdx];
  const exampleNote = isIndia ? activeSlide.exampleLabelIndia : activeSlide.exampleLabelGlobal;

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  return (
    <div className="min-h-screen flex flex-col text-white overflow-x-hidden relative bg-[#1B6BC2]">
      {/* Full-Width Sticky Solid White Top Navigation Bar (Landing Page Only) */}
      <header
        className={`sticky top-0 z-40 w-full bg-white transition-shadow duration-200 ${
          isScrolled ? 'shadow-md' : 'shadow-none'
        }`}
        style={{ borderBottom: 'var(--bm-border-header)' }}
      >
        <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-8 lg:px-10 h-16 md:h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-7 lg:gap-9 min-w-0">
            {/* Original Betterment AI B + Curve Mark (high contrast on white) */}
            <button
              type="button"
              onClick={() => setSlideIdx(0)}
              className="flex items-center gap-2.5 shrink-0 transition-opacity hover:opacity-90 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E2A47] focus-visible:ring-offset-2"
              style={{ borderRadius: 'var(--bm-radius-control)' }}
            >
              <svg
                viewBox="0 0 36 36"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-8 h-8 shrink-0"
                aria-hidden="true"
              >
                <rect
                  x="1"
                  y="1"
                  width="34"
                  height="34"
                  rx="10"
                  fill="#F0F6FC"
                  stroke="#0E2A47"
                  strokeWidth="1.5"
                />
                <path
                  d="M11 26V10H18.5C21.2 10 23 11.4 23 13.7C23 15.6 21.8 16.9 20 17.3C22.2 17.7 23.6 19.3 23.6 21.5C23.6 24.3 21.4 26 18.2 26H11Z"
                  stroke="#0E2A47"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M8.5 24.5C13.5 23.5 18 19.2 26.8 11.2"
                  stroke="#08785A"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="27.2" cy="10.8" r="2.2" fill="#FACC15" />
              </svg>
              <span className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap text-[#0E2A47]">
                Betterment <span className="text-[#08785A]">AI</span>
              </span>
            </button>
          </div>

          {/* Right Nav Actions */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="hidden sm:inline-flex px-4 py-2 text-sm font-semibold text-[#0E2A47] hover:bg-slate-50 active:bg-slate-100 active:scale-[0.98] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E2A47] focus-visible:ring-offset-2"
              style={{
                border: 'var(--bm-border-button)',
                borderRadius: 'var(--bm-radius-control)',
              }}
            >
              Log in
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="px-4 sm:px-5 py-2 sm:py-2.5 bg-[#FACC15] hover:bg-[#FDE047] active:bg-[#EAB308] active:scale-[0.98] text-[#0F172A] text-sm font-bold shadow-sm transition-all whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E2A47] focus-visible:ring-offset-2"
              style={{ borderRadius: 'var(--bm-radius-control)' }}
            >
              Get started
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="landing-mobile-menu"
              className="sm:hidden p-2 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-[#0E2A47] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E2A47]"
              style={{
                border: 'var(--bm-border-button)',
                borderRadius: 'var(--bm-radius-control)',
              }}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* White Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <nav
          id="landing-mobile-menu"
          aria-label="Mobile navigation"
          className="sticky top-16 z-30 sm:hidden bg-white border-b border-slate-200 px-5 py-4 shadow-md"
        >
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAuth('signin');
            }}
            className="w-full py-2.5 text-center text-sm font-semibold text-[#0E2A47] hover:bg-slate-50 active:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E2A47]"
            style={{
              border: 'var(--bm-border-button)',
              borderRadius: 'var(--bm-radius-control)',
            }}
          >
            Log in
          </button>
        </nav>
      )}

      {/* Main Split Hero Section */}
      <main className="relative z-10 flex-1 w-full max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-10 flex items-center py-8 lg:py-4">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
          {/* Left Hero Copy — Always opacity-100 so text never disappears even if animations fail or reduced-motion is enabled */}
          <div className="lg:col-span-6 space-y-5 max-w-xl opacity-100 relative z-20">
            <p className="text-xs font-bold tracking-[0.14em] uppercase text-white">
              {activeSlide.eyebrow} • {config.shortLabel.toUpperCase()}
            </p>

            <div className="space-y-2.5">
              <h1
                className="text-4xl sm:text-5xl xl:text-[56px] font-medium leading-[1.08] tracking-[-0.02em] text-white"
                style={{ fontFamily: "'Newsreader', Georgia, serif" }}
              >
                {isIndia ? activeSlide.titleIndia : activeSlide.titleGlobal}
              </h1>
              {exampleNote && (
                <p className="inline-block px-2.5 py-1 rounded-md bg-[#0E427E]/65 border border-white/25 text-xs font-semibold text-white">
                  {exampleNote}
                </p>
              )}
            </div>

            <p className="text-base sm:text-[17px] leading-relaxed text-white max-w-lg">
              {isIndia ? activeSlide.descIndia : activeSlide.descGlobal}
            </p>

            {activeSlide.id === 'risk-hedging' ? (
              <div className="flex flex-wrap items-center gap-2">
                {['Short-term: 6%', '3–7 yrs: 8%', 'Long-term: 8–12% assumed'].map((pill) => (
                  <span
                    key={pill}
                    className="px-3 py-1 rounded-full text-xs sm:text-sm font-semibold text-white bg-white/10"
                    style={{ border: 'var(--bm-border-pill)' }}
                  >
                    {pill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm sm:text-base font-bold text-white tracking-wide">
                {isIndia ? activeSlide.highlightCodeIndia : activeSlide.highlightCodeGlobal}
              </p>
            )}

            {/* Primary Solid Yellow CTA + Clear Outline Secondary Button */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-7 py-3.5 bg-[#FACC15] hover:bg-[#FDE047] text-[#0F172A] text-sm font-bold shadow-lg shadow-black/15 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B6BC2]"
                style={{ borderRadius: 'var(--bm-radius-control)' }}
              >
                {activeSlide.primaryCta}
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="px-7 py-3.5 bg-transparent hover:bg-white/15 border-2 border-white text-white text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1B6BC2]"
                style={{ borderRadius: 'var(--bm-radius-control)' }}
              >
                {activeSlide.secondaryCta}
              </button>
            </div>

            {/* Subtle Disclaimer with thin divider above (high contrast >= 4.5:1 on #1B6BC2) */}
            <p
              className="pt-3 mt-1 text-xs leading-relaxed text-white max-w-md"
              style={{ borderTop: 'var(--bm-border-divider)' }}
            >
              Assumed returns (6% under 3 yrs, 8% for 3–7 yrs, 8–12% over 7 yrs) are planning
              assumptions, not guarantees. AI insights are for informational purposes only.
            </p>
          </div>

          {/* Right Hero Visual: 24px rounded frame with 1px white border @ 20% opacity (does not clip head, phone, or hand) */}
          <div className="lg:col-span-6 relative flex items-end justify-center lg:justify-end min-h-[320px] sm:min-h-[460px] lg:min-h-[580px]">
            <div
              className="relative w-full max-w-[540px] lg:max-w-[650px] xl:max-w-[700px] overflow-hidden p-2"
              style={{
                border: 'var(--bm-border-hero-frame)',
                borderRadius: 'var(--bm-radius-hero)',
              }}
            >
            <div
              className="relative w-full overflow-hidden"
              style={{
                borderRadius: 'calc(var(--bm-radius-hero) - 6px)',
                maskImage:
                  'radial-gradient(ellipse 76% 80% at 52% 48%, black 46%, rgba(0,0,0,0.65) 68%, transparent 98%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 76% 80% at 52% 48%, black 46%, rgba(0,0,0,0.65) 68%, transparent 98%)',
              }}
            >
              <img
                src="/hero-investor.jpg"
                alt="Investor holding a smartphone displaying the Betterment AI mobile site"
                className="w-full h-auto object-cover select-none pointer-events-none block opacity-100"
              />
              {/* Soft blue edge vignette overlay to erase any photo border seam */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(to right, #1B6BC2 0%, transparent 22%, transparent 82%, #1B6BC2 100%), linear-gradient(to bottom, #1B6BC2 0%, transparent 18%, transparent 78%, #1B6BC2 100%)',
                }}
              />

              {/* Scaled HTML/SVG Phone Screen Overlay (exact banking-app UI on the screen, never covers fingers/frame) */}
              <div
                aria-label="Sample plan preview on phone screen"
                className="absolute z-10 pointer-events-none select-none overflow-hidden bg-white shadow-inner flex flex-col justify-between"
                style={{
                  left: '37%',
                  top: '46.5%',
                  width: '13.5%',
                  height: '29%',
                  borderRadius: '11% / 6%',
                  padding: '3.2% 2.4%',
                  containerType: 'size',
                }}
              >
                <div className="flex flex-col gap-[3cqh]">
                  <span
                    className="font-bold tracking-tight text-[#0E2A47] leading-none truncate"
                    style={{ fontSize: '9.5cqw' }}
                  >
                    Betterment <span className="text-[#08785A]">AI</span>
                  </span>
                  <span
                    className="inline-block self-start font-semibold text-[#08785A] bg-[#E6F4F0] rounded px-[4cqw] py-[1cqh] leading-none"
                    style={{ fontSize: '6.8cqw' }}
                  >
                    Sample plan
                  </span>
                </div>

                <div className="flex flex-col gap-[2.2cqh] my-auto">
                  <div className="flex flex-col border-b border-slate-100 pb-[1.8cqh]">
                    <span
                      className="text-slate-500 leading-tight"
                      style={{ fontSize: '6.8cqw' }}
                    >
                      Age 30 → Retire at 60
                    </span>
                  </div>
                  <div className="flex flex-col border-b border-slate-100 pb-[1.8cqh]">
                    <span
                      className="font-bold text-[#0E2A47] leading-tight tabular-nums"
                      style={{ fontSize: '9cqw' }}
                    >
                      Goal ₹1 Crore
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span
                      className="font-extrabold text-[#0E2A47] leading-tight tabular-nums"
                      style={{ fontSize: '10.5cqw' }}
                    >
                      ₹4,900 <span className="font-semibold text-slate-500" style={{ fontSize: '6.8cqw' }}>/month</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-[1.2cqh] pt-[1cqh]">
                  <svg
                    viewBox="0 0 100 34"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-full h-auto"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 30 C 26 27, 46 22, 68 14 C 80 10, 90 6, 96 4"
                      stroke="#08785A"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M4 30 C 26 27, 46 22, 68 14 C 80 10, 90 6, 96 4 L 96 32 L 4 32 Z"
                      fill="#08785A"
                      fillOpacity="0.12"
                    />
                    <circle cx="96" cy="4" r="3" fill="#08785A" />
                  </svg>
                  <span
                    className="font-semibold text-[#08785A] leading-none"
                    style={{ fontSize: '6.8cqw' }}
                  >
                    Projected
                  </span>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
