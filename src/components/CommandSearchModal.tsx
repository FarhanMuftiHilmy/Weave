import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, FileText, Folder, Search, X } from 'lucide-react';
import type { KnowledgeItem, Project, Source } from '../types';
import { KNOWLEDGE_TYPE_LABELS, SOURCE_TYPE_LABELS } from '../utils/format';

interface CommandSearchModalProps {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  knowledgeItems: KnowledgeItem[];
  sources: Source[];
  onSelectProject: (projectId: string) => void;
  onSelectKnowledge: (item: KnowledgeItem) => void;
  onSelectSource: (source: Source) => void;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  open,
  onClose,
  projects,
  knowledgeItems,
  sources,
  onSelectProject,
  onSelectKnowledge,
  onSelectSource,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedProjects = projects
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 4);

    const matchedKnowledge = knowledgeItems
      .filter(
        (k) =>
          !q ||
          k.title.toLowerCase().includes(q) ||
          k.content.toLowerCase().includes(q) ||
          k.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 6);

    const matchedSources = sources
      .filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.originalContent.toLowerCase().includes(q)
      )
      .slice(0, 4);

    return { matchedProjects, matchedKnowledge, matchedSources };
  }, [query, projects, knowledgeItems, sources]);

  if (!open) return null;

  const hasAny =
    results.matchedProjects.length > 0 ||
    results.matchedKnowledge.length > 0 ||
    results.matchedSources.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-2xl dark:border-[#232631] dark:bg-[#12141A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3 dark:border-[#232631]">
          <Search className="h-4 w-4 text-neutral-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, confirmed knowledge, or imported sources..."
            className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none dark:text-neutral-100"
            autoFocus
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto divide-y divide-neutral-100 dark:divide-[#1D202B]">
          {!hasAny && (
            <div className="px-4 py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
              No matching projects, knowledge items, or sources found.
            </div>
          )}

          {results.matchedProjects.length > 0 && (
            <div className="p-2">
              <div className="px-2 py-1 text-xs font-medium text-neutral-400">Projects</div>
              {results.matchedProjects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(project.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left transition-colors hover:bg-neutral-100 dark:hover:bg-[#181B22]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Folder className="h-4 w-4 shrink-0 text-neutral-400" />
                    <span className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                      {project.name}
                    </span>
                  </div>
                  <span className="ml-3 text-xs text-neutral-400 shrink-0">
                    {project.status}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedKnowledge.length > 0 && (
            <div className="p-2">
              <div className="px-2 py-1 text-xs font-medium text-neutral-400">Knowledge</div>
              {results.matchedKnowledge.map((item) => {
                const proj = projectMap.get(item.projectId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectKnowledge(item);
                      onClose();
                    }}
                    className="flex w-full items-start justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-neutral-100 dark:hover:bg-[#181B22]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#5E6AD2]" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                          {item.title}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {proj?.name ?? 'Project'} · {KNOWLEDGE_TYPE_LABELS[item.knowledgeType]} · v
                          {item.version}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {results.matchedSources.length > 0 && (
            <div className="p-2">
              <div className="px-2 py-1 text-xs font-medium text-neutral-400">Sources</div>
              {results.matchedSources.map((src) => {
                const proj = projectMap.get(src.projectId);
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => {
                      onSelectSource(src);
                      onClose();
                    }}
                    className="flex w-full items-start justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-neutral-100 dark:hover:bg-[#181B22]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                          {src.title}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                          {proj?.name ?? 'Project'} · {SOURCE_TYPE_LABELS[src.sourceType]}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
