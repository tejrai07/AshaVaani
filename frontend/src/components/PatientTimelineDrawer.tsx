import React, { useEffect, useMemo, useState } from 'react';
import { fetchPatientDetailFromApi } from '../lib/api';
import { CATEGORIES } from '../lib/constants';
import { formatTimeShort, formatVitalPills } from '../lib/export';
import { serverVisitToLocal } from '../lib/sync';
import type { VisitRecord } from '../types/clinical';
import { VitalsSparkline } from './VitalsSparkline';

interface PatientTimelineDrawerProps {
  record: VisitRecord | null;
  allLocalVisits: VisitRecord[];
  isOnline: boolean;
  authToken?: string | null;
  onClose: () => void;
  onOpenPhc: (record: VisitRecord) => void;
}

export const PatientTimelineDrawer: React.FC<PatientTimelineDrawerProps> = ({
  record,
  allLocalVisits,
  isOnline,
  authToken,
  onClose,
  onOpenPhc,
}) => {
  const [serverVisits, setServerVisits] = useState<VisitRecord[]>([]);

  useEffect(() => {
    setServerVisits([]);
    if (!record || !isOnline || !record.patient_id) return;

    let cancelled = false;
    fetchPatientDetailFromApi(record.patient_id, authToken).then((detail) => {
      if (cancelled || !detail) return;
      setServerVisits(detail.visits.map(serverVisitToLocal));
    });
    return () => {
      cancelled = true;
    };
  }, [record, isOnline, authToken]);

  const timelineVisits = useMemo(() => {
    if (!record) return [];
    const byUuid = new Map<string, VisitRecord>();

    const matchesPatient = (v: VisitRecord) =>
      v.patient_id === record.patient_id ||
      (v.patient_name.trim().toLowerCase() === record.patient_name.trim().toLowerCase() &&
        v.ward.trim().toLowerCase() === record.ward.trim().toLowerCase());

    allLocalVisits.filter(matchesPatient).forEach((v) => {
      byUuid.set(v.client_uuid, v);
    });
    serverVisits.forEach((v) => {
      if (!byUuid.has(v.client_uuid)) byUuid.set(v.client_uuid, v);
    });

    return Array.from(byUuid.values()).sort(
      (a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
    );
  }, [record, allLocalVisits, serverVisits]);

  if (!record) return null;

  const cat = CATEGORIES[record.category] || CATEGORIES.general;
  const activeVisit = timelineVisits[0] || record;

  return (
    <div className="fixed inset-0 z-50 bg-ink-primary/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[410px] bg-surface border border-frame rounded-[14px] overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-4 py-3 border-b border-hairline flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${cat.dotClass}`} />
              <h3 className="text-[15px] font-bold text-ink-primary truncate">
                {record.patient_name}
              </h3>
            </div>
            <p className="font-mono text-[11px] text-ink-secondary mt-0.5 truncate">
              {record.ward}
              {record.age_text ? ` · ${record.age_text}` : ''}
              {record.abha_id ? ` · ABHA ${record.abha_id}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[8px] bg-paper border border-hairline flex items-center justify-center text-ink-secondary hover:text-ink-primary"
            aria-label="Close patient detail"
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

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Latest Risk Summary */}
          <div
            className={`p-3 rounded-[8px] border ${
              activeVisit.risk_level === 'HIGH_RISK'
                ? 'bg-crimson-soft border-crimson-border text-crimson'
                : 'bg-sage-soft border-sage-border text-sage'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase">
                {activeVisit.risk_level === 'HIGH_RISK' ? 'High-Risk Referral' : 'Routine Care'}
              </span>
              <span className="font-mono text-[10px] text-ink-secondary">
                {timelineVisits.length} Visit{timelineVisits.length > 1 ? 's' : ''}
              </span>
            </div>
            <p className="text-[12px] text-ink-primary mt-0.5">{activeVisit.risk_reason}</p>
          </div>

          {/* Lightweight SVG Trend Sparklines */}
          <VitalsSparkline visits={timelineVisits} />

          {/* Chronological Visit Timeline */}
          <div className="space-y-2">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
              Chronological Visit Timeline
            </div>

            <div className="space-y-2.5 border-l-2 border-hairline pl-3 ml-1">
              {timelineVisits.map((v, idx) => {
                const vCat = CATEGORIES[v.category] || CATEGORIES.general;
                const vitals = formatVitalPills(v);
                const isHigh = v.risk_level === 'HIGH_RISK';
                return (
                  <div
                    key={v.client_uuid}
                    className={`relative bg-paper border ${
                      isHigh ? 'border-crimson-border' : 'border-hairline'
                    } rounded-[10px] p-3 space-y-2`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full border-2 border-surface absolute -left-[19px] top-3.5 ${
                        isHigh ? 'bg-crimson' : 'bg-pine'
                      }`}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-mono text-[10px] text-ink-secondary">
                        {formatTimeShort(v.recorded_at)} · {vCat.shortLabel}
                        {idx === 0 ? ' (Latest)' : ''}
                      </div>
                      <span
                        className={`font-mono text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-[4px] border ${
                          isHigh
                            ? 'bg-crimson-soft border-crimson-border text-crimson'
                            : 'bg-sage-soft border-sage-border text-sage'
                        }`}
                      >
                        {isHigh ? 'High Risk' : 'Normal'}
                      </span>
                    </div>

                    {vitals.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {vitals.map((p) => (
                          <span
                            key={p}
                            className="font-mono text-[10px] font-medium px-2 py-0.5 rounded-[5px] bg-surface border border-hairline text-ink-primary"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    )}

                    {(v.symptoms.length > 0 || v.stock_needed.length > 0) && (
                      <div className="text-[11px] text-ink-secondary">
                        {v.symptoms.length > 0 && (
                          <span>Findings: {v.symptoms.join(', ')}. </span>
                        )}
                        {v.stock_needed.length > 0 && (
                          <span className="text-pine">Supplies: {v.stock_needed.join(', ')}</span>
                        )}
                      </div>
                    )}

                    {v.raw_transcript && (
                      <p className="text-[11px] text-ink-secondary italic leading-snug">
                        "{v.raw_transcript}"
                      </p>
                    )}

                    <div className="flex items-center justify-between font-mono text-[9px] text-ink-tertiary pt-1 border-t border-hairline/70">
                      <span>{v.engine_used}</span>
                      <span>Due {formatTimeShort(v.followup_due)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-3.5 border-t border-hairline bg-paper flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPhc(activeVisit);
            }}
            className="flex-1 py-2.5 px-3 rounded-[8px] bg-crimson hover:bg-crimson/90 text-white text-[12px] font-semibold transition-colors"
          >
            Open PHC Doctor Referral
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-[8px] bg-surface hover:bg-hairline/40 border border-hairline text-[12px] font-semibold text-ink-primary transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
