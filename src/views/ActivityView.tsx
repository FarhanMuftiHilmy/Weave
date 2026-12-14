import React, { useMemo, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import type { ActivityLog, ActivityType } from '../types';
import { formatRelativeTime, formatShortDate } from '../utils/format';

interface ActivityViewProps {
  projectId?: string | null;
  activities: ActivityLog[];
}

const ACTIVITY_LABELS: Record<ActivityType, string> = {
  source_imported: 'Source Imported',
  source_processed: 'Source Processed',
  knowledge_created: 'Knowledge Created',
  knowledge_updated: 'Knowledge Updated',
  knowledge_archived: 'Knowledge Archived',
  proposal_approved: 'Proposal Approved',
  proposal_rejected: 'Proposal Rejected',
  proposal_submitted: 'Proposal Submitted',
  integration_connected: 'Client Connected',
  integration_accessed: 'AI Context Access',
  integration_revoked: 'Credential Revoked',
  project_created: 'Project Created',
  project_updated: 'Project Updated',
  project_archived: 'Project Archived',
};

export const ActivityView: React.FC<ActivityViewProps> = ({
  projectId,
  activities,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (projectId && a.projectId !== projectId) return false;
      if (typeFilter === 'knowledge' && !a.type.startsWith('knowledge_')) return false;
      if (typeFilter === 'proposals' && !a.type.startsWith('proposal_')) return false;
      if (typeFilter === 'sources' && !a.type.startsWith('source_')) return false;
      if (typeFilter === 'integrations' && !a.type.startsWith('integration_')) return false;
      if (!q) return true;
      return (
        a.description.toLowerCase().includes(q) ||
        a.actor.toLowerCase().includes(q) ||
        (a.projectName ?? '').toLowerCase().includes(q)
      );
    });
  }, [activities, projectId, typeFilter, search]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Activity Timeline
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
          Immutable audit log of source imports, knowledge revisions, proposal reviews, and
          external AI context retrievals.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter activity by actor or event..."
            className="w-full rounded-md border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-100"
          />
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100/70 p-1 dark:border-[#232631] dark:bg-[#12141A]">
          {(
            [
              ['all', 'All'],
              ['knowledge', 'Knowledge'],
              ['proposals', 'Proposals'],
              ['sources', 'Sources'],
              ['integrations', 'AI Access'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setTypeFilter(val)}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                typeFilter === val
                  ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#1E222D] dark:text-neutral-100'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-10 text-center dark:border-[#232631] dark:bg-[#12141A]">
          <Activity className="mx-auto h-6 w-6 text-neutral-300 dark:text-neutral-600" />
          <p className="mt-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">
            No matching activity events
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]">
          {filtered.map((act) => (
            <div
              key={act.id}
              className="flex flex-col justify-between gap-2 px-4 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="text-sm text-neutral-900 dark:text-neutral-100">
                  {act.description}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="font-medium text-neutral-700 dark:text-neutral-300">
                    {act.actor}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{ACTIVITY_LABELS[act.type]}</span>
                  {!projectId && act.projectName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{act.projectName}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right text-xs text-neutral-400 tabular-nums">
                <div>{formatRelativeTime(act.timestamp)}</div>
                <div className="text-[11px]">{formatShortDate(act.timestamp)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
