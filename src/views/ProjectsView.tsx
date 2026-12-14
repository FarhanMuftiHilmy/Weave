import React, { useMemo, useState } from 'react';
import { Archive, Edit2, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { KnowledgeItem, KnowledgeProposal, Project, Source } from '../types';
import { formatRelativeTime, formatShortDate } from '../utils/format';
import { ProjectIconGlyph } from '../components/ProjectIconGlyph';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ProjectsViewProps {
  projects: Project[];
  knowledgeItems: KnowledgeItem[];
  sources: Source[];
  proposals: KnowledgeProposal[];
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onArchiveProject: (project: Project) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onSelectProject: (projectId: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  knowledgeItems,
  sources,
  proposals,
  onCreateProject,
  onEditProject,
  onArchiveProject,
  onDeleteProject,
  onSelectProject,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<Project | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [projects, search, statusFilter]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Projects
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Each project maintains an isolated knowledge space with independent sources and AI
            access controls.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateProject}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Create Project</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter projects by name or tag..."
            className="w-full rounded-md border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-100"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100/70 p-1 dark:border-[#232631] dark:bg-[#12141A]">
          {(['active', 'archived', 'all'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#1E222D] dark:text-neutral-100'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table / List */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-10 text-center dark:border-[#232631] dark:bg-[#12141A]">
          <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
            No matching projects
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {search
              ? 'Try clearing your search query or switching the status filter.'
              : 'Create a project to start collecting structured AI intelligence.'}
          </p>
          <button
            type="button"
            onClick={onCreateProject}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white hover:bg-[#4F5BC2]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Project</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]">
          {filtered.map((project) => {
            const kCount = knowledgeItems.filter(
              (k) => k.projectId === project.id && k.status === 'active'
            ).length;
            const sCount = sources.filter((s) => s.projectId === project.id).length;
            const pCount = proposals.filter(
              (p) => p.projectId === project.id && p.reviewStatus === 'pending'
            ).length;

            return (
              <div
                key={project.id}
                className="flex flex-col justify-between gap-4 p-5 transition-colors hover:bg-neutral-50/70 sm:flex-row sm:items-center dark:hover:bg-[#161922]"
              >
                <button
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  className="flex flex-1 items-start gap-3.5 text-left min-w-0"
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300">
                    <ProjectIconGlyph icon={project.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-neutral-900 hover:text-[#5E6AD2] dark:text-neutral-100 dark:hover:text-[#818CF8]">
                        {project.name}
                      </span>
                      {project.status === 'archived' && (
                        <span className="text-xs text-neutral-400">· Archived</span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-neutral-600 dark:text-neutral-400">
                      {project.description || 'No description'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="tabular-nums">{kCount} knowledge</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{sCount} sources</span>
                      {pCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                            {pCount} pending review
                          </span>
                        </>
                      )}
                      {project.tags.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px] text-neutral-400">
                            {project.tags.join(', ')}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
                  <div className="text-right text-xs text-neutral-400 tabular-nums">
                    <div>Updated {formatRelativeTime(project.updatedAt)}</div>
                    <div className="text-[11px]">Created {formatShortDate(project.createdAt)}</div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      className="rounded-md p-2 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-[#1F232E] dark:hover:text-neutral-200"
                      title="Edit project"
                      aria-label={`Edit ${project.name}`}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmArchive(project)}
                      className="rounded-md p-2 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-[#1F232E] dark:hover:text-neutral-200"
                      title={project.status === 'archived' ? 'Restore project' : 'Archive project'}
                      aria-label={`${
                        project.status === 'archived' ? 'Restore' : 'Archive'
                      } ${project.name}`}
                    >
                      {project.status === 'archived' ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(project)}
                      className="rounded-md p-2 text-neutral-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      title="Delete project"
                      aria-label={`Delete ${project.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmArchive)}
        title={
          confirmArchive?.status === 'archived'
            ? `Restore "${confirmArchive?.name}"?`
            : `Archive "${confirmArchive?.name}"?`
        }
        description={
          confirmArchive?.status === 'archived'
            ? 'Restoring this project returns it to the active project switcher.'
            : 'Archived projects are hidden from the active switcher, but all knowledge items and version history remain intact.'
        }
        confirmLabel={confirmArchive?.status === 'archived' ? 'Restore' : 'Archive'}
        destructive={false}
        loading={busy}
        onCancel={() => setConfirmArchive(null)}
        onConfirm={async () => {
          if (!confirmArchive) return;
          setBusy(true);
          try {
            await onArchiveProject(confirmArchive);
            setConfirmArchive(null);
          } finally {
            setBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete "${confirmDelete?.name}" permanently?`}
        description="This permanently deletes the project along with all of its sources, confirmed knowledge items, proposals, and version history. This action cannot be undone."
        confirmLabel="Delete Project"
        destructive
        loading={busy}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (!confirmDelete) return;
          setBusy(true);
          try {
            await onDeleteProject(confirmDelete.id);
            setConfirmDelete(null);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
};
