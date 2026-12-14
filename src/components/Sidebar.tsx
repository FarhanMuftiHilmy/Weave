import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  FileText,
  FolderKanban,
  Home,
  Moon,
  Plug,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { KnowledgeProposal, Project, ThemeMode, Workspace } from '../types';
import { BrandMark } from './BrandMark';
import { ProjectIconGlyph } from './ProjectIconGlyph';

export type MainNavSection =
  | 'overview'
  | 'projects'
  | 'knowledge'
  | 'sources'
  | 'integrations'
  | 'settings';

interface SidebarProps {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  projects: Project[];
  proposals: KnowledgeProposal[];
  activeSection: MainNavSection;
  activeProjectId: string | null;
  theme: ThemeMode;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: (name: string) => Promise<void>;
  onSelectSection: (section: MainNavSection) => void;
  onSelectProject: (projectId: string) => void;
  onOpenCreateProject: () => void;
  onOpenSearch: () => void;
}

const OWNER_AVATAR_URL =
  '/src/assets/images/avatar_workspace_owner_1797234067258.jpg';

export const Sidebar: React.FC<SidebarProps> = ({
  workspaces,
  activeWorkspace,
  projects,
  proposals,
  activeSection,
  activeProjectId,
  theme,
  mobileOpen,
  onCloseMobile,
  onToggleTheme,
  onSelectWorkspace,
  onCreateWorkspace,
  onSelectSection,
  onSelectProject,
  onOpenCreateProject,
  onOpenSearch,
}) => {
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [creatingWs, setCreatingWs] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  const activeProjects = projects.filter((p) => p.status === 'active');

  const navItems: { id: MainNavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <Home className="h-4 w-4" /> },
    { id: 'projects', label: 'Projects', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'knowledge', label: 'Knowledge', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'sources', label: 'Sources', icon: <FileText className="h-4 w-4" /> },
    { id: 'integrations', label: 'Integrations', icon: <Plug className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const handleWorkspaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    await onCreateWorkspace(newWsName.trim());
    setNewWsName('');
    setCreatingWs(false);
    setWsDropdownOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col border-r border-neutral-200 bg-[#F5F6F8] dark:border-[#1E212B] dark:bg-[#0E1015]">
      {/* Brand & Theme Switch */}
      <div className="flex h-14 items-center justify-between border-b border-neutral-200 px-4 dark:border-[#1E212B]">
        <button
          type="button"
          onClick={() => {
            onSelectSection('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none"
        >
          <BrandMark className="h-5 w-5 text-neutral-900 dark:text-neutral-100" />
          <span
            className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Weave
          </span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleTheme}
            className="rounded-md p-1.5 text-neutral-500 transition-colors hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#1A1D26] dark:hover:text-neutral-100"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-200/70 lg:hidden dark:text-neutral-400 dark:hover:bg-[#1A1D26]"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Workspace Selector */}
      <div className="relative px-3 pt-3">
        <button
          type="button"
          onClick={() => setWsDropdownOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-md border border-neutral-200 bg-white px-2.5 py-2 text-left text-xs font-medium text-neutral-800 transition-colors hover:border-neutral-300 dark:border-[#232631] dark:bg-[#13161D] dark:text-neutral-200 dark:hover:border-[#2E3240]"
        >
          <span className="truncate">{activeWorkspace?.name ?? 'Select Workspace'}</span>
          <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-neutral-400" />
        </button>

        {wsDropdownOpen && (
          <div className="absolute left-3 right-3 top-14 z-30 rounded-md border border-neutral-200 bg-white p-1.5 shadow-lg dark:border-[#232631] dark:bg-[#141720]">
            <div className="px-2 py-1 text-[11px] font-medium text-neutral-400">
              Workspaces
            </div>
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  onSelectWorkspace(ws.id);
                  setWsDropdownOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs transition-colors ${
                  ws.id === activeWorkspace?.id
                    ? 'bg-[#5E6AD2]/15 font-medium text-[#5E6AD2] dark:text-[#818CF8]'
                    : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-[#1B1E28]'
                }`}
              >
                <span className="truncate">{ws.name}</span>
              </button>
            ))}

            <div className="my-1 border-t border-neutral-200 dark:border-[#232631]" />

            {creatingWs ? (
              <form onSubmit={handleWorkspaceSubmit} className="p-1 space-y-1.5">
                <input
                  type="text"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder="Workspace name"
                  className="w-full rounded border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  autoFocus
                />
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setCreatingWs(false)}
                    className="rounded px-2 py-1 text-[11px] text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded bg-[#5E6AD2] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#4F5BC2]"
                  >
                    Create
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCreatingWs(true)}
                className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs text-neutral-600 transition-colors hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-[#1B1E28]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New workspace</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Search & Create Project Action */}
      <div className="px-3 pt-2.5 space-y-1.5">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex w-full items-center justify-between rounded-md border border-neutral-200/80 bg-white/80 px-2.5 py-1.5 text-xs text-neutral-500 transition-colors hover:border-neutral-300 hover:text-neutral-800 dark:border-[#232631] dark:bg-[#12141A] dark:text-neutral-400 dark:hover:border-[#2E3240] dark:hover:text-neutral-200"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            <span>Search workspace...</span>
          </span>
          <span className="font-mono text-[10px] text-neutral-400">⌘K</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenCreateProject();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-[#5E6AD2] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Create Project</span>
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="mt-4 px-3 space-y-0.5" aria-label="Primary navigation">
        {navItems.map((item) => {
          const isActive = !activeProjectId && activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-neutral-200/75 text-neutral-950 dark:bg-[#1B1F2A] dark:text-neutral-100'
                  : 'text-neutral-600 hover:bg-neutral-200/45 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#151821] dark:hover:text-neutral-200'
              }`}
            >
              <span
                className={
                  isActive
                    ? 'text-[#5E6AD2] dark:text-[#818CF8]'
                    : 'text-neutral-400 dark:text-neutral-500'
                }
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Project Switcher */}
      <div className="mt-5 flex-1 overflow-y-auto px-3">
        <div className="flex items-center justify-between px-2.5 pb-1.5">
          <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500">
            Projects
          </span>
          <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
            {activeProjects.length}
          </span>
        </div>

        {activeProjects.length === 0 ? (
          <div className="px-2.5 py-2 text-xs text-neutral-400 dark:text-neutral-500">
            No active projects yet
          </div>
        ) : (
          <div className="space-y-0.5">
            {activeProjects.map((project) => {
              const isSelected = activeProjectId === project.id;
              const pendingCount = proposals.filter(
                (p) => p.projectId === project.id && p.reviewStatus === 'pending'
              ).length;

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(project.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-neutral-200/75 font-medium text-neutral-950 dark:bg-[#1B1F2A] dark:text-neutral-100'
                      : 'text-neutral-600 hover:bg-neutral-200/45 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-[#151821] dark:hover:text-neutral-200'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <ProjectIconGlyph
                      icon={project.icon}
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected
                          ? 'text-[#5E6AD2] dark:text-[#818CF8]'
                          : 'text-neutral-400'
                      }`}
                    />
                    <span className="truncate">{project.name}</span>
                  </span>
                  {pendingCount > 0 && (
                    <span
                      className="ml-2 font-mono text-[11px] font-medium text-amber-600 dark:text-amber-400 tabular-nums shrink-0"
                      title={`${pendingCount} pending review`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* User Profile */}
      <div className="border-t border-neutral-200 p-3 dark:border-[#1E212B]">
        <div className="flex items-center gap-2.5 rounded-md px-1.5 py-1">
          {!avatarFailed ? (
            <img
              src={OWNER_AVATAR_URL}
              alt={activeWorkspace?.ownerName ?? 'Workspace Owner'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-8 w-8 shrink-0 rounded-md object-cover border border-neutral-200 dark:border-[#232631]"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-neutral-200 bg-neutral-200 text-xs font-semibold text-neutral-700 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-200">
              FH
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-neutral-900 dark:text-neutral-100">
              {activeWorkspace?.ownerName ?? 'Farhan Hilmy'}
            </div>
            <div className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
              {activeWorkspace?.ownerEmail ?? 'farhanmuftihilmy@gmail.com'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:shrink-0">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
