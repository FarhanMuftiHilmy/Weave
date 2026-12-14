import type {
  IntegrationType,
  KnowledgeType,
  ProjectIcon,
  SourceType,
  VerificationLevel,
} from '../types';

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const KNOWLEDGE_TYPE_LABELS: Record<KnowledgeType, string> = {
  fact: 'Fact',
  decision: 'Decision',
  requirement: 'Requirement',
  assumption: 'Assumption',
  constraint: 'Constraint',
  idea: 'Idea',
  question: 'Question',
};

export const KNOWLEDGE_TYPE_PLURALS: Record<KnowledgeType, string> = {
  fact: 'Facts',
  decision: 'Decisions',
  requirement: 'Requirements',
  assumption: 'Assumptions',
  constraint: 'Constraints',
  idea: 'Ideas',
  question: 'Questions',
};

export const VERIFICATION_LABELS: Record<VerificationLevel, string> = {
  confirmed: 'Confirmed',
  extracted: 'Extracted',
  inferred: 'Inferred',
  proposed: 'Proposed',
};

export const SOURCE_TYPE_LABELS: Record<SourceType | 'mcp_client', string> = {
  chatgpt: 'ChatGPT Conversation',
  claude: 'Claude Conversation',
  gemini: 'Gemini Conversation',
  markdown: 'Markdown Document',
  pdf: 'PDF Document',
  text: 'Text File',
  other: 'Imported Document',
  mcp_client: 'AI Client (MCP / REST)',
};

export const INTEGRATION_TYPE_LABELS: Record<IntegrationType, string> = {
  mcp: 'MCP Server',
  rest_api: 'REST API',
  claude: 'Claude',
  cursor: 'Cursor',
  other: 'Compatible Client',
};

export const PROJECT_ICONS: ProjectIcon[] = [
  'layers',
  'terminal',
  'cpu',
  'compass',
  'database',
  'shield',
  'globe',
  'box',
];
