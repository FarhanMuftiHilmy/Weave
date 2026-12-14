export type ThemeMode = 'dark' | 'light';

export type ProjectIcon =
  | 'layers'
  | 'terminal'
  | 'cpu'
  | 'compass'
  | 'database'
  | 'shield'
  | 'globe'
  | 'box';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  summary: string;
  icon: ProjectIcon;
  tags: string[];
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export type SourceType =
  | 'chatgpt'
  | 'claude'
  | 'gemini'
  | 'markdown'
  | 'pdf'
  | 'text'
  | 'other';

export type SourceProcessingStatus =
  | 'pending'
  | 'processing'
  | 'processed'
  | 'failed';

export interface Source {
  id: string;
  projectId: string;
  title: string;
  sourceType: SourceType;
  originalContent: string;
  originalContentRef: string;
  fileSizeBytes: number;
  processingStatus: SourceProcessingStatus;
  extractedCount: number;
  importedAt: string;
  lastProcessedAt: string | null;
  errorMessage?: string;
}

export type KnowledgeType =
  | 'fact'
  | 'decision'
  | 'requirement'
  | 'assumption'
  | 'constraint'
  | 'idea'
  | 'question';

export type VerificationLevel =
  | 'confirmed'
  | 'extracted'
  | 'inferred'
  | 'proposed';

export type KnowledgeStatus = 'active' | 'archived';

export interface SourceReference {
  sourceId: string;
  sourceTitle: string;
  sourceType: SourceType;
  excerpt: string;
  timestamp?: string;
}

export interface KnowledgeItem {
  id: string;
  projectId: string;
  title: string;
  content: string;
  knowledgeType: KnowledgeType;
  status: KnowledgeStatus;
  verificationStatus: VerificationLevel;
  sourceReferences: SourceReference[];
  tags: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export type ProposalReviewStatus = 'pending' | 'approved' | 'rejected';

export interface PotentialDuplicate {
  itemId: string;
  title: string;
  reason: string;
}

export interface PotentialContradiction {
  itemId: string;
  title: string;
  reason: string;
}

export interface KnowledgeProposal {
  id: string;
  projectId: string;
  sourceId: string | null;
  sourceTitle: string;
  sourceType: SourceType | 'mcp_client';
  proposedTitle: string;
  proposedContent: string;
  knowledgeType: KnowledgeType;
  proposalType: 'new' | 'update' | 'contradiction';
  confidence: number;
  potentialDuplicates: PotentialDuplicate[];
  potentialContradictions: PotentialContradiction[];
  excerpt: string;
  proposedTags: string[];
  proposedBy: string;
  reviewStatus: ProposalReviewStatus;
  reviewedAt: string | null;
  reviewedBy: string | null;
  resultingKnowledgeItemId?: string;
  createdAt: string;
}

export interface KnowledgeVersion {
  id: string;
  knowledgeItemId: string;
  projectId: string;
  versionNumber: number;
  previousTitle: string;
  newTitle: string;
  previousContent: string;
  newContent: string;
  previousVerification: VerificationLevel | null;
  newVerification: VerificationLevel;
  changeDescription: string;
  actor: string;
  timestamp: string;
}

export type IntegrationType =
  | 'mcp'
  | 'rest_api'
  | 'claude'
  | 'cursor'
  | 'other';

export type ConnectionStatus = 'disconnected' | 'connected' | 'revoked';

export type IntegrationPermission =
  | 'read_context'
  | 'propose_knowledge'
  | 'read_sources';

export interface ProjectPermissionScope {
  projectId: string;
  access: 'read' | 'read_propose';
}

export interface Integration {
  id: string;
  workspaceId: string;
  name: string;
  clientLabel: string;
  integrationType: IntegrationType;
  connectionStatus: ConnectionStatus;
  projectPermissions: ProjectPermissionScope[];
  permissions: IntegrationPermission[];
  tokenPrefix: string;
  tokenValue: string;
  lastActivityAt: string | null;
  requestCount: number;
  createdAt: string;
}

export type ActivityType =
  | 'source_imported'
  | 'source_processed'
  | 'knowledge_created'
  | 'knowledge_updated'
  | 'knowledge_archived'
  | 'proposal_approved'
  | 'proposal_rejected'
  | 'proposal_submitted'
  | 'integration_connected'
  | 'integration_accessed'
  | 'integration_revoked'
  | 'project_created'
  | 'project_updated'
  | 'project_archived';

export interface ActivityLog {
  id: string;
  workspaceId: string;
  projectId: string | null;
  projectName?: string;
  type: ActivityType;
  actor: string;
  description: string;
  timestamp: string;
}

export interface WeaveDatabase {
  workspaces: Workspace[];
  projects: Project[];
  sources: Source[];
  knowledgeItems: KnowledgeItem[];
  proposals: KnowledgeProposal[];
  versions: KnowledgeVersion[];
  integrations: Integration[];
  activities: ActivityLog[];
}
