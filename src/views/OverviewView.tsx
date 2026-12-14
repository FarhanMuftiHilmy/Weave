import React from 'react';
import { ArrowRight, Plus, Upload } from 'lucide-react';
import type {
  Integration,
  KnowledgeItem,
  KnowledgeProposal,
  Project,
  Source,
  Workspace,
} from '../types';
import {
  formatRelativeTime,
  KNOWLEDGE_TYPE_LABELS,
  VERIFICATION_LABELS,
} from '../utils/format';
import { ProjectIconGlyph } from '../components/ProjectIconGlyph';

interface OverviewViewProps {
  workspace: Workspace | null;
  projects: Project[];
  knowledgeItems: KnowledgeItem[];
  sources: Source[];
  integrations: Integration[];
  proposals: KnowledgeProposal[];
  onCreateProject: () => void;
  onSelectProject: (projectId: string, subTab?: 'overview' | 'knowledge' | 'review' | 'sources') => void;
  onNavigateSection: (section: 'projects' | 'knowledge' | 'sources' | 'integrations') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  workspace,
  projects,
  knowledgeItems,
  sources,
  integrations,
  proposals,
  onCreateProject,
  onSelectProject,
  onNavigateSection,
}) => {
  const activeProjects = projects.filter((p) => p.status === 'active');
  const activeKnowledge = knowledgeItems.filter((k) => k.status === 'active');
  const pendingProposals = proposals.filter((p) => p.reviewStatus === 'pending');
  const connectedIntegrations = integrations.filter(
    (i) => i.connectionStatus === 'connected'
  );

  const recentProjects = [...activeProjects]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  const recentUpdates = [...activeKnowledge]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  const projectMap = new Map(projects.map((p) => [p.id, p]));

  // Empty workspace onboarding state
  if (projects.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-12">
        <div className="rounded-lg border border-neutral-200 bg-white p-8 dark:border-[#232631] dark:bg-[#12141A]">
          <p className="text-xs font-medium text-[#5E6AD2] dark:text-[#818CF8]">
            Workspace Onboarding
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            One project. Every AI. One shared intelligence.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
            {workspace?.name ?? 'This workspace'} does not have any projects yet. Create a
            project to centralize decisions, requirements, and context across ChatGPT,
            Claude, Gemini, and Cursor.
          </p>

          <div className="mt-8 grid gap-6 border-t border-neutral-200 pt-6 md:grid-cols-3 dark:border-[#232631]">
            <div>
              <div className="font-mono text-xs text-neutral-400">01</div>
              <h2 className="mt-1 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Create a project space
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                Isolate architecture decisions, requirements, and constraints per initiative.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs text-neutral-400">02</div>
              <h2 className="mt-1 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Import conversations & docs
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                Upload Markdown, text, or AI threads. Weave extracts proposals without
                overwriting confirmed facts.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs text-neutral-400">03</div>
              <h2 className="mt-1 text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Connect your AI assistants
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                Share the verified knowledge graph over MCP and REST with Claude, Cursor,
                and custom agents.
              </p>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-3">
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-2 rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create First Project</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Welcome back, {workspace?.ownerName.split(' ')[0] ?? 'there'}
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Shared intelligence across {activeProjects.length} active{' '}
            {activeProjects.length === 1 ? 'project' : 'projects'} in{' '}
            <span className="text-neutral-700 dark:text-neutral-300">
              {workspace?.name}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateSection('sources')}
            className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-50 dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-200 dark:hover:bg-[#181B22] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import Source</span>
          </button>
          <button
            type="button"
            onClick={onCreateProject}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Project</span>
          </button>
        </div>
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-2 divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-[#232631] dark:border-[#232631] dark:bg-[#12141A]">
        <button
          type="button"
          onClick={() => onNavigateSection('knowledge')}
          className="p-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#161922]"
        >
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            Knowledge items
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-neutral-900 tabular-nums dark:text-neutral-100">
            {activeKnowledge.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('sources')}
          className="p-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#161922]"
        >
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            Imported sources
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-neutral-900 tabular-nums dark:text-neutral-100">
            {sources.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('integrations')}
          className="p-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#161922]"
        >
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            Connected AI clients
          </div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-neutral-900 tabular-nums dark:text-neutral-100">
            {connectedIntegrations.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            if (pendingProposals[0]) {
              onSelectProject(pendingProposals[0].projectId, 'review');
            } else {
              onNavigateSection('projects');
            }
          }}
          className="p-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#161922]"
        >
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            Pending proposals
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-neutral-900 tabular-nums dark:text-neutral-100">
              {pendingProposals.length}
            </span>
            {pendingProposals.length > 0 && (
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                Needs review
              </span>
            )}
          </div>
        </button>
      </div>

      {/* Recent Projects */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            Recent Projects
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSection('projects')}
            className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          >
            <span>All projects</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {recentProjects.map((project) => {
            const count = activeKnowledge.filter(
              (k) => k.projectId === project.id
            ).length;
            const pending = pendingProposals.filter(
              (p) => p.projectId === project.id
            ).length;

            return (
              <button
                key={project.id}
                type="button"
                onClick={() => onSelectProject(project.id, 'overview')}
                className="group flex flex-col justify-between rounded-lg border border-neutral-200 bg-white p-5 text-left transition-colors hover:border-neutral-300 dark:border-[#232631] dark:bg-[#12141A] dark:hover:border-[#323747]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300">
                        <ProjectIconGlyph icon={project.icon} className="h-4 w-4" />
                      </div>
                      <h3 className="truncate text-sm font-semibold text-neutral-900 group-hover:text-[#5E6AD2] dark:text-neutral-100 dark:group-hover:text-[#818CF8]">
                        {project.name}
                      </h3>
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                    {project.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-neutral-100 pt-3 text-xs text-neutral-500 dark:border-[#1D202B] dark:text-neutral-400">
                  <span className="tabular-nums">
                    {count} {count === 1 ? 'item' : 'items'}
                    {pending > 0 && (
                      <>
                        {' · '}
                        <span className="text-amber-600 dark:text-amber-400">
                          {pending} pending
                        </span>
                      </>
                    )}
                  </span>
                  <span className="tabular-nums">
                    {formatRelativeTime(project.updatedAt)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pending Proposals + Recent Updates */}
      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Pending AI Proposals
            </h2>
            <span className="font-mono text-xs text-neutral-400 tabular-nums">
              {pendingProposals.length}
            </span>
          </div>

          <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]">
            {pendingProposals.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                All extracted knowledge proposals have been reviewed.
              </div>
            ) : (
              pendingProposals.slice(0, 5).map((prop) => {
                const proj = projectMap.get(prop.projectId);
                return (
                  <button
                    key={prop.id}
                    type="button"
                    onClick={() => onSelectProject(prop.projectId, 'review')}
                    className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#161922]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                        {prop.proposedTitle}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{proj?.name ?? 'Project'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{KNOWLEDGE_TYPE_LABELS[prop.knowledgeType]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {Math.round(prop.confidence * 100)}% confidence
                        </span>
                        {prop.potentialContradictions.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-red-600 dark:text-red-400">
                              Contradiction flagged
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#5E6AD2] dark:text-[#818CF8]">
                      Review
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Recent Knowledge Updates
            </h2>
            <button
              type="button"
              onClick={() => onNavigateSection('knowledge')}
              className="text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
            >
              Explore all
            </button>
          </div>

          <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]">
            {recentUpdates.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                No confirmed knowledge items yet.
              </div>
            ) : (
              recentUpdates.map((item) => {
                const proj = projectMap.get(item.projectId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectProject(item.projectId, 'knowledge')}
                    className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#161922]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                        {item.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{proj?.name ?? 'Project'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{KNOWLEDGE_TYPE_LABELS[item.knowledgeType]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{VERIFICATION_LABELS[item.verificationStatus]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">v{item.version}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-neutral-400 tabular-nums">
                      {formatRelativeTime(item.updatedAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
