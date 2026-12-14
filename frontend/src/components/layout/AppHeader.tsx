import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  LayoutDashboard,
  Video,
  Presentation,
  BarChart3,
  Settings,
  Stethoscope,
} from 'lucide-react';

export function AppHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
    { label: 'Interview', path: '/interview', icon: Video },
    { label: 'Presentation', path: '/presentation', icon: Presentation },
    { label: 'Reports', path: '/reports', icon: BarChart3 },
    { label: 'Settings', path: '/settings', icon: Settings },
  ];

  // Close mobile drawer on route navigation
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape key press
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 w-full bg-canvas/85 backdrop-blur-md border-b border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Identity */}
          <NavLink
            to="/"
            className="group flex items-center gap-3 text-slate-100 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-lg py-1 pr-2"
          >
            <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm shadow-brand-950/80 ring-1 ring-white/15 transition-transform duration-200 group-hover:scale-105">
              {/* Custom SVG Precision Aperture Lens Icon */}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5 h-5 text-white"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="8.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeOpacity="0.85"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="3.2"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
                <path
                  d="M12 3.5V7.5M20.5 12H16.5M12 20.5V16.5M3.5 12H7.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="leading-none">
              <span className="font-semibold text-[15px] tracking-tight text-white block">
                InterviewLens
                <span className="bg-gradient-to-r from-brand-400 to-cyan-300 bg-clip-text text-transparent ml-1 font-bold">
                  AI
                </span>
              </span>
              <span className="text-[10px] text-slate-400 block mt-1 tracking-wide">
                Assessment Platform
              </span>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav
            className="hidden md:flex items-center gap-1 bg-surface-card/90 border border-white/[0.06] rounded-xl p-1 shadow-surface-highlight"
            aria-label="Main Navigation"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`relative group flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                    isActive
                      ? 'bg-surface-subtle text-white font-semibold shadow-sm border border-white/[0.08]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon
                    className={`w-3.5 h-3.5 transition-transform duration-150 group-hover:scale-110 ${
                      isActive ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[5px] h-[2px] rounded-full bg-gradient-to-r from-brand-400 to-cyan-400"
                    />
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Right Quick Action */}
          <div className="hidden lg:flex items-center gap-2.5">
            <NavLink
              to="/diagnostics"
              className={({ isActive }) =>
                `group flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  isActive
                    ? 'bg-cyan-950/40 text-cyan-200 border-cyan-500/40'
                    : 'bg-surface-card text-slate-300 border-white/[0.07] hover:border-cyan-500/30 hover:text-white hover:bg-surface-elevated'
                }`
              }
            >
              <Stethoscope className="w-3.5 h-3.5 text-cyan-400 transition-transform duration-150 group-hover:rotate-6" aria-hidden="true" />
              <span>Pre-Flight</span>
            </NavLink>
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex items-center md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-surface-elevated border border-transparent hover:border-white/[0.08] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile Navigation"
          className="md:hidden border-b border-white/[0.07] bg-surface-card/95 backdrop-blur-md px-4 pt-2 pb-4 space-y-1 animate-fade-in"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  isActive
                    ? 'bg-surface-subtle text-white border border-white/[0.08]'
                    : 'text-slate-300 hover:bg-white/[0.04] hover:text-white border border-transparent'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-brand-400' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          <NavLink
            to="/diagnostics"
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                isActive
                  ? 'bg-cyan-950/40 text-cyan-200 border border-cyan-500/30'
                  : 'text-slate-300 hover:bg-white/[0.04] hover:text-white border border-transparent'
              }`
            }
          >
            <Stethoscope className="w-4 h-4 text-cyan-400" aria-hidden="true" />
            <span>Hardware Pre-Flight</span>
          </NavLink>
        </nav>
      )}
    </header>
  );
}
