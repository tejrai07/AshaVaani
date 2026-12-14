import React, { useMemo, useState } from 'react';
import type { FollowupBucket } from '../lib/api';
import { CATEGORIES } from '../lib/constants';
import { formatTimeShort, formatVitalPills } from '../lib/export';
import { classifyFollowup } from '../lib/sync';
import type { VisitRecord } from '../types/clinical';

interface FollowupsTabProps {
  records: VisitRecord[];
  onOpenDetail: (record: VisitRecord) => void;
}

type FilterBucket = 'all' | FollowupBucket;

export const FollowupsTab: React.FC<FollowupsTabProps> = ({ records, onOpenDetail }) => {
  const [bucketFilter, setBucketFilter] = useState<FilterBucket>('all');

  const items = useMemo(() => {
    const nowMs = Date.now();
    return records
      .map((visit) => {
        const { bucket, hoursRemaining } = classifyFollowup(visit.followup_due, nowMs);
        return { visit, bucket, hoursRemaining };
      })
      .sort((a, b) => a.hoursRemaining - b.hoursRemaining);
  }, [records]);

  const counts = useMemo(() => {
    const map: Record<FilterBucket, number> = {
      all: items.length,
      overdue: 0,
      due_24h: 0,
      due_48h: 0,
      due_72h: 0,
      later: 0,
    };
    items.forEach((i) => {
      map[i.bucket] += 1;
    });
    return map;
  }, [items]);

  const visible =
    bucketFilter === 'all' ? items : items.filter((i) => i.bucket === bucketFilter);

  const buckets: Array<{ key: FilterBucket; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'due_24h', label: '24h' },
    { key: 'due_48h', label: '48h' },
    { key: 'due_72h', label: '72h' },
  ];

  return (
    <section className="space-y-3">
      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-crimson-soft border border-crimson-border rounded-[10px] p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-crimson">
            Overdue
          </div>
          <div className="font-mono text-[18px] font-semibold text-crimson mt-0.5 leading-none">
            {counts.overdue}
          </div>
        </div>
        <div className="bg-ochre-soft border border-ochre-border rounded-[10px] p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-ochre">
            Due 24h
          </div>
          <div className="font-mono text-[18px] font-semibold text-ochre mt-0.5 leading-none">
            {counts.due_24h}
          </div>
        </div>
        <div className="bg-surface border border-hairline rounded-[10px] p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
            48h / 72h
          </div>
          <div className="font-mono text-[18px] font-semibold text-pine mt-0.5 leading-none">
            {counts.due_48h + counts.due_72h}
          </div>
        </div>
      </div>

      {/* Bucket Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {buckets.map((b) => {
          const active = bucketFilter === b.key;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setBucketFilter(b.key)}
              className={
                active
                  ? 'shrink-0 px-2.5 py-1.5 rounded-[8px] text-[12px] font-semibold border border-ink-primary bg-ink-primary text-white transition-colors flex items-center gap-1.5'
                  : 'shrink-0 px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium border border-hairline bg-surface text-ink-secondary hover:text-ink-primary transition-colors flex items-center gap-1.5'
              }
            >
              <span>{b.label}</span>
              <span className="font-mono text-[10px]">{counts[b.key]}</span>
            </button>
          );
        })}
      </div>

      {/* Follow-up Cards */}
      {visible.length === 0 ? (
        <div className="bg-surface border border-hairline rounded-[12px] p-8 text-center">
          <div className="text-[13px] font-semibold text-ink-primary">
            No follow-ups in this window
          </div>
          <p className="text-[11px] text-ink-secondary mt-1">
            Switch bucket filter or record a new field visit.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map(({ visit, bucket, hoursRemaining }) => {
            const cat = CATEGORIES[visit.category] || CATEGORIES.general;
            const vitals = formatVitalPills(visit);
            const isOverdue = bucket === 'overdue';
            const is24 = bucket === 'due_24h';

            const badgeClass = isOverdue
              ? 'bg-crimson-soft border-crimson-border text-crimson'
              : is24
                ? 'bg-ochre-soft border-ochre-border text-ochre'
                : 'bg-pine-soft border-pine/20 text-pine';

            const timingLabel = isOverdue
              ? `Overdue ${Math.abs(hoursRemaining).toFixed(0)}h`
              : `In ${Math.max(0, hoursRemaining).toFixed(0)}h`;

            return (
              <article
                key={visit.client_uuid}
                onClick={() => onOpenDetail(visit)}
                className={`cursor-pointer bg-surface hover:bg-paper/40 border ${
                  isOverdue ? 'border-crimson-border' : 'border-hairline'
                } rounded-[12px] p-3.5 space-y-2 transition-colors`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${cat.dotClass}`} />
                      <h3 className="text-[14px] font-bold text-ink-primary truncate">
                        {visit.patient_name}
                      </h3>
                    </div>
                    <div className="font-mono text-[10px] text-ink-secondary mt-0.5">
                      {visit.ward} · {cat.shortLabel} · Due {formatTimeShort(visit.followup_due)}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[10px] font-semibold px-2 py-0.5 rounded-[6px] border ${badgeClass}`}
                  >
                    {timingLabel}
                  </span>
                </div>

                <p className="text-[12px] text-ink-secondary leading-snug">{visit.risk_reason}</p>

                {vitals.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {vitals.map((v) => (
                      <span
                        key={v}
                        className="font-mono text-[10px] font-medium px-2 py-0.5 rounded-[5px] bg-paper border border-hairline text-ink-primary"
                      >
                        {v}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
