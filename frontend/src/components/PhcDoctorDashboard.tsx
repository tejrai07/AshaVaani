import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchReferralsFromApi,
  updateReferralApi,
  type AuthSession,
  type ReferralStatus,
  type ServerReferralDto,
} from '../lib/api';
import { CATEGORIES } from '../lib/constants';
import { formatTimeShort, formatVitalPills } from '../lib/export';
import { serverVisitToLocal } from '../lib/sync';
import { VitalsSparkline } from './VitalsSparkline';

interface PhcDoctorDashboardProps {
  session: AuthSession;
  onOpenAuth: () => void;
  onToast: (msg: string, tone?: 'pine' | 'sage' | 'ochre' | 'crimson') => void;
}

type StatusFilter = 'ALL' | ReferralStatus;

export const PhcDoctorDashboard: React.FC<PhcDoctorDashboardProps> = ({
  session,
  onOpenAuth,
  onToast,
}) => {
  const [referrals, setReferrals] = useState<ServerReferralDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchReferralsFromApi('ALL', session.access_token);
      setReferrals(list);
      if (list.length > 0) {
        setSelectedId((prev) =>
          prev && list.some((r) => r.id === prev) ? prev : list[0].id
        );
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach backend /api/referrals'
      );
    } finally {
      setLoading(false);
    }
  }, [session.access_token]);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const selected = referrals.find((r) => r.id === selectedId) || null;

  useEffect(() => {
    setNotesDraft(selected?.doctor_notes || '');
  }, [selected?.id, selected?.doctor_notes]);

  const handleUpdateStatus = async (nextStatus: ReferralStatus) => {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await updateReferralApi(
        selected.id,
        { status: nextStatus, doctor_notes: notesDraft },
        session.access_token
      );
      setReferrals((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      onToast(`Referral updated to ${nextStatus}`, 'sage');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed', 'crimson');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await updateReferralApi(
        selected.id,
        { doctor_notes: notesDraft },
        session.access_token
      );
      setReferrals((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      onToast('Clinical notes saved', 'pine');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save notes', 'crimson');
    } finally {
      setSaving(false);
    }
  };

  const counts = {
    ALL: referrals.length,
    OPEN: referrals.filter((r) => r.status === 'OPEN').length,
    ACKNOWLEDGED: referrals.filter((r) => r.status === 'ACKNOWLEDGED').length,
    RESOLVED: referrals.filter((r) => r.status === 'RESOLVED').length,
  };

  const visible =
    statusFilter === 'ALL'
      ? referrals
      : referrals.filter((r) => r.status === statusFilter);

  const statusBadgeClass = (s: ReferralStatus) => {
    if (s === 'OPEN') return 'bg-crimson-soft border-crimson-border text-crimson';
    if (s === 'ACKNOWLEDGED') return 'bg-ochre-soft border-ochre-border text-ochre';
    return 'bg-sage-soft border-sage-border text-sage';
  };

  return (
    <div className="min-h-screen bg-backdrop p-3 sm:p-6">
      <div className="max-w-[1120px] mx-auto bg-paper border border-frame rounded-[16px] overflow-hidden flex flex-col min-h-[820px]">
        {/* Desktop Header */}
        <header className="bg-surface border-b border-hairline px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[8px] bg-pine text-white flex items-center justify-center shrink-0">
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
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[16px] font-bold text-ink-primary">
                  ASHA-Vaani · PHC Triage Inbox
                </h1>
                <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[5px] bg-crimson-soft border border-crimson-border text-crimson">
                  MEDICAL OFFICER
                </span>
              </div>
              <p className="text-[11px] text-ink-secondary mt-0.5">
                {session.user.name} · {session.user.ward}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadReferrals}
              className="px-3 py-1.5 rounded-[8px] bg-paper hover:bg-hairline/60 border border-hairline text-[12px] font-semibold text-ink-primary transition-colors"
            >
              Refresh Inbox
            </button>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3 py-1.5 rounded-[8px] bg-pine hover:bg-pine-hover text-white text-[12px] font-semibold transition-colors"
            >
              Switch Role / Account
            </button>
          </div>
        </header>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-5 py-3.5 border-b border-hairline bg-surface">
          {(
            [
              { key: 'ALL', label: 'Total Referrals', tone: 'text-ink-primary' },
              { key: 'OPEN', label: 'Open / Urgent', tone: 'text-crimson' },
              { key: 'ACKNOWLEDGED', label: 'Acknowledged', tone: 'text-ochre' },
              { key: 'RESOLVED', label: 'Resolved', tone: 'text-sage' },
            ] as const
          ).map((stat) => (
            <button
              key={stat.key}
              type="button"
              onClick={() => setStatusFilter(stat.key)}
              className={`text-left p-3 rounded-[10px] border transition-colors ${
                statusFilter === stat.key
                  ? 'bg-paper border-ink-primary'
                  : 'bg-paper/60 border-hairline hover:bg-paper'
              }`}
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                {stat.label}
              </div>
              <div className={`font-mono text-[20px] font-semibold mt-1 leading-none ${stat.tone}`}>
                {counts[stat.key]}
              </div>
            </button>
          ))}
        </div>

        {/* Two-Column Inbox + Clinical Review */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-hairline">
          {/* Left Column: Referral Queue */}
          <div className="lg:col-span-5 p-4 space-y-2.5 overflow-y-auto max-h-[680px]">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                Incoming HIGH_RISK Referrals ({visible.length})
              </span>
            </div>

            {loading ? (
              <div className="p-6 text-center text-[12px] text-ink-secondary">
                Loading referral queue...
              </div>
            ) : error ? (
              <div className="p-4 rounded-[10px] bg-crimson-soft border border-crimson-border text-[12px] text-crimson">
                {error}
              </div>
            ) : visible.length === 0 ? (
              <div className="p-6 bg-surface border border-hairline rounded-[12px] text-center text-[12px] text-ink-secondary">
                No referrals in {statusFilter} status.
              </div>
            ) : (
              visible.map((ref) => {
                const v = serverVisitToLocal(ref.visit);
                const cat = CATEGORIES[v.category] || CATEGORIES.general;
                const vitals = formatVitalPills(v);
                const isSelected = ref.id === selectedId;

                return (
                  <button
                    key={ref.id}
                    type="button"
                    onClick={() => setSelectedId(ref.id)}
                    className={`w-full text-left p-3.5 rounded-[12px] border transition-colors space-y-2 ${
                      isSelected
                        ? 'bg-surface border-pine ring-1 ring-pine'
                        : 'bg-surface border-hairline hover:bg-surface/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dotClass}`} />
                          <span className="text-[14px] font-bold text-ink-primary truncate">
                            {v.patient_name}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] text-ink-secondary mt-0.5">
                          {v.ward} · {cat.shortLabel} · {formatTimeShort(v.recorded_at)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-[9px] font-semibold uppercase px-2 py-0.5 rounded-[5px] border ${statusBadgeClass(
                          ref.status
                        )}`}
                      >
                        {ref.status}
                      </span>
                    </div>

                    <p className="text-[12px] text-crimson font-medium leading-snug">
                      {v.risk_reason}
                    </p>

                    <div className="flex flex-wrap gap-1">
                      {vitals.map((p) => (
                        <span
                          key={p}
                          className="font-mono text-[10px] px-2 py-0.5 rounded-[5px] bg-paper border border-hairline text-ink-primary"
                        >
                          {p}
                        </span>
                      ))}
                      {ref.notified_via && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded-[5px] bg-pine-soft text-pine">
                          via {ref.notified_via}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Selected Referral Detail & Workflow */}
          <div className="lg:col-span-7 p-5 overflow-y-auto max-h-[680px]">
            {!selected ? (
              <div className="h-full flex items-center justify-center text-[13px] text-ink-secondary">
                Select a referral from the triage inbox to review vitals and update status.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-surface border border-hairline rounded-[12px] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-hairline">
                    <div>
                      <h2 className="text-[16px] font-bold text-ink-primary">
                        {selected.visit.patient_name}
                      </h2>
                      <div className="font-mono text-[11px] text-ink-secondary mt-0.5">
                        {selected.visit.ward}
                        {selected.visit.age_text ? ` · ${selected.visit.age_text}` : ''}
                        {selected.visit.abha_id ? ` · ABHA ${selected.visit.abha_id}` : ''} ·{' '}
                        {CATEGORIES[selected.visit.category].label}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-semibold uppercase px-2.5 py-1 rounded-[6px] border ${statusBadgeClass(
                        selected.status
                      )}`}
                    >
                      {selected.status}
                    </span>
                  </div>

                  <div className="p-3 rounded-[8px] bg-crimson-soft border border-crimson-border">
                    <div className="font-mono text-[10px] font-semibold uppercase text-crimson">
                      Automated NHM / WHO Triage Alert
                    </div>
                    <p className="text-[13px] font-medium text-ink-primary mt-0.5">
                      {selected.visit.risk_reason}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                    <div className="bg-paper border border-hairline rounded-[8px] p-3">
                      <div className="text-[10px] font-semibold uppercase text-ink-tertiary">
                        Symptoms & Findings
                      </div>
                      <div className="font-medium text-ink-primary mt-1">
                        {selected.visit.symptoms.join(', ') || 'None noted'}
                      </div>
                    </div>
                    <div className="bg-paper border border-hairline rounded-[8px] p-3">
                      <div className="text-[10px] font-semibold uppercase text-ink-tertiary">
                        Supplies / Medication
                      </div>
                      <div className="font-medium text-ink-primary mt-1">
                        {selected.visit.stock_needed.join(', ') ||
                          selected.visit.med_adherence ||
                          'None noted'}
                      </div>
                    </div>
                  </div>

                  {selected.visit.transcript && (
                    <div className="bg-paper border border-hairline rounded-[8px] p-3">
                      <div className="text-[10px] font-semibold uppercase text-ink-tertiary">
                        ASHA Field Voice Transcript ({selected.visit.engine_used})
                      </div>
                      <p className="text-[12px] text-ink-secondary mt-1">
                        "{selected.visit.transcript}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Longitudinal Vitals Sparklines */}
                <div className="bg-surface border border-hairline rounded-[12px] p-4 space-y-3">
                  <VitalsSparkline
                    visits={selected.patient_history.map(serverVisitToLocal)}
                  />
                </div>

                {/* Clinical Notes & Status Workflow */}
                <div className="bg-surface border border-hairline rounded-[12px] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="docNotes"
                      className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary"
                    >
                      Medical Officer Clinical Notes
                    </label>
                    <span className="font-mono text-[10px] text-ink-tertiary">
                      Updated {formatTimeShort(selected.updated_at)}
                    </span>
                  </div>

                  <textarea
                    id="docNotes"
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Enter triage instructions, medication adjustments, or referral ambulance dispatch notes..."
                    className="w-full p-3 rounded-[8px] bg-paper border border-hairline text-[12px] text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:border-pine"
                  />

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveNotes}
                      className="px-3.5 py-2 rounded-[8px] bg-surface hover:bg-paper border border-frame text-[12px] font-semibold text-ink-primary transition-colors"
                    >
                      Save Notes
                    </button>

                    {selected.status !== 'ACKNOWLEDGED' && selected.status !== 'RESOLVED' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleUpdateStatus('ACKNOWLEDGED')}
                        className="px-4 py-2 rounded-[8px] bg-ochre hover:bg-ochre/90 text-white text-[12px] font-semibold transition-colors"
                      >
                        Acknowledge Referral
                      </button>
                    )}

                    {selected.status !== 'RESOLVED' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleUpdateStatus('RESOLVED')}
                        className="px-4 py-2 rounded-[8px] bg-pine hover:bg-pine-hover text-white text-[12px] font-semibold transition-colors"
                      >
                        Mark Resolved
                      </button>
                    )}

                    {selected.status === 'RESOLVED' && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleUpdateStatus('OPEN')}
                        className="px-3.5 py-2 rounded-[8px] bg-paper hover:bg-hairline border border-hairline text-[12px] font-semibold text-ink-secondary transition-colors"
                      >
                        Re-open
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
