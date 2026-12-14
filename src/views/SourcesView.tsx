import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  KnowledgeItem,
  KnowledgeProposal,
  Project,
  Source,
  SourceType,
} from '../types';
import {
  formatBytes,
  formatRelativeTime,
  formatShortDate,
  SOURCE_TYPE_LABELS,
} from '../utils/format';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SourcesViewProps {
  project?: Project | null;
  projects: Project[];
  sources: Source[];
  proposals: KnowledgeProposal[];
  knowledgeItems: KnowledgeItem[];
  initialSelectedSourceId?: string | null;
  onImportSource: (
    projectId: string,
    payload: {
      title: string;
      sourceType: SourceType;
      originalContent: string;
      originalContentRef?: string;
      autoExtract: boolean;
    }
  ) => Promise<{ source: Source; proposals: KnowledgeProposal[]; extractionError?: string }>;
  onExtractSource: (
    sourceId: string
  ) => Promise<{ source: Source; proposals: KnowledgeProposal[] }>;
  onDeleteSource: (sourceId: string) => Promise<void>;
  onNavigateReviewQueue: (projectId: string) => void;
}

const SOURCE_CATEGORIES: { value: SourceType; label: string }[] = [
  { value: 'chatgpt', label: 'ChatGPT Conversation' },
  { value: 'claude', label: 'Claude Conversation' },
  { value: 'gemini', label: 'Gemini Conversation' },
  { value: 'markdown', label: 'Markdown Document' },
  { value: 'pdf', label: 'PDF Document' },
  { value: 'text', label: 'Text File' },
  { value: 'other', label: 'Other Document' },
];

function extractReadableTextFromPdfBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const decoded = new TextDecoder('latin1').decode(bytes);
  const matches = decoded.match(/\(([^()]{3,})\)/g);
  if (matches && matches.length > 0) {
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/\\([()\\])/g, '$1'))
      .filter((s) => /[a-zA-Z]{2,}/.test(s))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length > 40) return cleaned;
  }
  return '';
}

export const SourcesView: React.FC<SourcesViewProps> = ({
  project,
  projects,
  sources,
  proposals,
  knowledgeItems,
  initialSelectedSourceId,
  onImportSource,
  onExtractSource,
  onDeleteSource,
  onNavigateReviewQueue,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<SourceType | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedSourceId ?? null);

  // Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importProjectId, setImportProjectId] = useState(project?.id ?? projects[0]?.id ?? '');
  const [importTitle, setImportTitle] = useState('');
  const [importType, setImportType] = useState<SourceType>('claude');
  const [importContent, setImportContent] = useState('');
  const [importRef, setImportRef] = useState('');
  const [autoExtract, setAutoExtract] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [extractBannerError, setExtractBannerError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Source | null>(null);

  useEffect(() => {
    if (initialSelectedSourceId) setSelectedId(initialSelectedSourceId);
  }, [initialSelectedSourceId]);

  useEffect(() => {
    setImportProjectId(project?.id ?? projects[0]?.id ?? '');
  }, [project, projects]);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sources.filter((s) => {
      if (project && s.projectId !== project.id) return false;
      if (typeFilter !== 'all' && s.sourceType !== typeFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.originalContent.toLowerCase().includes(q)
      );
    });
  }, [sources, project, typeFilter, search]);

  const selectedSource = useMemo(
    () => sources.find((s) => s.id === selectedId) ?? null,
    [sources, selectedId]
  );

  const relatedProposals = useMemo(() => {
    if (!selectedSource) return [];
    return proposals.filter((p) => p.sourceId === selectedSource.id);
  }, [proposals, selectedSource]);

  const relatedKnowledge = useMemo(() => {
    if (!selectedSource) return [];
    return knowledgeItems.filter((k) =>
      k.sourceReferences.some((ref) => ref.sourceId === selectedSource.id)
    );
  }, [knowledgeItems, selectedSource]);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    if (!importTitle) {
      setImportTitle(file.name.replace(/\.[^.]+$/, ''));
    }
    setImportRef(`upload/${file.name}`);

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.md')) setImportType('markdown');
    else if (lower.endsWith('.pdf')) setImportType('pdf');
    else if (lower.endsWith('.txt')) setImportType('text');

    if (lower.endsWith('.pdf')) {
      const buffer = await file.arrayBuffer();
      const extractedText = extractReadableTextFromPdfBuffer(buffer);
      if (extractedText) {
        setImportContent(extractedText);
      } else {
        setImportError(
          'Compressed PDF streams could not be parsed directly in the browser. Paste the extracted document text below to continue.'
        );
      }
      return;
    }

    const text = await file.text();
    if (lower.endsWith('.json')) {
      try {
        const parsed = JSON.parse(text);
        setImportContent(JSON.stringify(parsed, null, 2));
      } catch {
        setImportContent(text);
      }
    } else {
      setImportContent(text);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPid = project?.id ?? importProjectId;
    if (!targetPid || !importTitle.trim() || !importContent.trim()) {
      setImportError('Project, title, and source content are required.');
      return;
    }
    setImporting(true);
    setImportError(null);
    setExtractBannerError(null);
    try {
      const res = await onImportSource(targetPid, {
        title: importTitle.trim(),
        sourceType: importType,
        originalContent: importContent.trim(),
        originalContentRef: importRef.trim() || undefined,
        autoExtract,
      });
      setImportOpen(false);
      setImportTitle('');
      setImportContent('');
      setImportRef('');
      setSelectedId(res.source.id);
      if (res.extractionError) {
        setExtractBannerError(res.extractionError);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import source.');
    } finally {
      setImporting(false);
    }
  };

  const handleReprocess = async (src: Source) => {
    setExtractingId(src.id);
    setExtractBannerError(null);
    try {
      await onExtractSource(src.id);
    } catch (err) {
      setExtractBannerError(err instanceof Error ? err.message : 'Extraction failed.');
    } finally {
      setExtractingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            Sources
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Manual uploads and conversation snapshots from ChatGPT, Claude, Gemini, and project
            docs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setImportOpen(true)}
          disabled={!project && projects.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Import Knowledge Source</span>
        </button>
      </div>

      {extractBannerError && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <span className="font-medium">AI extraction error: </span>
              {extractBannerError}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setExtractBannerError(null)}
            className="text-red-500 hover:text-red-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search & Category Filter */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search source titles or original content..."
            className="w-full rounded-md border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-100"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as SourceType | 'all')}
          className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-700 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-200"
        >
          <option value="all">All source categories</option>
          {SOURCE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* List + Inspector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          className={`${
            selectedSource ? 'lg:col-span-6' : 'lg:col-span-12'
          } divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]`}
        >
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="mx-auto h-6 w-6 text-neutral-300 dark:text-neutral-600" />
              <p className="mt-2 text-sm font-medium text-neutral-900 dark:text-neutral-100">
                No sources imported yet
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                Upload a Markdown/text file or paste an AI conversation to extract structured
                knowledge proposals.
              </p>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#4F5BC2]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Import Source</span>
              </button>
            </div>
          ) : (
            filtered.map((src) => {
              const proj = projectMap.get(src.projectId);
              const isSelected = src.id === selectedSource?.id;
              const statusColor =
                src.processingStatus === 'processed'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : src.processingStatus === 'failed'
                  ? 'text-red-600 dark:text-red-400'
                  : src.processingStatus === 'processing'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-neutral-500 dark:text-neutral-400';

              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setSelectedId(src.id)}
                  className={`flex w-full items-start justify-between gap-4 px-4 py-3.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#5E6AD2]/8 dark:bg-[#5E6AD2]/12'
                      : 'hover:bg-neutral-50 dark:hover:bg-[#161922]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      {src.title}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {!project && proj && (
                        <>
                          <span>{proj.name}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>{SOURCE_TYPE_LABELS[src.sourceType]}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`capitalize ${statusColor}`}>
                        {src.processingStatus}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{src.extractedCount} extracted</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatBytes(src.fileSizeBytes)}</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs text-neutral-400 tabular-nums">
                    {formatShortDate(src.importedAt)}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Source Inspector */}
        {selectedSource && (
          <div className="lg:col-span-6">
            <div className="sticky top-6 rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
              <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-4 dark:border-[#232631]">
                <div className="min-w-0">
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    {SOURCE_TYPE_LABELS[selectedSource.sourceType]} · Imported{' '}
                    {formatRelativeTime(selectedSource.importedAt)}
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-neutral-900 dark:text-neutral-100">
                    {selectedSource.title}
                  </h3>
                  <div className="mt-1 font-mono text-[11px] text-neutral-400 truncate">
                    {selectedSource.originalContentRef}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleReprocess(selectedSource)}
                    disabled={extractingId === selectedSource.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 disabled:opacity-50 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-200 dark:hover:bg-[#1F232C] whitespace-nowrap shrink-0"
                  >
                    {extractingId === selectedSource.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {extractingId === selectedSource.id
                        ? 'Extracting...'
                        : selectedSource.processingStatus === 'processed'
                        ? 'Reprocess'
                        : 'Extract Knowledge'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(selectedSource)}
                    className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    title="Delete source"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-[#1B1F2A] dark:hover:text-neutral-200"
                    aria-label="Close source inspector"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {selectedSource.errorMessage && (
                <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {selectedSource.errorMessage}
                </div>
              )}

              {/* Derived Proposals & Knowledge Summary */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-neutral-600 dark:text-neutral-400 tabular-nums">
                  {relatedKnowledge.length} confirmed knowledge ·{' '}
                  {relatedProposals.filter((p) => p.reviewStatus === 'pending').length} pending
                  proposals
                </span>
                {relatedProposals.some((p) => p.reviewStatus === 'pending') && (
                  <button
                    type="button"
                    onClick={() => onNavigateReviewQueue(selectedSource.projectId)}
                    className="font-medium text-[#5E6AD2] hover:underline dark:text-[#818CF8]"
                  >
                    Open Review Queue
                  </button>
                )}
              </div>

              {/* Original Content */}
              <div className="mt-4">
                <div className="mb-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Original Source Content
                </div>
                <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap rounded-md border border-neutral-200 bg-neutral-50 p-3.5 font-mono text-xs leading-relaxed text-neutral-800 dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-300">
                  {selectedSource.originalContent}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Import Source Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-lg border border-neutral-200 bg-white p-6 shadow-xl dark:border-[#232631] dark:bg-[#12141A]">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4 dark:border-[#232631]">
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  Import Knowledge Source
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                  Upload a local file or paste an AI conversation transcript. Extracted insights
                  enter the Review Queue before becoming confirmed knowledge.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="mt-4 space-y-4">
              {importError && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {importError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {!project && (
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                      Target Project
                    </label>
                    <select
                      value={importProjectId}
                      onChange={(e) => setImportProjectId(e.target.value)}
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

                <div className={project ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Source Category
                  </label>
                  <select
                    value={importType}
                    onChange={(e) => setImportType(e.target.value as SourceType)}
                    className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  >
                    {SOURCE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Source Title
                </label>
                <input
                  type="text"
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                  placeholder="e.g., Claude Session: Rate Limiter Architecture"
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Content or Transcript
                  </label>
                  <label className="cursor-pointer text-xs font-medium text-[#5E6AD2] hover:underline dark:text-[#818CF8]">
                    <span>Upload .md / .txt / .json / .pdf</span>
                    <input
                      type="file"
                      accept=".md,.txt,.json,.csv,.pdf,.log"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </label>
                </div>
                <textarea
                  rows={8}
                  value={importContent}
                  onChange={(e) => setImportContent(e.target.value)}
                  placeholder="Paste conversation messages, architecture RFC markdown, or meeting notes..."
                  className="mt-1.5 w-full rounded-md border border-neutral-200 bg-white p-3 font-mono text-xs leading-relaxed text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  required
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={autoExtract}
                  onChange={(e) => setAutoExtract(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 accent-[#5E6AD2]"
                />
                <span>
                  Automatically run AI extraction into the Knowledge Review Queue after import
                </span>
              </label>

              <div className="flex justify-end gap-2 border-t border-neutral-200 pt-4 dark:border-[#232631]">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-md border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-[#232631] dark:text-neutral-300 dark:hover:bg-[#1B1F2A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white hover:bg-[#4F5BC2] disabled:opacity-50"
                >
                  {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {importing
                      ? autoExtract
                        ? 'Importing & Extracting...'
                        : 'Importing...'
                      : 'Import Source'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete source "${confirmDelete?.title}"?`}
        description="Deleting this source removes the raw imported document. Already-confirmed knowledge items remain, though their source link will point to the archived title."
        confirmLabel="Delete Source"
        destructive
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          await onDeleteSource(confirmDelete.id);
          if (selectedId === confirmDelete.id) setSelectedId(null);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
};
