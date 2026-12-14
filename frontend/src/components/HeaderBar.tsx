import React from 'react';
import type { AuthSession } from '../lib/api';
import { LANG_CONFIG } from '../lib/constants';
import type { LangCode } from '../types/clinical';

interface HeaderBarProps {
  lang: LangCode;
  isOnline: boolean;
  queuedCount: number;
  session: AuthSession | null;
  onSelectLang: (lang: LangCode) => void;
  onToggleOffline: () => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
}

const LANG_ORDER: LangCode[] = ['hi', 'mr', 'or', 'ta'];

export const HeaderBar: React.FC<HeaderBarProps> = ({
  lang,
  isOnline,
  queuedCount,
  session,
  onSelectLang,
  onToggleOffline,
  onOpenAuth,
  onOpenSettings,
}) => {
  return (
    <header className="bg-surface border-b border-hairline px-3.5 py-3 flex items-center justify-between gap-2 shrink-0 z-20">
      <div className="flex items-center gap-2 min-w-0">
        <div
          className="w-8 h-8 rounded-[8px] bg-pine text-white flex items-center justify-center shrink-0"
          aria-hidden="true"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <line x1="4" y1="10" x2="4" y2="14" />
            <line x1="8" y1="6" x2="8" y2="18" />
            <line x1="12" y1="3" x2="12" y2="21" />
            <line x1="16" y1="7" x2="16" y2="17" />
            <line x1="20" y1="10" x2="20" y2="14" />
          </svg>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="text-[14px] font-bold tracking-tight text-ink-primary leading-none truncate">
              ASHA-Vaani
            </h1>
            <button
              type="button"
              onClick={onOpenAuth}
              className="font-mono text-[9px] font-semibold px-1.5 py-0.5 rounded-[4px] bg-paper border border-hairline text-pine hover:border-pine transition-colors leading-none shrink-0"
              title="Switch Role / Sign In"
            >
              {session ? (session.user.role === 'PHC_DOCTOR' ? 'DOCTOR' : 'ASHA') : 'SIGN IN'}
            </button>
          </div>
          <button
            type="button"
            onClick={onToggleOffline}
            className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary hover:text-ink-primary transition-colors"
            title="Tap to toggle Online or Offline simulation"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-sage' : 'bg-ochre'}`}
            />
            <span className="font-mono text-[11px] leading-none">
              {isOnline ? 'Online' : 'Offline Queue'}
            </span>
            {queuedCount > 0 && (
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[4px] bg-ochre-soft text-ochre border border-ochre-border leading-none">
                {queuedCount} queued
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <div
          className="flex items-center bg-paper border border-hairline rounded-[8px] p-0.5"
          role="tablist"
          aria-label="Voice language"
        >
          {LANG_ORDER.map((code) => {
            const active = code === lang;
            return (
              <button
                key={code}
                type="button"
                onClick={() => onSelectLang(code)}
                className={
                  active
                    ? 'px-1.5 py-1 rounded-[6px] text-[11px] font-semibold bg-surface text-pine border border-hairline transition-colors'
                    : 'px-1.5 py-1 rounded-[6px] text-[11px] font-medium text-ink-secondary hover:text-ink-primary border border-transparent transition-colors'
                }
              >
                {LANG_CONFIG[code].short}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-8 h-8 rounded-[8px] bg-surface border border-hairline hover:bg-paper text-ink-secondary hover:text-ink-primary flex items-center justify-center transition-colors"
          aria-label="Open Demo and Settings"
          title="Demo & Settings"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="4" y1="21" x2="4" y2="14" />
            <line x1="4" y1="10" x2="4" y2="3" />
            <line x1="12" y1="21" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12" y2="3" />
            <line x1="20" y1="21" x2="20" y2="16" />
            <line x1="20" y1="12" x2="20" y2="3" />
            <line x1="1" y1="14" x2="7" y2="14" />
            <line x1="9" y1="8" x2="15" y2="8" />
            <line x1="17" y1="16" x2="23" y2="16" />
          </svg>
        </button>
      </div>
    </header>
  );
};
