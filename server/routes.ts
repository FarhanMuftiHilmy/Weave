import { Router, type Request, type Response } from 'express';
import {
  readDb,
  writeDb,
  generateId,
  generateApiToken,
  resetDbToDemo,
} from './store';
import { extractProposalsFromSource } from './aiExtractor';
import { handleMcpRequest } from './mcpHandler';
import type {
  IntegrationPermission,
  IntegrationType,
  KnowledgeItem,
  KnowledgeProposal,
  KnowledgeType,
  ProjectIcon,
  SourceType,
  VerificationLevel,
} from '../src/types';

export const apiRouter = Router();

// ---- Workspace state & management ----

apiRouter.get('/state', (req: Request, res: Response) => {
  const db = readDb();
  const workspaceId = String(req.query.workspaceId ?? db.workspaces[0]?.id ?? '');
  const workspace = db.workspaces.find((w) => w.id === workspaceId) ?? db.workspaces[0];

  if (!workspace) {
    res.json({
      workspaces: [],
      activeWorkspace: null,
      projects: [],
      sources: [],
      knowledgeItems: [],
      proposals: [],
      versions: [],
      integrations: [],
      activities: [],
    });
    return;
  }

  const projects = db.projects.filter((p) => p.workspaceId === workspace.id);
  const projectIds = new Set(projects.map((p) => p.id));

  res.json({
    workspaces: db.workspaces,
    activeWorkspace: workspace,
    projects,
    sources: db.sources.filter((s) => projectIds.has(s.projectId)),
    knowledgeItems: db.knowledgeItems.filter((k) => projectIds.has(k.projectId)),
    proposals: db.proposals.filter((p) => projectIds.has(p.projectId)),
    versions: db.versions.filter((v) => projectIds.has(v.projectId)),
    integrations: db.integrations.filter((i) => i.workspaceId === workspace.id),
    activities: db.activities.filter((a) => a.workspaceId === workspace.id),
  });
});

apiRouter.post('/workspaces', (req: Request, res: Response) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name) {
    res.status(400).json({ error: 'Workspace name is required' });
    return;
  }
  const db = readDb();
  const now = new Date().toISOString();
  const ws = {
    id: generateId('ws'),
    name,
    slug: name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, ''),
    ownerId: 'usr_owner_1',
    ownerName: 'Farhan Hilmy',
    ownerEmail: 'farhanmuftihilmy@gmail.com',
    createdAt: now,
  };
  db.workspaces.push(ws);
  writeDb(db);
  res.status(201).json(ws);
});

apiRouter.patch('/workspaces/:id', (req: Request, res: Response) => {
  const db = readDb();
  const ws = db.workspaces.find((w) => w.id === req.params.id);
  if (!ws) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }
  if (req.body?.name) {
    ws.name = String(req.body.name).trim();
  }
  writeDb(db);
  res.json(ws);
});

apiRouter.post('/demo/reset', (_req: Request, res: Response) => {
  const seeded = resetDbToDemo();
  res.json({ ok: true, workspaceId: seeded.workspaces[0]?.id });
});

// ---- Projects ----

apiRouter.post('/projects', (req: Request, res: Response) => {
  const { workspaceId, name, description, summary, icon, tags } = req.body ?? {};
  if (!workspaceId || !String(name ?? '').trim()) {
    res.status(400).json({ error: 'workspaceId and project name are required' });
    return;
  }
  const db = readDb();
  const ws = db.workspaces.find((w) => w.id === workspaceId);
  if (!ws) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  const now = new Date().toISOString();
  const project = {
    id: generateId('proj'),
    workspaceId: ws.id,
    name: String(name).trim(),
    description: String(description ?? '').trim(),
    summary: String(summary ?? description ?? '').trim(),
    icon: (icon as ProjectIcon) || 'layers',
    tags: Array.isArray(tags)
      ? tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean)
      : [],
    status: 'active' as const,
    createdAt: now,
    updatedAt: now,
  };

  db.projects.unshift(project);
  db.activities.unshift({
    id: generateId('act'),
    workspaceId: ws.id,
    projectId: project.id,
    projectName: project.name,
    type: 'project_created',
    actor: ws.ownerName,
    description: `Created project "${project.name}"`,
    timestamp: now,
  });
  writeDb(db);
  res.status(201).json(project);
});

apiRouter.patch('/projects/:id', (req: Request, res: Response) => {
  const db = readDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  const { name, description, summary, icon, tags, status } = req.body ?? {};
  if (typeof name === 'string' && name.trim()) project.name = name.trim();
  if (typeof description === 'string') project.description = description.trim();
  if (typeof summary === 'string') project.summary = summary.trim();
  if (typeof icon === 'string') project.icon = icon as ProjectIcon;
  if (Array.isArray(tags)) {
    project.tags = tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  }
  const wasArchived = project.status === 'archived';
  if (status === 'active' || status === 'archived') {
    project.status = status;
  }
  const now = new Date().toISOString();
  project.updatedAt = now;

  db.activities.unshift({
    id: generateId('act'),
    workspaceId: project.workspaceId,
    projectId: project.id,
    projectName: project.name,
    type: !wasArchived && project.status === 'archived' ? 'project_archived' : 'project_updated',
    actor: 'Farhan Hilmy',
    description:
      !wasArchived && project.status === 'archived'
        ? `Archived project "${project.name}"`
        : `Updated settings for "${project.name}"`,
    timestamp: now,
  });

  writeDb(db);
  res.json(project);
});

apiRouter.delete('/projects/:id', (req: Request, res: Response) => {
  const db = readDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  db.projects = db.projects.filter((p) => p.id !== project.id);
  db.sources = db.sources.filter((s) => s.projectId !== project.id);
  db.knowledgeItems = db.knowledgeItems.filter((k) => k.projectId !== project.id);
  db.proposals = db.proposals.filter((p) => p.projectId !== project.id);
  db.versions = db.versions.filter((v) => v.projectId !== project.id);
  db.integrations.forEach((intg) => {
    intg.projectPermissions = intg.projectPermissions.filter((pp) => pp.projectId !== project.id);
  });

  db.activities.unshift({
    id: generateId('act'),
    workspaceId: project.workspaceId,
    projectId: null,
    type: 'project_archived',
    actor: 'Farhan Hilmy',
    description: `Permanently deleted project "${project.name}"`,
    timestamp: new Date().toISOString(),
  });

  writeDb(db);
  res.json({ ok: true });
});

// ---- Knowledge Items & Versions ----

apiRouter.post('/projects/:projectId/knowledge', (req: Request, res: Response) => {
  const db = readDb();
  const project = db.projects.find((p) => p.id === req.params.projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  const { title, content, knowledgeType, verificationStatus, tags, sourceId, excerpt } =
    req.body ?? {};
  if (!String(title ?? '').trim() || !String(content ?? '').trim()) {
    res.status(400).json({ error: 'Title and content are required' });
    return;
  }

  const now = new Date().toISOString();
  const source = sourceId ? db.sources.find((s) => s.id === sourceId) : undefined;
  const item: KnowledgeItem = {
    id: generateId('kn'),
    projectId: project.id,
    title: String(title).trim(),
    content: String(content).trim(),
    knowledgeType: (knowledgeType as KnowledgeType) || 'fact',
    status: 'active',
    verificationStatus: (verificationStatus as VerificationLevel) || 'confirmed',
    sourceReferences: source
      ? [
          {
            sourceId: source.id,
            sourceTitle: source.title,
            sourceType: source.sourceType,
            excerpt: String(excerpt ?? '').trim() || source.title,
            timestamp: now,
          },
        ]
      : [
          {
            sourceId: 'manual',
            sourceTitle: 'Manual Project Entry',
            sourceType: 'text',
            excerpt: 'Authored directly inside Weave Knowledge Explorer.',
            timestamp: now,
          },
        ],
    tags: Array.isArray(tags)
      ? tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean)
      : [],
    version: 1,
    createdAt: now,
    updatedAt: now,
    createdBy: 'Farhan Hilmy',
  };

  db.knowledgeItems.unshift(item);
  db.versions.unshift({
    id: generateId('ver'),
    knowledgeItemId: item.id,
    projectId: project.id,
    versionNumber: 1,
    previousTitle: '',
    newTitle: item.title,
    previousContent: '',
    newContent: item.content,
    previousVerification: null,
    newVerification: item.verificationStatus,
    changeDescription: 'Created knowledge item manually',
    actor: 'Farhan Hilmy',
    timestamp: now,
  });

  project.updatedAt = now;
  db.activities.unshift({
    id: generateId('act'),
    workspaceId: project.workspaceId,
    projectId: project.id,
    projectName: project.name,
    type: 'knowledge_created',
    actor: 'Farhan Hilmy',
    description: `Added ${item.knowledgeType} "${item.title}"`,
    timestamp: now,
  });

  writeDb(db);
  res.status(201).json(item);
});

apiRouter.patch('/knowledge/:id', (req: Request, res: Response) => {
  const db = readDb();
  const item = db.knowledgeItems.find((k) => k.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Knowledge item not found' });
    return;
  }
  const project = db.projects.find((p) => p.id === item.projectId);
  if (!project) {
    res.status(404).json({ error: 'Parent project not found' });
    return;
  }

  const {
    title,
    content,
    knowledgeType,
    verificationStatus,
    status,
    tags,
    changeDescription,
  } = req.body ?? {};

  const prevTitle = item.title;
  const prevContent = item.content;
  const prevVerification = item.verificationStatus;

  if (typeof title === 'string' && title.trim()) item.title = title.trim();
  if (typeof content === 'string' && content.trim()) item.content = content.trim();
  if (typeof knowledgeType === 'string') item.knowledgeType = knowledgeType as KnowledgeType;
  if (typeof verificationStatus === 'string') {
    item.verificationStatus = verificationStatus as VerificationLevel;
  }
  if (status === 'active' || status === 'archived') item.status = status;
  if (Array.isArray(tags)) {
    item.tags = tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  }

  const now = new Date().toISOString();
  item.updatedAt = now;
  project.updatedAt = now;

  const contentChanged =
    prevTitle !== item.title ||
    prevContent !== item.content ||
    prevVerification !== item.verificationStatus;

  if (contentChanged) {
    item.version += 1;
    db.versions.unshift({
      id: generateId('ver'),
      knowledgeItemId: item.id,
      projectId: project.id,
      versionNumber: item.version,
      previousTitle: prevTitle,
      newTitle: item.title,
      previousContent: prevContent,
      newContent: item.content,
      previousVerification: prevVerification,
      newVerification: item.verificationStatus,
      changeDescription:
        String(changeDescription ?? '').trim() || `Updated to v${item.version}`,
      actor: 'Farhan Hilmy',
      timestamp: now,
    });
  }

  db.activities.unshift({
    id: generateId('act'),
    workspaceId: project.workspaceId,
    projectId: project.id,
    projectName: project.name,
    type: item.status === 'archived' ? 'knowledge_archived' : 'knowledge_updated',
    actor: 'Farhan Hilmy',
    description:
      item.status === 'archived'
        ? `Archived "${item.title}"`
        : `Updated "${item.title}" to v${item.version}`,
    timestamp: now,
  });

  writeDb(db);
  res.json(item);
});

apiRouter.delete('/knowledge/:id', (req: Request, res: Response) => {
  const db = readDb();
  const item = db.knowledgeItems.find((k) => k.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Knowledge item not found' });
    return;
  }
  const project = db.projects.find((p) => p.id === item.projectId);
  db.knowledgeItems = db.knowledgeItems.filter((k) => k.id !== item.id);
  db.versions = db.versions.filter((v) => v.knowledgeItemId !== item.id);

  if (project) {
    db.activities.unshift({
      id: generateId('act'),
      workspaceId: project.workspaceId,
      projectId: project.id,
      projectName: project.name,
      type: 'knowledge_archived',
      actor: 'Farhan Hilmy',
      description: `Deleted knowledge item "${item.title}"`,
      timestamp: new Date().toISOString(),
    });
  }

  writeDb(db);
  res.json({ ok: true });
});

// ---- Sources & AI Extraction ----

apiRouter.post('/projects/:projectId/sources', async (req: Request, res: Response) => {
  const db = readDb();
  const project = db.projects.find((p) => p.id === req.params.projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  const { title, sourceType, originalContent, originalContentRef, autoExtract } = req.body ?? {};
  const contentStr = String(originalContent ?? '').trim();
  const titleStr = String(title ?? '').trim();

  if (!titleStr || !contentStr) {
    res.status(400).json({ error: 'Source title and content are required' });
    return;
  }

  const now = new Date().toISOString();
  const source = {
    id: generateId('src'),
    projectId: project.id,
    title: titleStr,
    sourceType: (sourceType as SourceType) || 'text',
    originalContent: contentStr,
    originalContentRef:
      String(originalContentRef ?? '').trim() ||
      `manual-import/${titleStr.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    fileSizeBytes: Buffer.byteLength(contentStr, 'utf-8'),
    processingStatus: autoExtract ? ('processing' as const) : ('pending' as const),
    extractedCount: 0,
    importedAt: now,
    lastProcessedAt: null as string | null,
  };

  db.sources.unshift(source);
  project.updatedAt = now;
  db.activities.unshift({
    id: generateId('act'),
    workspaceId: project.workspaceId,
    projectId: project.id,
    projectName: project.name,
    type: 'source_imported',
    actor: 'Farhan Hilmy',
    description: `Imported source "${source.title}" (${source.sourceType})`,
    timestamp: now,
  });
  writeDb(db);

  if (!autoExtract) {
    res.status(201).json({ source, proposals: [] });
    return;
  }

  try {
    const existingItems = db.knowledgeItems.filter((k) => k.projectId === project.id);
    const extracted = await extractProposalsFromSource(source, existingItems);

    const freshDb = readDb();
    const savedSource = freshDb.sources.find((s) => s.id === source.id);
    const createdProposals: KnowledgeProposal[] = [];

    for (const candidate of extracted) {
      const dupItem = candidate.duplicateItemId
        ? freshDb.knowledgeItems.find((k) => k.id === candidate.duplicateItemId)
        : undefined;
      const conItem = candidate.contradictsItemId
        ? freshDb.knowledgeItems.find((k) => k.id === candidate.contradictsItemId)
        : undefined;

      const proposal: KnowledgeProposal = {
        id: generateId('prop'),
        projectId: project.id,
        sourceId: source.id,
        sourceTitle: source.title,
        sourceType: source.sourceType,
        proposedTitle: candidate.proposedTitle,
        proposedContent: candidate.proposedContent,
        knowledgeType: candidate.knowledgeType,
        proposalType: conItem ? 'contradiction' : candidate.proposalType,
        confidence: candidate.confidence,
        potentialDuplicates: dupItem
          ? [
              {
                itemId: dupItem.id,
                title: dupItem.title,
                reason: candidate.duplicateReason || 'Overlaps existing project knowledge.',
              },
            ]
          : [],
        potentialContradictions: conItem
          ? [
              {
                itemId: conItem.id,
                title: conItem.title,
                reason:
                  candidate.contradictionReason || 'Conflicts with existing confirmed knowledge.',
              },
            ]
          : [],
        excerpt: candidate.excerpt,
        proposedTags: candidate.proposedTags,
        proposedBy: 'Weave Extractor',
        reviewStatus: 'pending',
        reviewedAt: null,
        reviewedBy: null,
        createdAt: new Date().toISOString(),
      };
      freshDb.proposals.unshift(proposal);
      createdProposals.push(proposal);
    }

    const doneAt = new Date().toISOString();
    if (savedSource) {
      savedSource.processingStatus = 'processed';
      savedSource.extractedCount = createdProposals.length;
      savedSource.lastProcessedAt = doneAt;
      savedSource.errorMessage = undefined;
    }

    freshDb.activities.unshift({
      id: generateId('act'),
      workspaceId: project.workspaceId,
      projectId: project.id,
      projectName: project.name,
      type: 'source_processed',
      actor: 'Weave Extractor',
      description: `Extracted ${createdProposals.length} knowledge proposals from "${source.title}"`,
      timestamp: doneAt,
    });

    writeDb(freshDb);
    res.status(201).json({ source: savedSource ?? source, proposals: createdProposals });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI extraction failed';
    const errDb = readDb();
    const savedSource = errDb.sources.find((s) => s.id === source.id);
    if (savedSource) {
      savedSource.processingStatus = 'failed';
      savedSource.errorMessage = message;
      writeDb(errDb);
    }
    res.status(201).json({
      source: savedSource ?? source,
      proposals: [],
      extractionError: message,
    });
  }
});

apiRouter.post('/sources/:id/extract', async (req: Request, res: Response) => {
  const db = readDb();
  const source = db.sources.find((s) => s.id === req.params.id);
  if (!source) {
    res.status(404).json({ error: 'Source not found' });
    return;
  }
  const project = db.projects.find((p) => p.id === source.projectId);
  if (!project) {
    res.status(404).json({ error: 'Parent project not found' });
    return;
  }

  source.processingStatus = 'processing';
  source.errorMessage = undefined;
  writeDb(db);

  try {
    const existingItems = db.knowledgeItems.filter((k) => k.projectId === project.id);
    const extracted = await extractProposalsFromSource(source, existingItems);

    const freshDb = readDb();
    const targetSource = freshDb.sources.find((s) => s.id === source.id)!;
    const createdProposals: KnowledgeProposal[] = [];

    for (const candidate of extracted) {
      const dupItem = candidate.duplicateItemId
        ? freshDb.knowledgeItems.find((k) => k.id === candidate.duplicateItemId)
        : undefined;
      const conItem = candidate.contradictsItemId
        ? freshDb.knowledgeItems.find((k) => k.id === candidate.contradictsItemId)
        : undefined;

      const proposal: KnowledgeProposal = {
        id: generateId('prop'),
        projectId: project.id,
        sourceId: source.id,
        sourceTitle: source.title,
        sourceType: source.sourceType,
        proposedTitle: candidate.proposedTitle,
        proposedContent: candidate.proposedContent,
        knowledgeType: candidate.knowledgeType,
        proposalType: conItem ? 'contradiction' : candidate.proposalType,
        confidence: candidate.confidence,
        potentialDuplicates: dupItem
          ? [
              {
                itemId: dupItem.id,
                title: dupItem.title,
                reason: candidate.duplicateReason || 'Overlaps existing project knowledge.',
              },
            ]
          : [],
        potentialContradictions: conItem
          ? [
              {
                itemId: conItem.id,
                title: conItem.title,
                reason:
                  candidate.contradictionReason || 'Conflicts with existing confirmed knowledge.',
              },
            ]
          : [],
        excerpt: candidate.excerpt,
        proposedTags: candidate.proposedTags,
        proposedBy: 'Weave Extractor',
        reviewStatus: 'pending',
        reviewedAt: null,
        reviewedBy: null,
        createdAt: new Date().toISOString(),
      };
      freshDb.proposals.unshift(proposal);
      createdProposals.push(proposal);
    }

    const doneAt = new Date().toISOString();
    targetSource.processingStatus = 'processed';
    targetSource.extractedCount += createdProposals.length;
    targetSource.lastProcessedAt = doneAt;
    targetSource.errorMessage = undefined;

    freshDb.activities.unshift({
      id: generateId('act'),
      workspaceId: project.workspaceId,
      projectId: project.id,
      projectName: project.name,
      type: 'source_processed',
      actor: 'Weave Extractor',
      description: `Processed "${source.title}" into ${createdProposals.length} review proposals`,
      timestamp: doneAt,
    });

    writeDb(freshDb);
    res.json({ source: targetSource, proposals: createdProposals });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Extraction failed';
    const errDb = readDb();
    const targetSource = errDb.sources.find((s) => s.id === source.id);
    if (targetSource) {
      targetSource.processingStatus = 'failed';
      targetSource.errorMessage = message;
      writeDb(errDb);
    }
    res.status(502).json({ error: message });
  }
});

apiRouter.delete('/sources/:id', (req: Request, res: Response) => {
  const db = readDb();
  const source = db.sources.find((s) => s.id === req.params.id);
  if (!source) {
    res.status(404).json({ error: 'Source not found' });
    return;
  }
  db.sources = db.sources.filter((s) => s.id !== source.id);
  writeDb(db);
  res.json({ ok: true });
});

// ---- Proposals Review Queue ----

apiRouter.post('/proposals/:id/approve', (req: Request, res: Response) => {
  const db = readDb();
  const proposal = db.proposals.find((p) => p.id === req.params.id);
  if (!proposal) {
    res.status(404).json({ error: 'Proposal not found' });
    return;
  }
  if (proposal.reviewStatus !== 'pending') {
    res.status(400).json({ error: 'Proposal has already been reviewed' });
    return;
  }

  const project = db.projects.find((p) => p.id === proposal.projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  const {
    title = proposal.proposedTitle,
    content = proposal.proposedContent,
    knowledgeType = proposal.knowledgeType,
    tags = proposal.proposedTags,
    verificationStatus = 'confirmed',
  } = req.body ?? {};

  const now = new Date().toISOString();
  const knowledgeItem: KnowledgeItem = {
    id: generateId('kn'),
    projectId: project.id,
    title: String(title).trim(),
    content: String(content).trim(),
    knowledgeType: knowledgeType as KnowledgeType,
    status: 'active',
    verificationStatus: verificationStatus as VerificationLevel,
    sourceReferences: [
      {
        sourceId: proposal.sourceId ?? 'mcp',
        sourceTitle: proposal.sourceTitle,
        sourceType:
          proposal.sourceType === 'mcp_client' ? 'other' : (proposal.sourceType as SourceType),
        excerpt: proposal.excerpt,
        timestamp: proposal.createdAt,
      },
    ],
    tags: Array.isArray(tags) ? tags.map(String) : proposal.proposedTags,
    version: 1,
    createdAt: now,
    updatedAt: now,
    createdBy: 'Farhan Hilmy',
  };

  db.knowledgeItems.unshift(knowledgeItem);
  db.versions.unshift({
    id: generateId('ver'),
    knowledgeItemId: knowledgeItem.id,
    projectId: project.id,
    versionNumber: 1,
    previousTitle: '',
    newTitle: knowledgeItem.title,
    previousContent: '',
    newContent: knowledgeItem.content,
    previousVerification: null,
    newVerification: knowledgeItem.verificationStatus,
    changeDescription: `Approved proposal from ${proposal.proposedBy}`,
    actor: 'Farhan Hilmy',
    timestamp: now,
  });

  proposal.reviewStatus = 'approved';
  proposal.reviewedAt = now;
  proposal.reviewedBy = 'Farhan Hilmy';
  proposal.resultingKnowledgeItemId = knowledgeItem.id;
  project.updatedAt = now;

  db.activities.unshift({
    id: generateId('act'),
    workspaceId: project.workspaceId,
    projectId: project.id,
    projectName: project.name,
    type: 'proposal_approved',
    actor: 'Farhan Hilmy',
    description: `Approved proposal "${knowledgeItem.title}" into confirmed knowledge`,
    timestamp: now,
  });

  writeDb(db);
  res.json({ proposal, knowledgeItem });
});

apiRouter.post('/proposals/:id/reject', (req: Request, res: Response) => {
  const db = readDb();
  const proposal = db.proposals.find((p) => p.id === req.params.id);
  if (!proposal) {
    res.status(404).json({ error: 'Proposal not found' });
    return;
  }
  if (proposal.reviewStatus !== 'pending') {
    res.status(400).json({ error: 'Proposal has already been reviewed' });
    return;
  }

  const project = db.projects.find((p) => p.id === proposal.projectId);
  const now = new Date().toISOString();
  proposal.reviewStatus = 'rejected';
  proposal.reviewedAt = now;
  proposal.reviewedBy = 'Farhan Hilmy';

  if (project) {
    db.activities.unshift({
      id: generateId('act'),
      workspaceId: project.workspaceId,
      projectId: project.id,
      projectName: project.name,
      type: 'proposal_rejected',
      actor: 'Farhan Hilmy',
      description: `Rejected proposal "${proposal.proposedTitle}"`,
      timestamp: now,
    });
  }

  writeDb(db);
  res.json(proposal);
});

// ---- Integrations & Credentials ----

apiRouter.post('/integrations', (req: Request, res: Response) => {
  const { workspaceId, name, clientLabel, integrationType, projectPermissions, permissions } =
    req.body ?? {};
  if (!workspaceId || !String(name ?? '').trim()) {
    res.status(400).json({ error: 'workspaceId and integration name are required' });
    return;
  }

  const db = readDb();
  const ws = db.workspaces.find((w) => w.id === workspaceId);
  if (!ws) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  const tok = generateApiToken();
  const now = new Date().toISOString();
  const integration = {
    id: generateId('int'),
    workspaceId: ws.id,
    name: String(name).trim(),
    clientLabel: String(clientLabel ?? 'Custom AI Client').trim(),
    integrationType: (integrationType as IntegrationType) || 'mcp',
    connectionStatus: 'disconnected' as const,
    projectPermissions: Array.isArray(projectPermissions) ? projectPermissions : [],
    permissions: Array.isArray(permissions)
      ? (permissions as IntegrationPermission[])
      : (['read_context'] as IntegrationPermission[]),
    tokenPrefix: tok.tokenPrefix,
    tokenValue: tok.tokenValue,
    lastActivityAt: null,
    requestCount: 0,
    createdAt: now,
  };

  db.integrations.unshift(integration);
  writeDb(db);
  res.status(201).json(integration);
});

apiRouter.post('/integrations/:id/rotate', (req: Request, res: Response) => {
  const db = readDb();
  const integration = db.integrations.find((i) => i.id === req.params.id);
  if (!integration) {
    res.status(404).json({ error: 'Integration not found' });
    return;
  }
  const tok = generateApiToken();
  integration.tokenPrefix = tok.tokenPrefix;
  integration.tokenValue = tok.tokenValue;
  integration.connectionStatus = 'disconnected';
  writeDb(db);
  res.json(integration);
});

apiRouter.post('/integrations/:id/revoke', (req: Request, res: Response) => {
  const db = readDb();
  const integration = db.integrations.find((i) => i.id === req.params.id);
  if (!integration) {
    res.status(404).json({ error: 'Integration not found' });
    return;
  }
  const now = new Date().toISOString();
  integration.connectionStatus = 'revoked';
  db.activities.unshift({
    id: generateId('act'),
    workspaceId: integration.workspaceId,
    projectId: null,
    type: 'integration_revoked',
    actor: 'Farhan Hilmy',
    description: `Revoked integration credential for "${integration.name}"`,
    timestamp: now,
  });
  writeDb(db);
  res.json(integration);
});

apiRouter.patch('/integrations/:id', (req: Request, res: Response) => {
  const db = readDb();
  const integration = db.integrations.find((i) => i.id === req.params.id);
  if (!integration) {
    res.status(404).json({ error: 'Integration not found' });
    return;
  }
  const { projectPermissions, permissions } = req.body ?? {};
  if (Array.isArray(projectPermissions)) {
    integration.projectPermissions = projectPermissions;
  }
  if (Array.isArray(permissions)) {
    integration.permissions = permissions;
  }
  writeDb(db);
  res.json(integration);
});

// ---- External REST API v1 (for external AI assistants & live connection tests) ----

function authenticateRestClient(req: Request, res: Response) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization: Bearer <token> header' });
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const db = readDb();
  const integration = db.integrations.find((i) => i.tokenValue === token);
  if (!integration) {
    res.status(401).json({ error: 'Invalid API token' });
    return null;
  }
  if (integration.connectionStatus === 'revoked') {
    res.status(403).json({ error: 'Credential has been revoked' });
    return null;
  }
  return { db, integration };
}

apiRouter.get('/v1/projects/:projectId/context', (req: Request, res: Response) => {
  const auth = authenticateRestClient(req, res);
  if (!auth) return;
  const { db, integration } = auth;

  const project = db.projects.find(
    (p) => p.id === req.params.projectId && p.workspaceId === integration.workspaceId
  );
  if (!project) {
    res.status(404).json({ error: 'Project not found in authorized workspace' });
    return;
  }

  const scope = integration.projectPermissions.find((pp) => pp.projectId === project.id);
  if (!scope) {
    res.status(403).json({ error: 'Credential does not have access to this project' });
    return;
  }

  const items = db.knowledgeItems.filter(
    (k) =>
      k.projectId === project.id &&
      k.status === 'active' &&
      k.verificationStatus === 'confirmed'
  );

  const now = new Date().toISOString();
  const wasDisconnected = integration.connectionStatus === 'disconnected';
  integration.connectionStatus = 'connected';
  integration.lastActivityAt = now;
  integration.requestCount += 1;

  if (wasDisconnected) {
    db.activities.unshift({
      id: generateId('act'),
      workspaceId: integration.workspaceId,
      projectId: project.id,
      projectName: project.name,
      type: 'integration_connected',
      actor: integration.name,
      description: `Established verified REST API connection (${integration.clientLabel})`,
      timestamp: now,
    });
  }

  db.activities.unshift({
    id: generateId('act'),
    workspaceId: integration.workspaceId,
    projectId: project.id,
    projectName: project.name,
    type: 'integration_accessed',
    actor: integration.name,
    description: `Retrieved ${items.length} confirmed knowledge items via REST API`,
    timestamp: now,
  });

  writeDb(db);

  res.json({
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      summary: project.summary,
      tags: project.tags,
      updatedAt: project.updatedAt,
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
      sources: k.sourceReferences,
    })),
  });
});

apiRouter.post('/v1/projects/:projectId/proposals', (req: Request, res: Response) => {
  const auth = authenticateRestClient(req, res);
  if (!auth) return;
  const { db, integration } = auth;

  const project = db.projects.find(
    (p) => p.id === req.params.projectId && p.workspaceId === integration.workspaceId
  );
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }

  const scope = integration.projectPermissions.find((pp) => pp.projectId === project.id);
  if (!scope || scope.access !== 'read_propose') {
    res.status(403).json({ error: 'Credential lacks proposal write permission for this project' });
    return;
  }

  const { title, content, knowledgeType, tags, excerpt } = req.body ?? {};
  if (!String(title ?? '').trim() || !String(content ?? '').trim()) {
    res.status(400).json({ error: 'title and content are required' });
    return;
  }

  const now = new Date().toISOString();
  const proposal: KnowledgeProposal = {
    id: generateId('prop'),
    projectId: project.id,
    sourceId: null,
    sourceTitle: `${integration.name} REST Submission`,
    sourceType: 'mcp_client',
    proposedTitle: String(title).trim(),
    proposedContent: String(content).trim(),
    knowledgeType: (knowledgeType as KnowledgeType) || 'fact',
    proposalType: 'new',
    confidence: 0.86,
    potentialDuplicates: [],
    potentialContradictions: [],
    excerpt: String(excerpt ?? content).slice(0, 220),
    proposedTags: Array.isArray(tags) ? tags.map(String) : ['api-proposed'],
    proposedBy: integration.name,
    reviewStatus: 'pending',
    reviewedAt: null,
    reviewedBy: null,
    createdAt: now,
  };

  db.proposals.unshift(proposal);
  integration.connectionStatus = 'connected';
  integration.lastActivityAt = now;
  integration.requestCount += 1;

  db.activities.unshift({
    id: generateId('act'),
    workspaceId: project.workspaceId,
    projectId: project.id,
    projectName: project.name,
    type: 'proposal_submitted',
    actor: integration.name,
    description: `Submitted proposal "${proposal.proposedTitle}" via REST API`,
    timestamp: now,
  });

  writeDb(db);
  res.status(201).json({ status: 'queued_for_review', proposal });
});

// ---- MCP Endpoint ----
apiRouter.post('/mcp', handleMcpRequest);
