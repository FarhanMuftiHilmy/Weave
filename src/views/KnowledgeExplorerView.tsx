import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  History,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  KnowledgeItem,
  KnowledgeType,
  KnowledgeVersion,
  Project,
  Source,
  VerificationLevel,
} from '../types';
import {
  formatRelativeTime,
  formatShortDate,
  KNOWLEDGE_TYPE_LABELS,
  KNOWLEDGE_TYPE_PLURALS,
  SOURCE_TYPE_LABELS,
  VERIFICATION_LABELS,
} from '../utils/format';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface KnowledgeExplorerViewProps {
  project?: Project | null;
  projects: Project[];
  knowledgeItems: KnowledgeItem[];
  versions: KnowledgeVersion[];
  sources: Source[];
  initialSelectedItemId?: string | null;
  onCreateKnowledge: (
    projectId: string,
    payload: {
      title: string;
      content: string;
      knowledgeType: KnowledgeType;
      verificationStatus: VerificationLevel;
      tags: string[];
    }
  ) => Promise<KnowledgeItem>;
  onUpdateKnowledge: (
    id: string,
    payload: {
      title?: string;
      content?: string;
      knowledgeType?: KnowledgeType;
      verificationStatus?: VerificationLevel;
      status?: 'active' | 'archived';
      tags?: string[];
      changeDescription?: string;
    }
  ) => Promise<KnowledgeItem>;
  onDeleteKnowledge: (id: string) => Promise<void>;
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

const ALL_VERIFICATIONS: VerificationLevel[] = [
  'confirmed',
  'extracted',
  'inferred',
  'proposed',
];

export const KnowledgeExplorerView: React.FC<KnowledgeExplorerViewProps> = ({
  project,
  projects,
  knowledgeItems,
  versions,
  sources,
  initialSelectedItemId,
  onCreateKnowledge,
  onUpdateKnowledge,
  onDeleteKnowledge,
  onInspectSource,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<KnowledgeType | 'all'>('all');
  const [verificationFilter, setVerificationFilter] = useState<VerificationLevel | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived'>('active');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedItemId ?? null);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newProjectId, setNewProjectId] = useState(project?.id ?? projects[0]?.id ?? '');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newType, setNewType] = useState<KnowledgeType>('decision');
  const [newVerification, setNewVerification] = useState<VerificationLevel>('confirmed');
  const [newTags, setNewTags] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  // Detail edit state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editType, setEditType] = useState<KnowledgeType>('fact');
  const [editVerification, setEditVerification] = useState<VerificationLevel>('confirmed');
  const [editTags, setEditTags] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<KnowledgeItem | null>(null);

  useEffect(() => {
    if (initialSelectedItemId) setSelectedId(initialSelectedItemId);
  }, [initialSelectedItemId]);

  useEffect(() => {
    setNewProjectId(project?.id ?? projects[0]?.id ?? '');
  }, [project, projects]);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const scopedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return knowledgeItems.filter((item) => {
      if (project && item.projectId !== project.id) return false;
      if (!project && projectFilter !== 'all' && item.projectId !== projectFilter) return false;
      if (item.status !== statusFilter) return false;
      if (typeFilter !== 'all' && item.knowledgeType !== typeFilter) return false;
      if (verificationFilter !== 'all' && item.verificationStatus !== verificationFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [
    knowledgeItems,
    project,
    projectFilter,
    statusFilter,
    typeFilter,
    verificationFilter,
    search,
  ]);

  const selectedItem = useMemo(
    () => knowledgeItems.find((k) => k.id === selectedId) ?? null,
    [knowledgeItems, selectedId]
  );

  const selectedVersions = useMemo(() => {
    if (!selectedItem) return [];
    return versions
      .filter((v) => v.knowledgeItemId === selectedItem.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);
  }, [versions, selectedItem]);

  useEffect(() => {
    if (selectedItem) {
      setEditing(false);
      setEditTitle(selectedItem.title);
      setEditContent(selectedItem.content);
      setEditType(selectedItem.knowledgeType);
      setEditVerification(selectedItem.verificationStatus);
      setEditTags(selectedItem.tags.join(', '));
      setChangeNote('');
    }
  }, [selectedItem]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPid = project?.id ?? newProjectId;
    if (!targetPid || !newTitle.trim() || !newContent.trim()) return;
    setSavingNew(true);
    try {
      const created = await onCreateKnowledge(targetPid, {
        title: newTitle.trim(),
        content: newContent.trim(),
        knowledgeType: newType,
        verificationStatus: newVerification,
        tags: newTags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
      });
      setCreateOpen(false);
      setNewTitle('');
      setNewContent('');
      setNewTags('');
      setSelectedId(created.id);
    } finally {
      setSavingNew(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedItem || !editTitle.trim() || !editContent.trim()) return;
    setSavingEdit(true);
    try {
      await onUpdateKnowledge(selectedItem.id, {
        title: editTitle.trim(),
        content: editContent.trim(),
        knowledgeType: editType,
        verificationStatus: editVerification,
        tags: editTags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
        changeDescription: changeNote.trim() || undefined,
      });
      setEditing(false);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            {project ? 'Knowledge Explorer' : 'Workspace Knowledge'}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Structured, versioned project facts, decisions, requirements, and constraints with
            source provenance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          disabled={!project && projects.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Knowledge</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search knowledge titles, content, or tags..."
            className="w-full rounded-md border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-100"
          />
        </div>

        {!project && projects.length > 0 && (
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-700 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-200"
          >
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as KnowledgeType | 'all')}
          className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-700 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-200"
        >
          <option value="all">All types</option>
          {ALL_TYPES.map((t) => (
            <option key={t} value={t}>
              {KNOWLEDGE_TYPE_PLURALS[t]}
            </option>
          ))}
        </select>

        <select
          value={verificationFilter}
          onChange={(e) => setVerificationFilter(e.target.value as VerificationLevel | 'all')}
          className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-700 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-200"
        >
          <option value="all">All verification levels</option>
          {ALL_VERIFICATIONS.map((v) => (
            <option key={v} value={v}>
              {VERIFICATION_LABELS[v]}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100/70 p-0.5 dark:border-[#232631] dark:bg-[#12141A]">
          {(['active', 'archived'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                statusFilter === s
                  ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#1E222D] dark:text-neutral-100'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split List + Detail Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          className={`${
            selectedItem ? 'lg:col-span-7' : 'lg:col-span-12'
          } divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]`}
        >
          {scopedItems.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                No knowledge items match your filters
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Import a conversation or document to extract proposals, or create an item
                manually.
              </p>
            </div>
          ) : (
            scopedItems.map((item) => {
              const isSelected = item.id === selectedItem?.id;
              const proj = projectMap.get(item.projectId);
              const verificationColor =
                item.verificationStatus === 'confirmed'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : item.verificationStatus === 'extracted'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-neutral-500 dark:text-neutral-400';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`flex w-full items-start justify-between gap-4 px-4 py-3.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#5E6AD2]/8 dark:bg-[#5E6AD2]/12'
                      : 'hover:bg-neutral-50 dark:hover:bg-[#161922]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {item.content}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {!project && proj && (
                        <>
                          <span>{proj.name}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{KNOWLEDGE_TYPE_LABELS[item.knowledgeType]}</span>
                      <span aria-hidden="true">·</span>
                      <span className={verificationColor}>
                        {VERIFICATION_LABELS[item.verificationStatus]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">v{item.version}</span>
                      {item.sourceReferences[0] && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[200px]">
                            {item.sourceReferences[0].sourceTitle}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-neutral-400 tabular-nums">
                    {formatRelativeTime(item.updatedAt)}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Detail Inspector */}
        {selectedItem && (
          <div className="lg:col-span-5">
            <div className="sticky top-6 rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
              <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-[#232631]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                    <span>{KNOWLEDGE_TYPE_LABELS[selectedItem.knowledgeType]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{VERIFICATION_LABELS[selectedItem.verificationStatus]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">v{selectedItem.version}</span>
                  </div>
                  {!editing && (
                    <h3 className="mt-1.5 text-base font-semibold text-neutral-900 dark:text-neutral-100">
                      {selectedItem.title}
                    </h3>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!editing && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-[#1B1F2A] dark:hover:text-neutral-200"
                        title="Edit knowledge"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateKnowledge(selectedItem.id, {
                            status:
                              selectedItem.status === 'active' ? 'archived' : 'active',
                          })
                        }
                        className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-[#1B1F2A] dark:hover:text-neutral-200"
                        title={selectedItem.status === 'active' ? 'Archive' : 'Restore'}
                      >
                        {selectedItem.status === 'active' ? (
                          <Archive className="h-3.5 w-3.5" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(selectedItem)}
                        className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                        title="Delete knowledge"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-[#1B1F2A] dark:hover:text-neutral-200"
                    aria-label="Close detail panel"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {editing ? (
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
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                        Type
                      </label>
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as KnowledgeType)}
                        className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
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
                        Verification
                      </label>
                      <select
                        value={editVerification}
                        onChange={(e) =>
                          setEditVerification(e.target.value as VerificationLevel)
                        }
                        className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                      >
                        {ALL_VERIFICATIONS.map((v) => (
                          <option key={v} value={v}>
                            {VERIFICATION_LABELS[v]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      Content
                    </label>
                    <textarea
                      rows={4}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs leading-relaxed text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                    />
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
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      Version Change Description
                    </label>
                    <input
                      type="text"
                      value={changeNote}
                      onChange={(e) => setChangeNote(e.target.value)}
                      placeholder="Why was this updated?"
                      className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-md border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-50 dark:border-[#232631] dark:text-neutral-300 dark:hover:bg-[#1B1F2A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      disabled={savingEdit}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#4F5BC2] disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{savingEdit ? 'Saving...' : 'Save Version'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-5">
                  <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                    {selectedItem.content}
                  </p>

                  {selectedItem.tags.length > 0 && (
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="font-medium text-neutral-700 dark:text-neutral-300">
                        Tags:{' '}
                      </span>
                      <span className="font-mono">{selectedItem.tags.join(' · ')}</span>
                    </div>
                  )}

                  {/* Provenance / Source References */}
                  <div className="border-t border-neutral-200 pt-4 dark:border-[#232631]">
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      Source Provenance
                    </div>
                    <div className="mt-2.5 space-y-2.5">
                      {selectedItem.sourceReferences.map((ref, idx) => {
                        const linkedSource = sources.find((s) => s.id === ref.sourceId);
                        return (
                          <div
                            key={`${ref.sourceId}-${idx}`}
                            className="rounded-md border border-neutral-200 bg-neutral-50/70 p-3 dark:border-[#232631] dark:bg-[#0E1015]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                                {ref.sourceTitle}
                              </span>
                              {linkedSource && (
                                <button
                                  type="button"
                                  onClick={() => onInspectSource(linkedSource)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5E6AD2] hover:underline dark:text-[#818CF8] shrink-0"
                                >
                                  <span>Inspect</span>
                                  <ExternalLink className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                              {SOURCE_TYPE_LABELS[ref.sourceType]}
                            </div>
                            {ref.excerpt && (
                              <blockquote className="mt-2 text-xs italic leading-relaxed text-neutral-600 dark:text-neutral-400">
                                “{ref.excerpt}”
                              </blockquote>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Version History */}
                  <div className="border-t border-neutral-200 pt-4 dark:border-[#232631]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        <History className="h-3.5 w-3.5 text-neutral-400" />
                        <span>Version History</span>
                      </span>
                      <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                        {selectedVersions.length} revision
                        {selectedVersions.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="mt-3 space-y-3">
                      {selectedVersions.length === 0 ? (
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          Created {formatShortDate(selectedItem.createdAt)} by{' '}
                          {selectedItem.createdBy}
                        </div>
                      ) : (
                        selectedVersions.map((ver) => (
                          <div
                            key={ver.id}
                            className="border-b border-neutral-100 pb-3 last:border-0 last:pb-0 dark:border-[#1D202B]"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-medium text-neutral-800 dark:text-neutral-200 tabular-nums">
                                v{ver.versionNumber} · {ver.actor}
                              </span>
                              <span className="text-[11px] text-neutral-400 tabular-nums">
                                {formatRelativeTime(ver.timestamp)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                              {ver.changeDescription}
                            </p>
                            {ver.previousContent &&
                              ver.previousContent !== ver.newContent && (
                                <div className="mt-2 rounded bg-neutral-100 p-2 text-[11px] text-neutral-500 dark:bg-[#0B0C0F] dark:text-neutral-400">
                                  <span className="font-medium">Previous: </span>
                                  {ver.previousContent}
                                </div>
                              )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-neutral-200 pt-3 text-[11px] text-neutral-400 tabular-nums dark:border-[#232631]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      Created {formatShortDate(selectedItem.createdAt)}
                    </span>
                    <span>Updated {formatRelativeTime(selectedItem.updatedAt)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Create Knowledge Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-lg border border-neutral-200 bg-white p-6 shadow-xl dark:border-[#232631] dark:bg-[#12141A]">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4 dark:border-[#232631]">
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Add Knowledge Item
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-3.5">
              {!project && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Project
                  </label>
                  <select
                    value={newProjectId}
                    onChange={(e) => setNewProjectId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Title
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., API gateway enforces rate limits per workspace"
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Knowledge Type
                  </label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as KnowledgeType)}
                    className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  >
                    {ALL_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {KNOWLEDGE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Verification Level
                  </label>
                  <select
                    value={newVerification}
                    onChange={(e) =>
                      setNewVerification(e.target.value as VerificationLevel)
                    }
                    className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  >
                    {ALL_VERIFICATIONS.map((v) => (
                      <option key={v} value={v}>
                        {VERIFICATION_LABELS[v]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Content
                </label>
                <textarea
                  rows={4}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Self-contained statement that any AI client can rely on."
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs leading-relaxed text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="architecture, security, api"
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-neutral-200 pt-4 dark:border-[#232631]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-md border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-[#232631] dark:text-neutral-300 dark:hover:bg-[#1B1F2A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNew}
                  className="rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white hover:bg-[#4F5BC2] disabled:opacity-50"
                >
                  {savingNew ? 'Saving...' : 'Create Knowledge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete "${confirmDelete?.title}"?`}
        description="This permanently removes the knowledge item and its version history. Consider archiving instead if you want to preserve provenance."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          await onDeleteKnowledge(confirmDelete.id);
          if (selectedId === confirmDelete.id) setSelectedId(null);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
};
