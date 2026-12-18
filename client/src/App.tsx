import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { UnifiedNavbar } from './components/navigation/UnifiedNavbar';
import { GlobalSearchModal } from './components/navigation/GlobalSearchModal';
import { LandingPage } from './components/LandingPage';
import { UnifiedHome } from './components/home/UnifiedHome';
import { MatchCenter } from './components/sports/MatchCenter';
import { MatchDetailsPage } from './components/sports/MatchDetailsPage';
import { CryptoIntelligenceHub } from './components/crypto/CryptoIntelligenceHub';
import { SuperchartTerminal } from './components/tradingview/SuperchartTerminal';
import { EntertainmentDiscovery } from './components/entertainment/EntertainmentDiscovery';
import { AuthGateway } from './components/AuthGateway';
import { CustomerProfile } from './components/profile/CustomerProfile';
import { AuthSession } from './types';

// Support both VITE_API_URL and VITE_API_BASE_URL (with or without /api/v1 suffix)
const rawApiUrl = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const API_BASE = rawApiUrl
  ? (rawApiUrl.endsWith('/api/v1') ? rawApiUrl : `${rawApiUrl}/api/v1`)
  : 'http://127.0.0.1:8000/api/v1';


const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const LAST_ACTIVITY_KEY = 'pesaflip_last_activity';

export const App: React.FC = () => {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('pesaflip_theme');
    if (saved) return saved === 'dark';
    return false; // Default to white/light mode
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('pesaflip_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('pesaflip_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const saved = localStorage.getItem('pesaflip_auth_session');
      if (!saved) return null;
      const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || '0');
      if (lastActivity && Date.now() - lastActivity >= IDLE_TIMEOUT_MS) {
        localStorage.removeItem('pesaflip_auth_session');
        localStorage.removeItem(LAST_ACTIVITY_KEY);
        return null;
      }
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleAuthSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    setSessionExpiredNotice(false);
    localStorage.setItem('pesaflip_auth_session', JSON.stringify(newSession));
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  };

  const handleLogout = (expired = false) => {
    setSession(null);
    localStorage.removeItem('pesaflip_auth_session');
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    if (expired) {
      setSessionExpiredNotice(true);
      navigate('/auth');
    }
  };

  // Track user activity and enforce 30-minute idle session timeout
  useEffect(() => {
    if (!session) return;

    if (!localStorage.getItem(LAST_ACTIVITY_KEY)) {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
    }

    let lastWrite = 0;
    const recordActivity = () => {
      const now = Date.now();
      if (now - lastWrite > 5000) {
        lastWrite = now;
        localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
      }
    };

    const events: (keyof WindowEventMap)[] = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));

    const interval = window.setInterval(() => {
      const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || '0');
      if (lastActivity && Date.now() - lastActivity >= IDLE_TIMEOUT_MS) {
        handleLogout(true);
      }
    }, 15000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      window.clearInterval(interval);
    };
  }, [session]);

  // Determine if on landing page or auth page or full-bleed terminal
  const isLandingPage = location.pathname === '/' && !session;
  const isAuthPage = location.pathname === '/auth';
  const isTerminalPage = location.pathname.startsWith('/tradingview/terminal');
  const hidePlatformShell = isLandingPage || isAuthPage || isTerminalPage;

  return (
    <div className={`min-h-screen flex flex-col antialiased relative overflow-x-hidden micro-grid-bg font-sans transition-colors duration-200 ${isDark
      ? 'bg-[#050608] text-[#EDEEF0] selection:bg-[#3E4FFF]/30 selection:text-[#8D9BFF]'
      : 'bg-[#FAFAFB] text-[#111318] selection:bg-[#3E4FFF]/20 selection:text-[#3E4FFF]'
      }`}>
      {/* Background Micro1 Noise Layer & Ambient Electric Blue Spotlight */}
      <div className="fixed inset-0 pointer-events-none grain-overlay z-0 opacity-40" />
      <div className={`fixed top-0 left-1/2 -translate-x-1/2 w-[1100px] h-[500px] bg-gradient-to-b from-[#3E4FFF]/[0.15] via-[#00D2FF]/[0.05] to-transparent blur-[120px] pointer-events-none z-0 ${isDark ? 'opacity-100' : 'opacity-40'
        }`} />

      {/* Unified Global Platform Navigation */}
      {!hidePlatformShell && (
        <div className="relative z-50">
          <UnifiedNavbar
            userEmail={session?.user?.email}
            userName={session?.user?.username}
            onLogout={() => handleLogout(false)}
            onOpenSearch={() => setIsSearchOpen(true)}
            isDark={isDark}
            onToggleTheme={toggleTheme}
          />
        </div>
      )}

      {/* Session Expired Notification Modal */}
      {sessionExpiredNotice && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-white dark:bg-[#131722] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 font-bold text-lg">
                !
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Login Session Expired
                </h3>// make sure the user session checked regulary
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inactivity timeout (30 minutes)//
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              For your security, you have been signed out because your session was idle for 30 minutes. Please sign in again to continue.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSessionExpiredNotice(false)}
                className="px-4 py-2 rounded-lg bg-[#2962FF] hover:bg-[#1E53E5] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                OK, Sign In
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Cross-Domain Omni-Search Modal */}
      {!hidePlatformShell && (
        <GlobalSearchModal
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          apiBase={API_BASE}
        />
      )}

      {/* Main Content Viewport */}
      <main
        className={`flex-1 w-full mx-auto relative z-10 ${hidePlatformShell || isTerminalPage
          ? 'w-full'
          : 'max-w-7xl px-4 sm:px-6 lg:px-8 py-8'
          }`}
      >
        <Routes>
          {/* Public Landing Page at root when not authenticated; redirects to /discover if signed in */}
          <Route
            path="/"
            element={session ? <UnifiedHome apiBase={API_BASE} /> : <LandingPage isDark={isDark} onToggleTheme={toggleTheme} />}
          />

          {/* Authentication Gateway - authenticates users */}
          <Route
            path="/auth"
            element={
              session ? (
                <Navigate to="/sports" replace />
              ) : (
                <AuthGateway
                  onAuthSuccess={(s) => {
                    handleAuthSuccess(s);
                    navigate('/sports');
                  }}
                  apiBase={API_BASE}
                  isDark={isDark}
                  onToggleTheme={toggleTheme}
                />
              )
            }
          />

          {/* Customer Profile View */}
          <Route
            path="/profile"
            element={
              session ? (
                <CustomerProfile
                  session={session}
                  apiBase={API_BASE}
                  onLogout={handleLogout}
                />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />

          {/* 1. Sports Domain (Protected / Primary Experience) - this only poinst   to our sports bettting page */}
          <Route
            path="/sports"
            element={
              session ? (
                <MatchCenter apiBase={API_BASE} />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />
          <Route
            path="/sports/:id"
            element={
              session ? (
                <MatchDetailsPage apiBase={API_BASE} />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />

          {/* 2. TradingView Market Intelligence Domain */}
          <Route
            path="/tradingview"
            element={
              session ? (
                <CryptoIntelligenceHub apiBase={API_BASE} />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />
          <Route
            path="/tradingview/terminal"
            element={
              session ? (
                <SuperchartTerminal apiBase={API_BASE} onExit={() => navigate('/tradingview')} />
              ) : (
                <Navigate to="/auth" replace />//navigate auth
              )
            }
          />
          <Route
            path="/tradingview/:id"
            element={
              session ? (
                <CryptoIntelligenceHub apiBase={API_BASE} />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />
          {/* Legacy /crypto redirect to /tradingview */}
          <Route path="/crypto" element={<Navigate to="/tradingview" replace />} />
          <Route path="/crypto/:id" element={<Navigate to="/tradingview" replace />} />

          {/* 3. Entertainment & Media Discovery - basically plug an d  play */}
          <Route
            path="/entertainment"
            element={
              session ? (
                <EntertainmentDiscovery apiBase={API_BASE} />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />
          <Route
            path="/entertainment/:id"
            element={
              session ? (
                <EntertainmentDiscovery apiBase={API_BASE} />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />

          {/* 4. Discover & Unified Feed - discover */}
          <Route
            path="/discover"
            element={
              session ? (
                <UnifiedHome apiBase={API_BASE} />
              ) : (
                <Navigate to="/auth" replace />
              )
            }
          />

          {/* Legacy route compatibility */}
          <Route path="/app" element={<Navigate to="/sports" replace />} />

          {/* Catch-all Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Modern Platform Footer - Shown inside platform */}
      {!hidePlatformShell && !isTerminalPage && (
        <footer className={`border-t px-6 py-6 text-xs transition-colors duration-200 select-none ${isDark
          ? 'border-white/[0.07] bg-[#07090D] text-gray-400'
          : 'border-black/[0.08] bg-[#F3F4F6] text-gray-600 shadow-inner'
          }`}>
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-wrap items-center justify-center sm:justify-start space-x-3 sm:space-x-4">
              <span className={`font-semibold ${isDark ? 'text-gray-200' : 'text-gray-900'}`}>
                PesaFlip Intelligence
              </span>
              <span>•</span>
              <span>Sports AI Predictions</span>
              <span>•</span>
              <span>Market Analytics</span>
              <span>•</span>
              <span>Media Discovery</span>
            </div>
            <div>
              <span>© 2026 PesaFlip Ecosystem. Probabilistic predictions carry inherent sporting risk.</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
};

export default App;
