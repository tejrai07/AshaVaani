import React from 'react';
import { CATEGORIES } from '../lib/constants';
import { formatTimeShort, formatVitalPills } from '../lib/export';
import type { ClinicalCategory, VisitRecord } from '../types/clinical';

export type RegisterFilterCat = 'all' | ClinicalCategory;

interface RegisterTabProps {
  records: VisitRecord[];
  filterCat: RegisterFilterCat;
  searchQuery: string;
  isOnline: boolean;
  onChangeFilterCat: (cat: RegisterFilterCat) => void;
  onChangeSearch: (q: string) => void;
  onExportCsv: (filtered: VisitRecord[]) => void;
  onSyncAll: () => void;
  onOpenDetail: (record: VisitRecord) => void;
}

export const RegisterTab: React.FC<RegisterTabProps> = ({
  records,
  filterCat,
  searchQuery,
  isOnline,
  onChangeFilterCat,
  onChangeSearch,
  onExportCsv,
  onSyncAll,
  onOpenDetail,
}) => {
  const counts: Record<RegisterFilterCat, number> = {
    all: records.length,
    maternal: 0,
    child: 0,
    ncd: 0,
    general: 0,
  };
  records.forEach((r) => {
    counts[r.category] += 1;
  });

  const q = searchQuery.trim().toLowerCase();
  const filtered = records.filter((r) => {
    if (filterCat !== 'all' && r.category !== filterCat) return false;
    if (!q) return true;
    const hay = [
      r.patient_name,
      r.ward,
      r.id,
      r.category,
      (r.symptoms || []).join(' '),
      (r.stock_needed || []).join(' '),
      r.vaccine_status || '',
      r.med_adherence || '',
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });

  const queuedCount = records.filter((r) => r.syncStatus === 'queued').length;
  const matRecords = records.filter((r) => r.category === 'maternal');
  const matHigh = matRecords.filter((r) => r.risk_level === 'HIGH_RISK').length;
  const matIfa = matRecords.filter((r) =>
    (r.stock_needed || []).some((s) => /ifa|iron/i.test(s))
  ).length;

  const filterButtons: Array<{ key: RegisterFilterCat; label: string; dotClass?: string }> = [
    { key: 'all', label: 'All' },
    { key: 'maternal', label: 'Maternal', dotClass: 'bg-cat-maternal' },
    { key: 'child', label: 'Child', dotClass: 'bg-cat-child' },
    { key: 'ncd', label: 'NCD', dotClass: 'bg-cat-ncd' },
    { key: 'general', label: 'General', dotClass: 'bg-cat-general' },
  ];

  return (
    <section className="space-y-3">
      {/* Search + CSV Export */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <svg
            className="w-4 h-4 text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search name, ward, ID, symptom..."
            className="w-full pl-9 pr-3 py-2 rounded-[8px] bg-surface border border-hairline text-[12px] text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:border-pine"
          />
        </div>
        <button
          type="button"
          onClick={() => onExportCsv(filtered)}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-surface hover:bg-paper border border-hairline text-[12px] font-semibold text-ink-primary transition-colors"
          title="Export filtered records to CSV"
        >
          <svg
            className="w-3.5 h-3.5 text-pine"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>CSV</span>
        </button>
      </div>

      {/* Offline Queue Banner */}
      {queuedCount > 0 && (
        <div className="bg-ochre-soft border border-ochre-border rounded-[12px] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-ochre">
              {queuedCount} record{queuedCount > 1 ? 's' : ''} queued offline
            </div>
            <div className="text-[11px] text-ink-secondary">
              {isOnline
                ? 'Connection restored — ready to sync to RCH / ABDM'
                : 'Stored locally in IndexedDB; tap Online to sync'}
            </div>
          </div>
          <button
            type="button"
            onClick={onSyncAll}
            className="shrink-0 px-3 py-1.5 rounded-[8px] bg-pine hover:bg-pine-hover text-white text-[11px] font-semibold transition-colors"
          >
            {isOnline ? `Sync Queued (${queuedCount})` : 'Go Online & Sync'}
          </button>
        </div>
      )}

      {/* Clinical Section Filter Tabs */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
        role="tablist"
        aria-label="Register sections"
      >
        {filterButtons.map((btn) => {
          const active = btn.key === filterCat;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => onChangeFilterCat(btn.key)}
              className={
                active
                  ? 'shrink-0 px-2.5 py-1.5 rounded-[8px] text-[12px] font-semibold border border-ink-primary bg-ink-primary text-white transition-colors flex items-center gap-1.5'
                  : 'shrink-0 px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium border border-hairline bg-surface text-ink-secondary hover:text-ink-primary transition-colors flex items-center gap-1.5'
              }
            >
              {btn.dotClass && <span className={`w-2 h-2 rounded-full ${btn.dotClass}`} />}
              <span>{btn.label}</span>
              <span className="font-mono text-[10px]">{counts[btn.key]}</span>
            </button>
          );
        })}
      </div>

      {/* Maternal Flagship PMSMA / RCH Overview Strip */}
      {filterCat === 'maternal' && (
        <div className="bg-surface border border-hairline border-t-[3px] border-t-cat-maternal rounded-[12px] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[12px] font-bold text-ink-primary uppercase tracking-wider">
                Maternal Care · PMSMA / RCH Flagship
              </h3>
              <p className="text-[11px] text-ink-secondary mt-0.5">
                Antenatal & postnatal surveillance register
              </p>
            </div>
            <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[6px] bg-paper border border-hairline text-cat-maternal">
              ANC / PNC
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-paper border border-hairline rounded-[8px] p-2">
              <div className="font-mono text-[16px] font-semibold text-ink-primary leading-none">
                {matRecords.length}
              </div>
              <div className="text-[10px] text-ink-secondary mt-1">Mothers Logged</div>
            </div>
            <div className="bg-crimson-soft border border-crimson-border rounded-[8px] p-2">
              <div className="font-mono text-[16px] font-semibold text-crimson leading-none">
                {matHigh}
              </div>
              <div className="text-[10px] text-crimson mt-1">High-Risk ANC</div>
            </div>
            <div className="bg-paper border border-hairline rounded-[8px] p-2">
              <div className="font-mono text-[16px] font-semibold text-pine leading-none">
                {matIfa}
              </div>
              <div className="text-[10px] text-ink-secondary mt-1">IFA Refills Due</div>
            </div>
          </div>
        </div>
      )}

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="bg-surface border border-hairline rounded-[12px] p-8 text-center">
          <div className="text-[13px] font-semibold text-ink-primary">No matching records</div>
          <p className="text-[11px] text-ink-secondary mt-1">
            Switch section filter or capture a new voice visit.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((r) => {
            const cat = CATEGORIES[r.category] || CATEGORIES.general;
            const isHigh = r.risk_level === 'HIGH_RISK';
            const vitals = formatVitalPills(r);

            return (
              <article
                key={r.client_uuid}
                onClick={() => onOpenDetail(r)}
                className={`cursor-pointer bg-surface hover:bg-paper/40 border ${
                  isHigh ? 'border-crimson-border' : 'border-hairline'
                } rounded-[12px] p-3.5 transition-colors space-y-2.5`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dotClass}`} />
                      <h3 className="text-[14px] font-bold text-ink-primary truncate">
                        {r.patient_name}
                      </h3>
                    </div>
                    <div className="font-mono text-[10px] text-ink-secondary mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>{r.id}</span>
                      <span>·</span>
                      <span>{r.ward}</span>
                      <span>·</span>
                      <span>{formatTimeShort(r.recorded_at)}</span>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[6px] border ${
                      isHigh
                        ? 'bg-crimson-soft border-crimson-border text-crimson'
                        : 'bg-sage-soft border-sage-border text-sage'
                    }`}
                  >
                    {isHigh ? 'High Risk' : 'Routine'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {vitals.map((v) => (
                    <span
                      key={v}
                      className="font-mono text-[11px] font-medium px-2 py-0.5 rounded-[6px] bg-paper border border-hairline text-ink-primary"
                    >
                      {v}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-hairline text-[11px]">
                  <span className="font-medium text-ink-secondary truncate">
                    {cat.shortLabel}
                    {r.symptoms && r.symptoms.length > 0 ? ` · ${r.symptoms.join(', ')}` : ''}
                  </span>
                  <span
                    className={`shrink-0 font-mono text-[10px] ${
                      r.syncStatus === 'queued'
                        ? 'text-ochre font-semibold'
                        : 'text-ink-tertiary'
                    }`}
                  >
                    {r.syncStatus === 'queued' ? 'Queued Offline' : 'Synced'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
