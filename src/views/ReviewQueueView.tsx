import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  X,
  XCircle,
} from 'lucide-react';
import type { KnowledgeProposal, KnowledgeType, Source } from '../types';
import {
  formatRelativeTime,
  KNOWLEDGE_TYPE_LABELS,
  SOURCE_TYPE_LABELS,
} from '../utils/format';

interface ReviewQueueViewProps {
  projectId: string;
  proposals: KnowledgeProposal[];
  sources: Source[];
  onApprove: (
    proposalId: string,
    overrides?: {
      title: string;
      content: string;
      knowledgeType: KnowledgeType;
      tags: string[];
    }
  ) => Promise<void>;
  onReject: (proposalId: string) => Promise<void>;
  onInspectSource: (source: Source) => void;
}

const ALL_TYPES: KnowledgeType[] = [
  'fact',
  'decision',
  'requirement',
  'assumption',
  'constraint',
  'idea',
  'question',
];

export const ReviewQueueView: React.FC<ReviewQueueViewProps> = ({
  projectId,
  proposals,
  sources,
  onApprove,
  onReject,
  onInspectSource,
}) => {
  const [tab, setTab] = useState<'pending' | 'reviewed'>('pending');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editType, setEditType] = useState<KnowledgeType>('fact');
  const [editTags, setEditTags] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const projectProposals = useMemo(
    () => proposals.filter((p) => p.projectId === projectId),
    [proposals, projectId]
  );

  const pending = useMemo(
    () => projectProposals.filter((p) => p.reviewStatus === 'pending'),
    [projectProposals]
  );

  const reviewed = useMemo(
    () => projectProposals.filter((p) => p.reviewStatus !== 'pending'),
    [projectProposals]
  );

  const startEdit = (prop: KnowledgeProposal) => {
    setEditingId(prop.id);
    setEditTitle(prop.proposedTitle);
    setEditContent(prop.proposedContent);
    setEditType(prop.knowledgeType);
    setEditTags(prop.proposedTags.join(', '));
  };

  const handleApproveDirect = async (prop: KnowledgeProposal) => {
    setBusyId(prop.id);
    try {
      await onApprove(prop.id);
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveEdited = async (prop: KnowledgeProposal) => {
    if (!editTitle.trim() || !editContent.trim()) return;
    setBusyId(prop.id);
    try {
      await onApprove(prop.id, {
        title: editTitle.trim(),
        content: editContent.trim(),
        knowledgeType: editType,
        tags: editTags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (prop: KnowledgeProposal) => {
    setBusyId(prop.id);
    try {
      await onReject(prop.id);
    } finally {
      setBusyId(null);
    }
  };

  const visibleList = tab === 'pending' ? pending : reviewed;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            Knowledge Review Queue
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            AI-extracted and MCP-submitted proposals wait here for human verification before
            entering confirmed project knowledge.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100/70 p-1 dark:border-[#232631] dark:bg-[#12141A] shrink-0">
          <button
            type="button"
            onClick={() => setTab('pending')}
            className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              tab === 'pending'
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#1E222D] dark:text-neutral-100'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            Pending ({pending.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('reviewed')}
            className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              tab === 'reviewed'
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#1E222D] dark:text-neutral-100'
                : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
            }`}
          >
            Reviewed ({reviewed.length})
          </button>
        </div>
      </div>

      {visibleList.length === 0 ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-10 text-center dark:border-[#232631] dark:bg-[#12141A]">
          <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-500" />
          <p className="mt-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">
            {tab === 'pending' ? 'No pending proposals' : 'No reviewed proposals yet'}
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {tab === 'pending'
              ? 'Import a source or allow an MCP client to propose updates to populate this queue.'
              : 'Approved and rejected proposals are recorded here for traceability.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleList.map((prop) => {
            const isEditing = editingId === prop.id;
            const isBusy = busyId === prop.id;
            const confidencePct = Math.round(prop.confidence * 100);
            const linkedSource = prop.sourceId
              ? sources.find((s) => s.id === prop.sourceId)
              : undefined;

            return (
              <div
                key={prop.id}
                className="rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]"
              >
                {/* Metadata Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3 text-xs text-neutral-500 dark:border-[#1D202B] dark:text-neutral-400">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-neutral-800 dark:text-neutral-200">
                      {KNOWLEDGE_TYPE_LABELS[prop.knowledgeType]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Proposed by {prop.proposedBy}</span>
                    <span aria-hidden="true">·</span>
                    <span>{SOURCE_TYPE_LABELS[prop.sourceType]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatRelativeTime(prop.createdAt)}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] text-neutral-400">Confidence</span>
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-200 dark:bg-[#232631]">
                      <div
                        className="h-full bg-[#5E6AD2]"
                        style={{ width: `${confidencePct}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs text-neutral-700 tabular-nums dark:text-neutral-300">
                      {confidencePct}%
                    </span>
                  </div>
                </div>

                {/* Body */}
                {isEditing ? (
                  <div className="mt-4 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                        Title
                      </label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-sm text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          Knowledge Type
                        </label>
                        <select
                          value={editType}
                          onChange={(e) => setEditType(e.target.value as KnowledgeType)}
                          className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                        >
                          {ALL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {KNOWLEDGE_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          Tags (comma separated)
                        </label>
                        <input
                          type="text"
                          value={editTags}
                          onChange={(e) => setEditTags(e.target.value)}
                          className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                        Content
                      </label>
                      <textarea
                        rows={3}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs leading-relaxed text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                      {prop.proposedTitle}
                    </h3>
                    <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                      {prop.proposedContent}
                    </p>

                    <div className="rounded-md border border-neutral-200 bg-neutral-50/70 p-3 dark:border-[#232631] dark:bg-[#0E1015]">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          Source: {prop.sourceTitle}
                        </span>
                        {linkedSource && (
                          <button
                            type="button"
                            onClick={() => onInspectSource(linkedSource)}
                            className="text-[11px] font-medium text-[#5E6AD2] hover:underline dark:text-[#818CF8]"
                          >
                            View source
                          </button>
                        )}
                      </div>
                      {prop.excerpt && (
                        <blockquote className="mt-1.5 text-xs italic text-neutral-600 dark:text-neutral-400">
                          “{prop.excerpt}”
                        </blockquote>
                      )}
                    </div>
                  </div>
                )}

                {/* Contradictions & Duplicates Alerts */}
                {prop.potentialContradictions.length > 0 && (
                  <div className="mt-3 rounded-md border border-red-200 bg-red-50/80 p-3 dark:border-red-900/50 dark:bg-red-950/30">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>Potential Contradiction Detected</span>
                    </div>
                    {prop.potentialContradictions.map((c) => (
                      <div
                        key={c.itemId}
                        className="mt-1 text-xs text-red-700/90 dark:text-red-300/90"
                      >
                        <span className="font-medium">Conflicts with “{c.title}”: </span>
                        {c.reason}
                      </div>
                    ))}
                  </div>
                )}

                {prop.potentialDuplicates.length > 0 && (
                  <div className="mt-3 rounded-md border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-900/50 dark:bg-amber-950/25">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-400">
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                      <span>Potential Overlap with Existing Knowledge</span>
                    </div>
                    {prop.potentialDuplicates.map((d) => (
                      <div
                        key={d.itemId}
                        className="mt-1 text-xs text-amber-800/90 dark:text-amber-300/90"
                      >
                        <span className="font-medium">Similar to “{d.title}”: </span>
                        {d.reason}
                      </div>
                    ))}
                  </div>
                )}

                {/* Actions */}
                {prop.reviewStatus === 'pending' ? (
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 pt-4 dark:border-[#1D202B]">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50 dark:border-[#232631] dark:text-neutral-300 dark:hover:bg-[#1B1F2A]"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveEdited(prop)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#4F5BC2] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isBusy ? 'Approving...' : 'Save & Approve'}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleReject(prop)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300 dark:hover:border-red-900/60 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(prop)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300 dark:hover:bg-[#1F232C]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit before approval</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveDirect(prop)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isBusy ? 'Approving...' : 'Approve'}</span>
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs text-neutral-500 dark:border-[#1D202B] dark:text-neutral-400">
                    <span
                      className={
                        prop.reviewStatus === 'approved'
                          ? 'font-medium text-emerald-600 dark:text-emerald-400'
                          : 'font-medium text-neutral-500 dark:text-neutral-400'
                      }
                    >
                      {prop.reviewStatus === 'approved'
                        ? 'Approved into confirmed knowledge'
                        : 'Rejected'}
                    </span>
                    <span className="tabular-nums">
                      Reviewed by {prop.reviewedBy} · {formatRelativeTime(prop.reviewedAt)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
