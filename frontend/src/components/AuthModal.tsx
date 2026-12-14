import React, { useState } from 'react';
import { demoQuickLogin, loginWithPin, type AuthSession, type UserRole } from '../lib/api';

interface AuthModalProps {
  open: boolean;
  session: AuthSession | null;
  onClose: () => void;
  onAuthenticated: (session: AuthSession) => void;
  onSignOut: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  session,
  onClose,
  onAuthenticated,
  onSignOut,
}) => {
  const [phone, setPhone] = useState('9876543210');
  const [pin, setPin] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleDemo = async (role: UserRole) => {
    setError(null);
    setLoading(true);
    try {
      const next = await demoQuickLogin(role);
      onAuthenticated(next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backend unavailable for demo login');
    } finally {
      setLoading(false);
    }
  };

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const next = await loginWithPin(phone, pin);
      onAuthenticated(next);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-ink-primary/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[380px] bg-surface border border-frame rounded-[14px] overflow-hidden">
        <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
          <div>
            <h3 className="text-[14px] font-bold text-ink-primary">Role & Account Sign-In</h3>
            <p className="text-[11px] text-ink-secondary">
              Switch between ASHA Worker & PHC Medical Officer
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[8px] bg-paper border border-hairline flex items-center justify-center text-ink-secondary hover:text-ink-primary"
            aria-label="Close sign in"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="p-4 space-y-4">
          {session && (
            <div className="p-3 rounded-[10px] bg-pine-soft border border-pine/20 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12px] font-bold text-pine truncate">
                  {session.user.name}
                </div>
                <div className="font-mono text-[10px] text-ink-secondary">
                  {session.user.role} · {session.user.ward}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="px-2.5 py-1.5 rounded-[6px] bg-surface border border-hairline text-[11px] font-semibold text-ink-primary hover:bg-paper"
              >
                Sign Out
              </button>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-tertiary">
              Demo Quick-Login (JWT)
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('ASHA_WORKER')}
              className="w-full p-3 rounded-[10px] bg-paper hover:bg-hairline/50 border border-hairline text-left transition-colors flex items-center justify-between"
            >
              <div>
                <div className="text-[12px] font-bold text-ink-primary">
                  Priya Sharma · ASHA Worker
                </div>
                <div className="font-mono text-[10px] text-ink-secondary">
                  Ward 4 · Mobile Field Logger
                </div>
              </div>
              <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[5px] bg-pine text-white">
                ASHA
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => handleDemo('PHC_DOCTOR')}
              className="w-full p-3 rounded-[10px] bg-paper hover:bg-hairline/50 border border-hairline text-left transition-colors flex items-center justify-between"
            >
              <div>
                <div className="text-[12px] font-bold text-ink-primary">
                  Dr. Arvind Verma · PHC Doctor
                </div>
                <div className="font-mono text-[10px] text-ink-secondary">
                  Block PHC · Desktop Triage Inbox
                </div>
              </div>
              <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[5px] bg-crimson text-white">
                DOCTOR
              </span>
            </button>
          </div>

          <form onSubmit={handlePinLogin} className="space-y-2.5 pt-3 border-t border-hairline">
            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-tertiary">
              Phone & PIN Login
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (e.g. 9876543210)"
                className="px-2.5 py-2 rounded-[8px] bg-paper border border-hairline text-[12px] font-mono text-ink-primary focus:outline-none focus:border-pine"
              />
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="PIN (1234)"
                className="px-2.5 py-2 rounded-[8px] bg-paper border border-hairline text-[12px] font-mono text-ink-primary focus:outline-none focus:border-pine"
              />
            </div>

            {error && (
              <div className="text-[11px] font-medium text-crimson bg-crimson-soft border border-crimson-border rounded-[8px] px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-[8px] bg-ink-primary hover:bg-ink-primary/90 text-white text-[12px] font-semibold transition-colors"
            >
              {loading ? 'Signing in...' : 'Sign In with PIN'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
