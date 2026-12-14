import type { Request, Response } from 'express';
import { readDb, writeDb, generateId } from './store';
import type { KnowledgeType, Integration } from '../src/types';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function authenticateIntegration(req: Request): {
  integration: Integration | null;
  error?: string;
  statusCode?: number;
} {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      integration: null,
      statusCode: 401,
      error: 'Missing or invalid Authorization: Bearer <token> header',
    };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const db = readDb();
  const found = db.integrations.find((i) => i.tokenValue === token);
  if (!found) {
    return { integration: null, statusCode: 401, error: 'Invalid integration token' };
  }
  if (found.connectionStatus === 'revoked') {
    return { integration: null, statusCode: 403, error: 'Integration token has been revoked' };
  }
  return { integration: found };
}

function markIntegrationUsed(integrationId: string, actionNote?: string, projectId?: string | null) {
  const db = readDb();
  const idx = db.integrations.findIndex((i) => i.id === integrationId);
  if (idx === -1) return;

  const target = db.integrations[idx];
  const wasDisconnected = target.connectionStatus === 'disconnected';
  const now = new Date().toISOString();

  target.connectionStatus = 'connected';
  target.lastActivityAt = now;
  target.requestCount = (target.requestCount ?? 0) + 1;

  if (wasDisconnected) {
    db.activities.unshift({
      id: generateId('act'),
      workspaceId: target.workspaceId,
      projectId: projectId ?? null,
      type: 'integration_connected',
      actor: target.name,
      description: `Established verified ${target.integrationType.toUpperCase()} connection (${target.clientLabel})`,
      timestamp: now,
    });
  }

  if (actionNote) {
    const project = projectId ? db.projects.find((p) => p.id === projectId) : undefined;
    db.activities.unshift({
      id: generateId('act'),
      workspaceId: target.workspaceId,
      projectId: projectId ?? null,
      projectName: project?.name,
      type: 'integration_accessed',
      actor: target.name,
      description: actionNote,
      timestamp: now,
    });
  }

  writeDb(db);
}

export function handleMcpRequest(req: Request, res: Response): void {
  const auth = authenticateIntegration(req);
  if (!auth.integration) {
    res.status(auth.statusCode ?? 401).json({
      jsonrpc: '2.0',
      id: (req.body as JsonRpcRequest)?.id ?? null,
      error: { code: -32001, message: auth.error ?? 'Unauthorized' },
    });
    return;
  }

  const integration = auth.integration;
  const body = (req.body ?? {}) as JsonRpcRequest;
  const rpcId = body.id ?? 1;
  const method = body.method ?? '';
  const params = body.params ?? {};

  if (method === 'initialize') {
    markIntegrationUsed(integration.id, 'MCP handshake initialized');
    res.json({
      jsonrpc: '2.0',
      id: rpcId,
      result: {
        protocolVersion: '2024-11-05',
        serverInfo: {
          name: 'weave-mcp-server',
          version: '1.0.0',
        },
        capabilities: {
          tools: { listChanged: false },
        },
      },
    });
    return;
  }

  if (method === 'tools/list') {
    markIntegrationUsed(integration.id);
    res.json({
      jsonrpc: '2.0',
      id: rpcId,
      result: {
        tools: [
          {
            name: 'list_projects',
            description: 'List Weave projects accessible to this integration credential.',
            inputSchema: { type: 'object', properties: {} },
          },
          {
            name: 'get_project_context',
            description:
              'Retrieve confirmed and active project knowledge items for a given projectId.',
            inputSchema: {
              type: 'object',
              properties: {
                projectId: { type: 'string' },
                includeUnconfirmed: { type: 'boolean' },
              },
              required: ['projectId'],
            },
          },
          {
            name: 'search_project_knowledge',
            description: 'Search project knowledge items by query string and optional knowledgeType.',
            inputSchema: {
              type: 'object',
              properties: {
                projectId: { type: 'string' },
                query: { type: 'string' },
                knowledgeType: { type: 'string' },
              },
              required: ['projectId', 'query'],
            },
          },
          {
            name: 'propose_knowledge',
            description:
              'Submit a new knowledge proposal into the project review queue. Never directly modifies confirmed knowledge.',
            inputSchema: {
              type: 'object',
              properties: {
                projectId: { type: 'string' },
                title: { type: 'string' },
                content: { type: 'string' },
                knowledgeType: { type: 'string' },
                tags: { type: 'array', items: { type: 'string' } },
                excerpt: { type: 'string' },
              },
              required: ['projectId', 'title', 'content', 'knowledgeType'],
            },
          },
        ],
      },
    });
    return;
  }

  if (method === 'tools/call') {
    const toolName = String(params.name ?? '');
    const args = (params.arguments ?? {}) as Record<string, unknown>;
    const db = readDb();

    const allowedIds = new Set(integration.projectPermissions.map((p) => p.projectId));

    if (toolName === 'list_projects') {
      const projects = db.projects
        .filter((p) => p.workspaceId === integration.workspaceId && p.status === 'active')
        .filter((p) => allowedIds.size === 0 || allowedIds.has(p.id))
        .map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          tags: p.tags,
          updatedAt: p.updatedAt,
        }));

      markIntegrationUsed(integration.id, `Listed ${projects.length} accessible projects via MCP`);
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ projects }, null, 2) }],
        },
      });
      return;
    }

    const projectId = String(args.projectId ?? '');
    const project = db.projects.find(
      (p) => p.id === projectId && p.workspaceId === integration.workspaceId
    );
    if (!project) {
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32602, message: `Project not found: ${projectId}` },
      });
      return;
    }

    const scope = integration.projectPermissions.find((p) => p.projectId === projectId);
    if (!scope) {
      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        error: { code: -32003, message: `Integration lacks access to project ${project.name}` },
      });
      return;
    }

    if (toolName === 'get_project_context') {
      const includeUnconfirmed = Boolean(args.includeUnconfirmed);
      const items = db.knowledgeItems.filter(
        (k) =>
          k.projectId === projectId &&
          k.status === 'active' &&
          (includeUnconfirmed || k.verificationStatus === 'confirmed')
      );

      markIntegrationUsed(
        integration.id,
        `Retrieved ${items.length} context items from ${project.name} via MCP`,
        projectId
      );

      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  project: {
                    id: project.id,
                    name: project.name,
                    summary: project.summary,
                    tags: project.tags,
                  },
                  knowledgeCount: items.length,
                  knowledge: items.map((k) => ({
                    id: k.id,
                    type: k.knowledgeType,
                    verification: k.verificationStatus,
                    title: k.title,
                    content: k.content,
                    tags: k.tags,
                    version: k.version,
                    sources: k.sourceReferences.map((s) => s.sourceTitle),
                  })),
                },
                null,
                2
              ),
            },
          ],
        },
      });
      return;
    }

    if (toolName === 'search_project_knowledge') {
      const q = String(args.query ?? '').toLowerCase().trim();
      const kType = args.knowledgeType ? String(args.knowledgeType).toLowerCase() : null;
      const matches = db.knowledgeItems.filter((k) => {
        if (k.projectId !== projectId || k.status !== 'active') return false;
        if (kType && k.knowledgeType !== kType) return false;
        if (!q) return true;
        return (
          k.title.toLowerCase().includes(q) ||
          k.content.toLowerCase().includes(q) ||
          k.tags.some((t) => t.toLowerCase().includes(q))
        );
      });

      markIntegrationUsed(
        integration.id,
        `Searched "${q}" in ${project.name} (${matches.length} matches) via MCP`,
        projectId
      );

      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ matches }, null, 2) }],
        },
      });
      return;
    }

    if (toolName === 'propose_knowledge') {
      if (
        !integration.permissions.includes('propose_knowledge') ||
        scope.access !== 'read_propose'
      ) {
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          error: {
            code: -32003,
            message: `Integration lacks propose_knowledge permission for ${project.name}`,
          },
        });
        return;
      }

      const title = String(args.title ?? '').trim();
      const content = String(args.content ?? '').trim();
      const kType = String(args.knowledgeType ?? 'fact').toLowerCase() as KnowledgeType;
      if (!title || !content) {
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          error: { code: -32602, message: 'title and content are required' },
        });
        return;
      }

      const existing = db.knowledgeItems.filter(
        (k) => k.projectId === projectId && k.status === 'active'
      );
      const potentialDuplicates = existing
        .filter(
          (k) =>
            k.title.toLowerCase().includes(title.toLowerCase().slice(0, 12)) ||
            title.toLowerCase().includes(k.title.toLowerCase().slice(0, 12))
        )
        .map((k) => ({
          itemId: k.id,
          title: k.title,
          reason: 'Similar title phrasing detected in project knowledge.',
        }));

      const now = new Date().toISOString();
      const proposal = {
        id: generateId('prop'),
        projectId,
        sourceId: null,
        sourceTitle: `${integration.name} Session`,
        sourceType: 'mcp_client' as const,
        proposedTitle: title,
        proposedContent: content,
        knowledgeType: kType,
        proposalType: 'new' as const,
        confidence: 0.85,
        potentialDuplicates,
        potentialContradictions: [],
        excerpt: String(args.excerpt ?? content).slice(0, 240),
        proposedTags: Array.isArray(args.tags) ? args.tags.map(String) : ['mcp-proposed'],
        proposedBy: integration.name,
        reviewStatus: 'pending' as const,
        reviewedAt: null,
        reviewedBy: null,
        createdAt: now,
      };

      db.proposals.unshift(proposal);
      db.activities.unshift({
        id: generateId('act'),
        workspaceId: project.workspaceId,
        projectId,
        projectName: project.name,
        type: 'proposal_submitted',
        actor: integration.name,
        description: `Proposed "${title}" for human review via MCP`,
        timestamp: now,
      });
      writeDb(db);

      markIntegrationUsed(
        integration.id,
        `Submitted proposal "${title}" to ${project.name} via MCP`,
        projectId
      );

      res.json({
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  status: 'queued_for_review',
                  proposalId: proposal.id,
                  message:
                    'Proposal added to the project Knowledge Review Queue. A human must approve it before it becomes confirmed project knowledge.',
                },
                null,
                2
              ),
            },
          ],
        },
      });
      return;
    }

    res.json({
      jsonrpc: '2.0',
      id: rpcId,
      error: { code: -32601, message: `Unknown MCP tool: ${toolName}` },
    });
    return;
  }

  res.json({
    jsonrpc: '2.0',
    id: rpcId,
    error: { code: -32601, message: `Unsupported MCP method: ${method}` },
  });
}
