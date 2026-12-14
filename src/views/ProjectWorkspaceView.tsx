import React from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckSquare,
  ChevronRight,
  FileText,
  Home,
  Plug,
  Settings,
  Upload,
} from 'lucide-react';
import type {
  ActivityLog,
  Integration,
  IntegrationPermission,
  IntegrationType,
  KnowledgeItem,
  KnowledgeProposal,
  KnowledgeType,
  KnowledgeVersion,
  Project,
  ProjectIcon,
  Source,
  SourceType,
  ThemeMode,
  VerificationLevel,
  Workspace,
} from '../types';
import {
  formatRelativeTime,
  KNOWLEDGE_TYPE_LABELS,
  KNOWLEDGE_TYPE_PLURALS,
  VERIFICATION_LABELS,
} from '../utils/format';
import { ProjectIconGlyph } from '../components/ProjectIconGlyph';
import { KnowledgeExplorerView } from './KnowledgeExplorerView';
import { ReviewQueueView } from './ReviewQueueView';
import { SourcesView } from './SourcesView';
import { ActivityView } from './ActivityView';
import { IntegrationsView } from './IntegrationsView';
import { SettingsView } from './SettingsView';

export type ProjectSubTab =
  | 'overview'
  | 'knowledge'
  | 'review'
  | 'sources'
  | 'activity'
  | 'integrations'
  | 'settings';

interface ProjectWorkspaceViewProps {
  workspace: Workspace | null;
  project: Project;
  projects: Project[];
  activeTab: ProjectSubTab;
  onTabChange: (tab: ProjectSubTab) => void;
  onBackToProjects: () => void;
  knowledgeItems: KnowledgeItem[];
  versions: KnowledgeVersion[];
  sources: Source[];
  proposals: KnowledgeProposal[];
  integrations: Integration[];
  activities: ActivityLog[];
  theme: ThemeMode;
  selectedKnowledgeId: string | null;
  selectedSourceId: string | null;
  onToggleTheme: () => void;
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
  onApproveProposal: (
    proposalId: string,
    overrides?: {
      title: string;
      content: string;
      knowledgeType: KnowledgeType;
      tags: string[];
    }
  ) => Promise<void>;
  onRejectProposal: (proposalId: string) => Promise<void>;
  onCreateIntegration: (payload: {
    workspaceId: string;
    name: string;
    clientLabel: string;
    integrationType: IntegrationType;
    projectPermissions: { projectId: string; access: 'read' | 'read_propose' }[];
    permissions: IntegrationPermission[];
  }) => Promise<Integration>;
  onRotateToken: (id: string) => Promise<void>;
  onRevokeToken: (id: string) => Promise<void>;
  onTestConnection: (
    integration: Integration,
    projectId: string,
    mode: 'mcp_context' | 'mcp_propose' | 'rest_context',
    proposalDraft?: { title: string; content: string }
  ) => Promise<string>;
  onUpdateProject: (
    projectId: string,
    payload: {
      name: string;
      description: string;
      summary: string;
      icon: ProjectIcon;
      tags: string[];
    }
  ) => Promise<void>;
  onArchiveProject: (project: Project) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onInspectSource: (source: Source) => void;
  onInspectKnowledge: (item: KnowledgeItem) => void;
}

const KNOWLEDGE_TYPE_ORDER: KnowledgeType[] = [
  'decision',
  'requirement',
  'constraint',
  'fact',
  'assumption',
  'idea',
  'question',
];

export const ProjectWorkspaceView: React.FC<ProjectWorkspaceViewProps> = ({
  workspace,
  project,
  projects,
  activeTab,
  onTabChange,
  onBackToProjects,
  knowledgeItems,
  versions,
  sources,
  proposals,
  integrations,
  activities,
  theme,
  selectedKnowledgeId,
  selectedSourceId,
  onToggleTheme,
  onCreateKnowledge,
  onUpdateKnowledge,
  onDeleteKnowledge,
  onImportSource,
  onExtractSource,
  onDeleteSource,
  onApproveProposal,
  onRejectProposal,
  onCreateIntegration,
  onRotateToken,
  onRevokeToken,
  onTestConnection,
  onUpdateProject,
  onArchiveProject,
  onDeleteProject,
  onInspectSource,
  onInspectKnowledge,
}) => {
  const projectKnowledge = knowledgeItems.filter(
    (k) => k.projectId === project.id && k.status === 'active'
  );
  const projectSources = sources.filter((s) => s.projectId === project.id);
  const projectProposals = proposals.filter((p) => p.projectId === project.id);
  const pendingProposals = projectProposals.filter((p) => p.reviewStatus === 'pending');
  const projectActivities = activities.filter((a) => a.projectId === project.id);
  const projectIntegrations = integrations.filter((i) =>
    i.projectPermissions.some((pp) => pp.projectId === project.id)
  );
  const connectedAssistants = projectIntegrations.filter(
    (i) => i.connectionStatus === 'connected'
  );

  const tabs: {
    id: ProjectSubTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: <Home className="h-3.5 w-3.5" /> },
    {
      id: 'knowledge',
      label: 'Knowledge',
      icon: <BookOpen className="h-3.5 w-3.5" />,
      count: projectKnowledge.length,
    },
    {
      id: 'review',
      label: 'Review Queue',
      icon: <CheckSquare className="h-3.5 w-3.5" />,
      count: pendingProposals.length,
    },
    {
      id: 'sources',
      label: 'Sources',
      icon: <FileText className="h-3.5 w-3.5" />,
      count: projectSources.length,
    },
    { id: 'activity', label: 'Activity', icon: <Activity className="h-3.5 w-3.5" /> },
    { id: 'integrations', label: 'Integrations', icon: <Plug className="h-3.5 w-3.5" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="mx-auto max-w-6xl px-6 py-6 space-y-6">
      {/* Breadcrumb & Project Header */}
      <div className="space-y-4">
        <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
          <button
            type="button"
            onClick={onBackToProjects}
            className="hover:text-neutral-900 dark:hover:text-neutral-200"
          >
            Projects
          </button>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-neutral-800 dark:text-neutral-200">
            {project.name}
          </span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-white text-neutral-800 dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-200">
              <ProjectIconGlyph icon={project.icon} className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                  {project.name}
                </h1>
                {project.status === 'archived' && (
                  <span className="text-xs text-neutral-400">· Archived</span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="tabular-nums">
                  Updated {formatRelativeTime(project.updatedAt)}
                </span>
                {project.tags.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">{project.tags.join(', ')}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {pendingProposals.length > 0 && activeTab !== 'review' && (
              <button
                type="button"
                onClick={() => onTabChange('review')}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/50 whitespace-nowrap shrink-0 tabular-nums"
              >
                <span>Review {pendingProposals.length} Pending</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onTabChange('sources')}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Knowledge</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-neutral-200 dark:border-[#232631]">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-[#5E6AD2] text-neutral-900 dark:text-neutral-100'
                    : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200'
                }`}
              >
                <span className={isActive ? 'text-[#5E6AD2] dark:text-[#818CF8]' : ''}>
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      tab.id === 'review'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-neutral-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Panels */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          {/* Summary + Breakdown */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-6">
              <section className="rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Project Brief & Shared Context
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                  {project.description || 'No project description provided.'}
                </p>
                {project.summary && project.summary !== project.description && (
                  <div className="mt-4 border-t border-neutral-100 pt-4 dark:border-[#1D202B]">
                    <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      AI Retrieval Summary
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                      {project.summary}
                    </p>
                  </div>
                )}
              </section>

              {/* Pending Proposals Spotlight */}
              {pendingProposals.length > 0 && (
                <section className="rounded-lg border border-amber-200 bg-white p-5 dark:border-amber-900/40 dark:bg-[#12141A]">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      Pending AI Proposals ({pendingProposals.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => onTabChange('review')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#5E6AD2] hover:underline dark:text-[#818CF8]"
                    >
                      <span>Open Review Queue</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-neutral-100 dark:divide-[#1D202B]">
                    {pendingProposals.slice(0, 3).map((p) => (
                      <div key={p.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="text-xs font-medium text-neutral-900 dark:text-neutral-100">
                          {p.proposedTitle}
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                          {KNOWLEDGE_TYPE_LABELS[p.knowledgeType]} ·{' '}
                          {Math.round(p.confidence * 100)}% confidence · {p.sourceTitle}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Recently Added Knowledge */}
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Recently Added Knowledge
                  </h2>
                  <button
                    type="button"
                    onClick={() => onTabChange('knowledge')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
                  >
                    <span>View all</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]">
                  {projectKnowledge.length === 0 ? (
                    <div className="p-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
                      No confirmed knowledge items yet. Import a source or add knowledge manually.
                    </div>
                  ) : (
                    projectKnowledge.slice(0, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onInspectKnowledge(item)}
                        className="flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-[#161922]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">
                            {item.title}
                          </div>
                          <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            {KNOWLEDGE_TYPE_LABELS[item.knowledgeType]} ·{' '}
                            {VERIFICATION_LABELS[item.verificationStatus]} ·{' '}
                            <span className="font-mono">v{item.version}</span>
                          </div>
                        </div>
                        <span className="shrink-0 text-xs text-neutral-400 tabular-nums">
                          {formatRelativeTime(item.updatedAt)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* Right Sidebar Column: Stats, Connected Assistants, Recent Activity */}
            <div className="lg:col-span-4 space-y-6">
              <section className="rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
                <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Knowledge Distribution
                </h2>
                <div className="mt-3 space-y-2">
                  {KNOWLEDGE_TYPE_ORDER.map((type) => {
                    const count = projectKnowledge.filter(
                      (k) => k.knowledgeType === type
                    ).length;
                    return (
                      <div
                        key={type}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-neutral-600 dark:text-neutral-400">
                          {KNOWLEDGE_TYPE_PLURALS[type]}
                        </span>
                        <span className="font-mono font-medium text-neutral-900 tabular-nums dark:text-neutral-100">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Connected AI Assistants
                  </h2>
                  <button
                    type="button"
                    onClick={() => onTabChange('integrations')}
                    className="text-xs font-medium text-[#5E6AD2] hover:underline dark:text-[#818CF8]"
                  >
                    Configure
                  </button>
                </div>

                {connectedAssistants.length === 0 ? (
                  <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                    No AI clients have established a live connection to this project yet. Test
                    or connect Claude, Cursor, or REST clients in Integrations.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {connectedAssistants.map((intg) => (
                      <div
                        key={intg.id}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {intg.name}
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                          Connected · {formatRelativeTime(intg.lastActivityAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    Recent Activity
                  </h2>
                  <button
                    type="button"
                    onClick={() => onTabChange('activity')}
                    className="text-xs text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                  >
                    All
                  </button>
                </div>
                <div className="mt-3 space-y-3">
                  {projectActivities.slice(0, 4).map((act) => (
                    <div key={act.id} className="text-xs">
                      <div className="text-neutral-800 dark:text-neutral-200">
                        {act.description}
                      </div>
                      <div className="mt-0.5 text-[11px] text-neutral-400 tabular-nums">
                        {act.actor} · {formatRelativeTime(act.timestamp)}
                      </div>
                    </div>
                  ))}
                  {projectActivities.length === 0 && (
                    <div className="text-xs text-neutral-500">No activity recorded yet.</div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'knowledge' && (
        <KnowledgeExplorerView
          project={project}
          projects={projects}
          knowledgeItems={knowledgeItems}
          versions={versions}
          sources={sources}
          initialSelectedItemId={selectedKnowledgeId}
          onCreateKnowledge={onCreateKnowledge}
          onUpdateKnowledge={onUpdateKnowledge}
          onDeleteKnowledge={onDeleteKnowledge}
          onInspectSource={onInspectSource}
        />
      )}

      {activeTab === 'review' && (
        <ReviewQueueView
          projectId={project.id}
          proposals={proposals}
          sources={sources}
          onApprove={onApproveProposal}
          onReject={onRejectProposal}
          onInspectSource={onInspectSource}
        />
      )}

      {activeTab === 'sources' && (
        <SourcesView
          project={project}
          projects={projects}
          sources={sources}
          proposals={proposals}
          knowledgeItems={knowledgeItems}
          initialSelectedSourceId={selectedSourceId}
          onImportSource={onImportSource}
          onExtractSource={onExtractSource}
          onDeleteSource={onDeleteSource}
          onNavigateReviewQueue={() => onTabChange('review')}
        />
      )}

      {activeTab === 'activity' && (
        <ActivityView projectId={project.id} activities={activities} />
      )}

      {activeTab === 'integrations' && workspace && (
        <IntegrationsView
          workspaceId={workspace.id}
          project={project}
          projects={projects}
          integrations={integrations}
          onCreateIntegration={onCreateIntegration}
          onRotateToken={onRotateToken}
          onRevokeToken={onRevokeToken}
          onTestConnection={onTestConnection}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          workspace={workspace}
          project={project}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onRenameWorkspace={async () => {}}
          onResetDemo={async () => {}}
          onUpdateProject={onUpdateProject}
          onArchiveProject={onArchiveProject}
          onDeleteProject={onDeleteProject}
        />
      )}
    </div>
  );
};
