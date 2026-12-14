import React from 'react';
import { CATEGORIES } from '../lib/constants';
import { formatTimeShort, formatVitalPills } from '../lib/export';
import type { VisitRecord } from '../types/clinical';

interface AlertsTabProps {
  records: VisitRecord[];
  onOpenPhc: (record: VisitRecord) => void;
  onOpenDetail: (record: VisitRecord) => void;
}

export const AlertsTab: React.FC<AlertsTabProps> = ({
  records,
  onOpenPhc,
  onOpenDetail,
}) => {
  const highRisk = records.filter((r) => r.risk_level === 'HIGH_RISK');

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-crimson-soft border border-crimson-border rounded-[12px] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-crimson">
            PHC Escalations
          </div>
          <div className="font-mono text-[22px] font-semibold text-crimson mt-1 leading-none">
            {highRisk.length}
          </div>
          <div className="text-[11px] text-crimson/80 mt-1">Immediate MO review</div>
        </div>
        <div className="bg-surface border border-hairline rounded-[12px] p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
            48h Follow-Ups
          </div>
          <div className="font-mono text-[22px] font-semibold text-ink-primary mt-1 leading-none">
            {records.length}
          </div>
          <div className="text-[11px] text-ink-secondary mt-1">Scheduled visits</div>
        </div>
      </div>

      {/* High-Risk PHC Queue */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-ink-primary">
            High-Risk Doctor Escalation Queue
          </h2>
          <span className="font-mono text-[10px] text-ink-tertiary">NHM / WHO Rules</span>
        </div>

        {highRisk.length === 0 ? (
          <div className="bg-surface border border-hairline rounded-[12px] p-5 text-center">
            <div className="text-[12px] font-semibold text-ink-primary">
              No active high-risk escalations
            </div>
            <p className="text-[11px] text-ink-secondary mt-1">
              Record a high-risk maternal, NCD, child, or hypoxia case to populate doctor referrals.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {highRisk.map((r) => {
              const cat = CATEGORIES[r.category] || CATEGORIES.general;
              const vitals = formatVitalPills(r);

              return (
                <div
                  key={r.client_uuid}
                  className="bg-surface border border-crimson-border rounded-[12px] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${cat.dotClass}`} />
                        <span className="text-[14px] font-bold text-ink-primary">
                          {r.patient_name}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-ink-secondary mt-0.5">
                        {r.id} · {r.ward} · {cat.shortLabel}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[6px] bg-crimson-soft border border-crimson-border text-crimson">
                      Urgent
                    </span>
                  </div>

                  <p className="text-[12px] text-crimson font-medium leading-snug">
                    {r.risk_reason}
                  </p>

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

                  <button
                    type="button"
                    onClick={() => onOpenPhc(r)}
                    className="w-full py-2 px-3 rounded-[8px] bg-crimson hover:bg-crimson/90 text-white text-[12px] font-semibold transition-colors"
                  >
                    {r.notified_via
                      ? `Notified via ${r.notified_via} · Open PHC Referral`
                      : 'Escalate to PHC Doctor (WhatsApp / SMS)'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upcoming Follow-ups */}
      <div className="space-y-2 pt-2 border-t border-hairline">
        <div className="flex items-center justify-between">
          <h2 className="text-[12px] font-bold uppercase tracking-wider text-ink-primary">
            Upcoming Follow-Ups
          </h2>
          <span className="font-mono text-[10px] text-ink-tertiary">Home Visit Schedule</span>
        </div>

        <div className="space-y-2">
          {records.map((r) => {
            const cat = CATEGORIES[r.category] || CATEGORIES.general;
            return (
              <div
                key={r.client_uuid}
                onClick={() => onOpenDetail(r)}
                className="cursor-pointer bg-surface hover:bg-paper/40 border border-hairline rounded-[10px] px-3 py-2.5 flex items-center justify-between gap-2 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dotClass}`} />
                    <span className="text-[12px] font-semibold text-ink-primary truncate">
                      {r.patient_name}
                    </span>
                    <span className="font-mono text-[10px] text-ink-tertiary">{r.ward}</span>
                  </div>
                  <div className="text-[11px] text-ink-secondary mt-0.5 truncate">
                    {cat.shortLabel} ·{' '}
                    {r.risk_level === 'HIGH_RISK' ? 'Priority 24h re-check' : 'Routine follow-up'}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-[10px] font-semibold text-pine">
                    Due {formatTimeShort(r.followup_due)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
