import { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  LayoutDashboard,
  Video,
  Presentation,
  Layers,
  BarChart3,
  Settings,
  Stethoscope,
  LogIn,
  LogOut,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function AppHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const location = useLocation();
  const { user, status, isAuthenticated, logout } = useAuth();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const signInState = isAuthPage
    ? undefined
    : { from: `${location.pathname}${location.search}${location.hash}` };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
      setMobileMenuOpen(false);
    }
  };

  const navItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
    { label: 'Interview', path: '/interview', icon: Video },
    { label: 'Presentation', path: '/presentation', icon: Presentation },
    { label: 'Decks', path: '/decks', icon: Layers },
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
    <header className="sticky top-0 z-40 w-full bg-canvas/95 backdrop-blur-md border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Identity */}
          <NavLink
            to="/"
            className="group flex items-center gap-3 text-ink hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded-lg py-1 pr-2"
          >
            <div className="relative w-9 h-9 rounded-lg bg-ink flex items-center justify-center text-white shadow-card transition-transform duration-200 group-hover:scale-105">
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
                  r="3.4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="1.35"
                  fill="#16A34A"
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
              <span className="font-semibold text-[15px] tracking-tight text-ink block">
                InterviewLens
                <span className="text-accent ml-1 font-bold">
                  AI
                </span>
              </span>
              <span className="text-[10px] text-ink-secondary block mt-1 tracking-wide">
                Assessment Platform
              </span>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <nav
            className="hidden md:flex items-center gap-1 bg-surface-subtle border border-line rounded-lg p-1"
            aria-label="Main Navigation"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`relative group flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                    isActive
                      ? 'bg-canvas text-ink font-semibold shadow-card border border-line'
                      : 'text-ink-secondary hover:text-ink hover:bg-canvas/75 border border-transparent'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon
                    className={`w-3.5 h-3.5 transition-transform duration-150 group-hover:scale-110 ${
                      isActive ? 'text-accent' : 'text-ink-secondary group-hover:text-ink'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[5px] h-[2px] rounded-full bg-accent"
                    />
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Right Quick Actions & Auth Status */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <NavLink
              to="/diagnostics"
              className={({ isActive }) =>
                `group hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  isActive
                    ? 'bg-accent-tint text-accent-dark border-accent-border font-semibold'
                    : 'bg-canvas text-ink border-line hover:border-line-strong hover:bg-surface-subtle'
                }`
              }
            >
              <Stethoscope className="w-3.5 h-3.5 text-accent transition-transform duration-150 group-hover:rotate-6 shrink-0" aria-hidden="true" />
              <span>Pre-Flight</span>
            </NavLink>

            {status === 'loading' ? (
              <span className="px-3 py-1.5 rounded-lg text-xs text-ink-secondary bg-surface-subtle border border-line whitespace-nowrap">
                Session…
              </span>
            ) : isAuthenticated && user ? (
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-surface-subtle border border-line text-ink whitespace-nowrap">
                  <User className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                  <span className="max-w-[130px] truncate">{user.full_name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-canvas text-ink border border-line hover:border-[#FECACA] hover:text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5 text-ink-secondary shrink-0" aria-hidden="true" />
                  <span>{isLoggingOut ? 'Signing out…' : 'Logout'}</span>
                </button>
              </div>
            ) : (
              <NavLink
                to="/login"
                state={signInState}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                    isActive
                      ? 'bg-accent-dark text-white border-accent-dark'
                      : 'bg-ink text-white border-ink hover:bg-ink-hover'
                  }`
                }
              >
                <LogIn className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
                <span>Sign In</span>
              </NavLink>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <div className="flex items-center md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-ink-secondary hover:text-ink hover:bg-surface-subtle border border-line bg-canvas transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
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
          className="md:hidden border-b border-line bg-canvas px-4 pt-2 pb-4 space-y-1 shadow-card-hover animate-fade-in"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  isActive
                    ? 'bg-surface-subtle text-ink font-semibold border border-line'
                    : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink border border-transparent'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? 'text-accent' : 'text-ink-secondary'}`}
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
              `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                isActive
                  ? 'bg-accent-tint text-accent-dark font-semibold border border-accent-border'
                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink border border-transparent'
              }`
            }
          >
            <Stethoscope className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Hardware Pre-Flight</span>
          </NavLink>

          <div className="pt-2 mt-2 border-t border-line">
            {status === 'loading' ? (
              <div className="px-3 py-2 text-xs text-ink-secondary">Checking session…</div>
            ) : isAuthenticated && user ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-subtle border border-line text-xs text-ink">
                  <User className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                  <span className="truncate font-medium">{user.full_name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={isLoggingOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-ink-secondary hover:bg-[#FEF2F2] hover:text-[#B91C1C] border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
                >
                  <LogOut className="w-4 h-4 text-ink-secondary" aria-hidden="true" />
                  <span>{isLoggingOut ? 'Signing out…' : 'Logout'}</span>
                </button>
              </div>
            ) : (
              <NavLink
                to="/login"
                state={signInState}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                    isActive
                      ? 'bg-accent-dark text-white border border-accent-dark'
                      : 'bg-ink text-white hover:bg-ink-hover border border-ink'
                  }`
                }
              >
                <LogIn className="w-4 h-4 text-white" aria-hidden="true" />
                <span>Sign In</span>
              </NavLink>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
