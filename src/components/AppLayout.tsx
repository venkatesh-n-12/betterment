import React, { useState } from 'react';
import {
  CandlestickChart,
  Globe2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UploadCloud,
  X,
} from 'lucide-react';
import { AuthUser } from '../types';
import { useRegion } from '../context/RegionContext';
import { BrandLogo } from './BrandLogo';
import { RegionSwitcher } from './RegionSwitcher';

interface AppLayoutProps {
  user: AuthUser;
  theme: 'dark' | 'light';
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  user,
  theme,
  activeTab,
  onSelectTab,
  onToggleTheme,
  onSignOut,
  children,
}) => {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { config } = useRegion();

  const navItems =
    user.role === 'admin'
      ? [
          { id: 'admin-pipeline', label: 'AI Pipeline', icon: UploadCloud },
          { id: 'admin-keys', label: 'API Keys', icon: KeyRound },
          { id: 'admin-compliance', label: 'Compliance & Sync', icon: ShieldCheck },
        ]
      : [
          { id: 'trades', label: 'My Trades', icon: CandlestickChart },
          { id: 'overview', label: 'Portfolio', icon: LayoutDashboard },
          { id: 'insights', label: 'AI Insights', icon: Sparkles },
          { id: 'news', label: 'News AI and Chatbot', icon: Globe2 },
        ];

  const handleNavClick = (id: string) => {
    onSelectTab(id);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F0F6FC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 overflow-x-hidden">
      {/* Desktop Sidebar — Landing Page Royal Blue Gradient */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-gradient-to-b from-[#13549D] via-[#1B6BC2] to-[#0E427E] text-white shadow-xl z-30">
        <div className="p-6 border-b border-white/15">
          <BrandLogo size="md" tone="dark" />
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-white/60">
            Workspace Navigation
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  active
                    ? 'bg-[#FACC15] text-[#0F172A] shadow-md'
                    : 'text-white/85 hover:bg-white/12 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Workspace Controls */}
        <div className="p-4 border-t border-white/15 space-y-2.5">
          <div className="p-3 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user.name}</p>
              <p className="text-[11px] text-white/70 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 rounded-lg text-white/70 hover:text-[#FACC15] hover:bg-white/10 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-[#0E427E]/60 backdrop-blur-sm"
          />
          <div className="relative z-10 w-72 max-w-[82vw] bg-gradient-to-b from-[#13549D] via-[#1B6BC2] to-[#0E427E] text-white p-5 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-white/15">
                <BrandLogo size="sm" tone="dark" />
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-5 space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold ${
                        active
                          ? 'bg-[#FACC15] text-[#0F172A]'
                          : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/15">
              <div className="flex justify-center">
                <RegionSwitcher />
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out ({user.name})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-16 px-3.5 sm:px-6 lg:px-8 bg-white/95 dark:bg-[#0B1120]/90 backdrop-blur-xl border-b border-blue-100 dark:border-[#1F2937] flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl bg-blue-50 dark:bg-[#111827] border border-blue-100 dark:border-[#1F2937] text-[#1B6BC2] dark:text-slate-200 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="lg:hidden truncate">
              <BrandLogo size="sm" />
            </div>

            <div className="hidden lg:flex items-center gap-2.5 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-[#10B981]/10 border border-emerald-200 dark:border-[#10B981]/30 text-emerald-700 dark:text-[#10B981] font-bold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" />
                <span>{config.marketsBadge}</span>
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                Role:{' '}
                <strong className="text-[#1B6BC2] dark:text-white uppercase">{user.role}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <RegionSwitcher />
            </div>
            <div className="sm:hidden">
              <RegionSwitcher compact />
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle dark or light mode"
              className="p-2 rounded-xl bg-blue-50 dark:bg-[#111827] border border-blue-100 dark:border-[#1F2937] hover:border-[#1B6BC2] text-[#1B6BC2] dark:text-slate-300 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-xl border-t border-blue-100 dark:border-[#1F2937] px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_20px_rgba(19,84,157,0.08)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-3 rounded-xl text-[11px] font-bold transition-colors ${
                active ? 'text-[#1B6BC2]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
