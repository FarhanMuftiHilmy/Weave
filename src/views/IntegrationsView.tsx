import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Play,
  Plus,
  RefreshCw,
  ShieldOff,
  Terminal,
  X,
} from 'lucide-react';
import type {
  Integration,
  IntegrationPermission,
  IntegrationType,
  Project,
} from '../types';
import { formatRelativeTime, INTEGRATION_TYPE_LABELS } from '../utils/format';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface IntegrationsViewProps {
  workspaceId: string;
  project?: Project | null;
  projects: Project[];
  integrations: Integration[];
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
}

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
  workspaceId,
  project,
  projects,
  integrations,
  onCreateIntegration,
  onRotateToken,
  onRevokeToken,
  onTestConnection,
}) => {
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [snippetTab, setSnippetTab] = useState<'claude' | 'cursor' | 'rest'>('claude');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newClientLabel, setNewClientLabel] = useState('');
  const [newType, setNewType] = useState<IntegrationType>('mcp');
  const [allowPropose, setAllowPropose] = useState(true);
  const [creating, setCreating] = useState(false);

  // Live MCP / REST test console
  const [testerIntegrationId, setTesterIntegrationId] = useState<string>(
    integrations[0]?.id ?? ''
  );
  const [testerProjectId, setTesterProjectId] = useState<string>(
    project?.id ?? projects[0]?.id ?? ''
  );
  const [testerMode, setTesterMode] = useState<'mcp_context' | 'mcp_propose' | 'rest_context'>(
    'mcp_context'
  );
  const [proposeTitle, setProposeTitle] = useState(
    'Require TLS 1.3 for internal service-to-service auth calls'
  );
  const [proposeContent, setProposeContent] = useState(
    'All internal JWKS and token introspection calls between gateway and auth services must enforce TLS 1.3 with mutual authentication.'
  );
  const [testing, setTesting] = useState(false);
  const [testerOutput, setTesterOutput] = useState<string | null>(null);

  const [confirmRevoke, setConfirmRevoke] = useState<Integration | null>(null);

  const scopedIntegrations = useMemo(() => {
    if (!project) return integrations;
    return integrations.filter((intg) =>
      intg.projectPermissions.some((pp) => pp.projectId === project.id)
    );
  }, [integrations, project]);

  const activeTesterIntegration =
    integrations.find((i) => i.id === testerIntegrationId) ?? scopedIntegrations[0];

  const appOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-weave-instance.app';

  const sampleToken =
    activeTesterIntegration?.tokenValue ?? '<WEAVE_INTEGRATION_TOKEN>';
  const sampleProjectId = project?.id ?? projects[0]?.id ?? 'proj_id';

  const claudeSnippet = JSON.stringify(
    {
      mcpServers: {
        weave: {
          command: 'npx',
          args: [
            '-y',
            'mcp-remote',
            `${appOrigin}/api/mcp`,
            '--header',
            `Authorization: Bearer ${sampleToken}`,
          ],
        },
      },
    },
    null,
    2
  );

  const cursorSnippet = JSON.stringify(
    {
      mcpServers: {
        weave: {
          url: `${appOrigin}/api/mcp`,
          headers: {
            Authorization: `Bearer ${sampleToken}`,
          },
        },
      },
    },
    null,
    2
  );

  const restSnippet = `# Fetch confirmed project context
curl -H "Authorization: Bearer ${sampleToken}" \\
  "${appOrigin}/api/v1/projects/${sampleProjectId}/context"

# Propose new knowledge for human review
curl -X POST -H "Authorization: Bearer ${sampleToken}" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"API Rate Limit","content":"120 req/min per token","knowledgeType":"constraint"}' \\
  "${appOrigin}/api/v1/projects/${sampleProjectId}/proposals"`;

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopy = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const targetProjects = project ? [project] : projects.filter((p) => p.status === 'active');
      const created = await onCreateIntegration({
        workspaceId,
        name: newName.trim(),
        clientLabel: newClientLabel.trim() || INTEGRATION_TYPE_LABELS[newType],
        integrationType: newType,
        projectPermissions: targetProjects.map((p) => ({
          projectId: p.id,
          access: allowPropose ? 'read_propose' : 'read',
        })),
        permissions: allowPropose
          ? ['read_context', 'propose_knowledge', 'read_sources']
          : ['read_context'],
      });
      setCreateOpen(false);
      setNewName('');
      setNewClientLabel('');
      setTesterIntegrationId(created.id);
    } finally {
      setCreating(false);
    }
  };

  const handleRunLiveTest = async () => {
    if (!activeTesterIntegration) return;
    const pid = project?.id ?? testerProjectId;
    if (!pid) return;
    setTesting(true);
    try {
      const output = await onTestConnection(
        activeTesterIntegration,
        pid,
        testerMode,
        testerMode === 'mcp_propose'
          ? { title: proposeTitle.trim(), content: proposeContent.trim() }
          : undefined
      );
      setTesterOutput(output);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
            AI Integrations & MCP
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Connect Claude, Cursor, or custom AI agents to the same verified project context.
            Clients remain disconnected until an actual authenticated request is established.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Integration Client</span>
        </button>
      </div>

      {/* Credentials List */}
      <div className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white dark:divide-[#1D202B] dark:border-[#232631] dark:bg-[#12141A]">
        {scopedIntegrations.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500 dark:text-neutral-400">
            No integrations configured for this scope yet.
          </div>
        ) : (
          scopedIntegrations.map((intg) => {
            const revealed = revealedIds.has(intg.id);
            const statusText =
              intg.connectionStatus === 'connected'
                ? 'Connected'
                : intg.connectionStatus === 'revoked'
                ? 'Revoked'
                : 'Not connected';
            const statusColor =
              intg.connectionStatus === 'connected'
                ? 'text-emerald-600 dark:text-emerald-400'
                : intg.connectionStatus === 'revoked'
                ? 'text-red-600 dark:text-red-400'
                : 'text-neutral-500 dark:text-neutral-400';

            return (
              <div key={intg.id} className="p-5 space-y-3">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                        {intg.name}
                      </span>
                      <span className="text-xs text-neutral-400">·</span>
                      <span className={`text-xs font-medium ${statusColor}`}>
                        {statusText}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      <span>{INTEGRATION_TYPE_LABELS[intg.integrationType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {intg.projectPermissions.length} project
                        {intg.projectPermissions.length === 1 ? '' : 's'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{intg.permissions.join(', ')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {intg.requestCount} request{intg.requestCount === 1 ? '' : 's'}
                      </span>
                      {intg.lastActivityAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            Last active {formatRelativeTime(intg.lastActivityAt)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRotateToken(intg.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300 dark:hover:bg-[#1F232C]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Rotate</span>
                    </button>
                    {intg.connectionStatus !== 'revoked' && (
                      <button
                        type="button"
                        onClick={() => setConfirmRevoke(intg)}
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300 dark:hover:border-red-900/60 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                      >
                        <ShieldOff className="h-3 w-3" />
                        <span>Revoke</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Credential Token Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-[#232631] dark:bg-[#0B0C0F]">
                  <code className="text-xs text-neutral-700 dark:text-neutral-300">
                    {revealed ? intg.tokenValue : intg.tokenPrefix}
                  </code>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleReveal(intg.id)}
                      className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200"
                    >
                      {revealed ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Reveal</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(intg.id, intg.tokenValue)}
                      className="inline-flex items-center gap-1 text-xs text-[#5E6AD2] hover:underline dark:text-[#818CF8]"
                    >
                      {copiedId === intg.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy token</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Live Connection Tester + MCP Configuration */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Tester */}
        <section className="lg:col-span-6 rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#5E6AD2]" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Verify Live MCP / REST Connection
            </h3>
          </div>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Execute a real authenticated request against this server&apos;s{' '}
            <code className="font-mono">/api/mcp</code> or{' '}
            <code className="font-mono">/api/v1</code> endpoint to verify client access or submit
            a proposal into the Review Queue.
          </p>

          <div className="mt-4 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Client Credential
                </label>
                <select
                  value={activeTesterIntegration?.id ?? ''}
                  onChange={(e) => setTesterIntegrationId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                >
                  {integrations.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.connectionStatus})
                    </option>
                  ))}
                </select>
              </div>

              {!project && (
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    Target Project
                  </label>
                  <select
                    value={testerProjectId}
                    onChange={(e) => setTesterProjectId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Action
              </label>
              <select
                value={testerMode}
                onChange={(e) =>
                  setTesterMode(
                    e.target.value as 'mcp_context' | 'mcp_propose' | 'rest_context'
                  )
                }
                className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
              >
                <option value="mcp_context">
                  MCP tools/call → get_project_context
                </option>
                <option value="mcp_propose">
                  MCP tools/call → propose_knowledge (queues for review)
                </option>
                <option value="rest_context">
                  REST GET /api/v1/projects/:id/context
                </option>
              </select>
            </div>

            {testerMode === 'mcp_propose' && (
              <div className="space-y-2 rounded-md border border-neutral-200 bg-neutral-50/70 p-3 dark:border-[#232631] dark:bg-[#0E1015]">
                <input
                  type="text"
                  value={proposeTitle}
                  onChange={(e) => setProposeTitle(e.target.value)}
                  placeholder="Proposed knowledge title"
                  className="w-full rounded border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                />
                <textarea
                  rows={2}
                  value={proposeContent}
                  onChange={(e) => setProposeContent(e.target.value)}
                  placeholder="Proposed content..."
                  className="w-full rounded border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                />
              </div>
            )}

            <button
              type="button"
              onClick={handleRunLiveTest}
              disabled={testing || !activeTesterIntegration}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#5E6AD2] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4F5BC2] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{testing ? 'Sending request...' : 'Send Live Request'}</span>
            </button>

            {testerOutput && (
              <pre className="max-h-60 overflow-auto rounded-md border border-neutral-200 bg-neutral-50 p-3 font-mono text-[11px] leading-relaxed text-neutral-800 dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-300">
                {testerOutput}
              </pre>
            )}
          </div>
        </section>

        {/* Client Setup Snippets */}
        <section className="lg:col-span-6 rounded-lg border border-neutral-200 bg-white p-5 dark:border-[#232631] dark:bg-[#12141A]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              MCP & REST Client Setup
            </h3>
            <div className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100/70 p-0.5 dark:border-[#232631] dark:bg-[#0B0C0F]">
              {(
                [
                  ['claude', 'Claude'],
                  ['cursor', 'Cursor'],
                  ['rest', 'REST cURL'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSnippetTab(id)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    snippetTab === id
                      ? 'bg-white text-neutral-900 shadow-sm dark:bg-[#1E222D] dark:text-neutral-100'
                      : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
            {snippetTab === 'claude' &&
              'Add this block to claude_desktop_config.json so Claude retrieves confirmed project context via MCP.'}
            {snippetTab === 'cursor' &&
              'Add this configuration to .cursor/mcp.json in your repository so Cursor Agent shares the same project intelligence.'}
            {snippetTab === 'rest' &&
              'Query project context or submit AI proposals from any custom script or backend service.'}
          </p>

          <div className="relative mt-3">
            <pre className="max-h-72 overflow-auto rounded-md border border-neutral-200 bg-neutral-50 p-3.5 font-mono text-[11px] leading-relaxed text-neutral-800 dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-300">
              {snippetTab === 'claude'
                ? claudeSnippet
                : snippetTab === 'cursor'
                ? cursorSnippet
                : restSnippet}
            </pre>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  `snippet-${snippetTab}`,
                  snippetTab === 'claude'
                    ? claudeSnippet
                    : snippetTab === 'cursor'
                    ? cursorSnippet
                    : restSnippet
                )
              }
              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 dark:border-[#232631] dark:bg-[#181B22] dark:text-neutral-300"
            >
              {copiedId === `snippet-${snippetTab}` ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* Create Integration Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg border border-neutral-200 bg-white p-6 shadow-xl dark:border-[#232631] dark:bg-[#12141A]">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4 dark:border-[#232631]">
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Create Integration Credential
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Client Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Windsurf Agent or CI Docs Bot"
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Integration Category
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as IntegrationType)}
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                >
                  <option value="mcp">MCP (Model Context Protocol)</option>
                  <option value="rest_api">REST API</option>
                  <option value="claude">Claude</option>
                  <option value="cursor">Cursor</option>
                  <option value="other">Other compatible AI client</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Client Description
                </label>
                <input
                  type="text"
                  value={newClientLabel}
                  onChange={(e) => setNewClientLabel(e.target.value)}
                  placeholder="Optional label (e.g., Local coding assistant)"
                  className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-[#5E6AD2] focus:outline-none dark:border-[#232631] dark:bg-[#0B0C0F] dark:text-neutral-100"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-neutral-700 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={allowPropose}
                  onChange={(e) => setAllowPropose(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#5E6AD2]"
                />
                <span>Allow submitting proposals to the Review Queue</span>
              </label>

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
                  disabled={creating}
                  className="rounded-md bg-[#5E6AD2] px-4 py-2 text-xs font-medium text-white hover:bg-[#4F5BC2] disabled:opacity-50"
                >
                  {creating ? 'Generating...' : 'Generate Credential'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmRevoke)}
        title={`Revoke "${confirmRevoke?.name}"?`}
        description="Any AI assistant using this token will immediately lose access to project context. You can rotate a new token later if needed."
        confirmLabel="Revoke Credential"
        destructive
        onCancel={() => setConfirmRevoke(null)}
        onConfirm={async () => {
          if (!confirmRevoke) return;
          await onRevokeToken(confirmRevoke.id);
          setConfirmRevoke(null);
        }}
      />
    </div>
  );
};
