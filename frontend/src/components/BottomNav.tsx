import React from 'react';
import type { ActiveTab } from '../types/clinical';

interface BottomNavProps {
  activeTab: ActiveTab;
  totalRecords: number;
  followupUrgentCount: number;
  highRiskCount: number;
  onSelectTab: (tab: ActiveTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  totalRecords,
  followupUrgentCount,
  highRiskCount,
  onSelectTab,
}) => {
  const tabClass = (tab: ActiveTab) =>
    activeTab === tab
      ? 'flex flex-col items-center justify-center py-1.5 rounded-[8px] text-pine bg-pine-soft transition-colors relative'
      : 'flex flex-col items-center justify-center py-1.5 rounded-[8px] text-ink-secondary hover:text-ink-primary transition-colors relative';

  return (
    <nav
      className="absolute bottom-0 left-0 right-0 bg-surface border-t border-hairline grid grid-cols-4 px-1.5 py-1.5 z-20"
      aria-label="Main navigation"
    >
      <button type="button" onClick={() => onSelectTab('record')} className={tabClass('record')}>
        <svg
          className="w-5 h-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="22" />
        </svg>
        <span className="text-[10px] font-semibold mt-0.5">Record</span>
      </button>

      <button type="button" onClick={() => onSelectTab('register')} className={tabClass('register')}>
        <div className="relative">
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            <rect x="8" y="2" width="8" height="4" rx="1" />
            <line x1="8" y1="11" x2="16" y2="11" />
            <line x1="8" y1="15" x2="13" y2="15" />
          </svg>
          <span className="font-mono text-[9px] font-semibold px-1 py-0.25 rounded-full bg-paper border border-frame text-ink-primary absolute -top-1 -right-3.5 leading-tight">
            {totalRecords}
          </span>
        </div>
        <span className="text-[10px] font-semibold mt-0.5">Register</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('followups')}
        className={tabClass('followups')}
      >
        <div className="relative">
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15 14" />
          </svg>
          {followupUrgentCount > 0 && (
            <span className="font-mono text-[9px] font-semibold px-1 py-0.25 rounded-full bg-ochre text-white absolute -top-1 -right-3.5 leading-tight">
              {followupUrgentCount}
            </span>
          )}
        </div>
        <span className="text-[10px] font-semibold mt-0.5">Follow-ups</span>
      </button>

      <button type="button" onClick={() => onSelectTab('alerts')} className={tabClass('alerts')}>
        <div className="relative">
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          {highRiskCount > 0 && (
            <span className="font-mono text-[9px] font-semibold px-1.5 py-0.25 rounded-full bg-crimson text-white absolute -top-1 -right-3.5 leading-tight">
              {highRiskCount}
            </span>
          )}
        </div>
        <span className="text-[10px] font-semibold mt-0.5">Alerts</span>
      </button>
    </nav>
  );
};
