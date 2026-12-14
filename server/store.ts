import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { WeaveDatabase } from '../src/types';

const DATA_DIR = path.resolve(process.cwd(), '.weave-data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

export function generateApiToken(): { tokenValue: string; tokenPrefix: string } {
  const raw = crypto.randomBytes(20).toString('hex');
  const tokenValue = `wv_live_${raw}`;
  const tokenPrefix = `${tokenValue.slice(0, 12)}...${tokenValue.slice(-4)}`;
  return { tokenValue, tokenPrefix };
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86400 * 1000).toISOString();
}

export function createSeedDatabase(): WeaveDatabase {
  const wsId = 'ws_northstar';
  const projAtlas = 'proj_atlas_auth';
  const projLoom = 'proj_loom_billing';
  const projBeacon = 'proj_beacon_sync';

  const tokClaude = generateApiToken();
  const tokCursor = generateApiToken();
  const tokRest = generateApiToken();
  const tokMcp = generateApiToken();

  return {
    workspaces: [
      {
        id: wsId,
        name: 'Northstar Engineering',
        slug: 'northstar-engineering',
        ownerId: 'usr_owner_1',
        ownerName: 'Farhan Hilmy',
        ownerEmail: 'farhanmuftihilmy@gmail.com',
        createdAt: daysAgo(42),
      },
      {
        id: 'ws_sandbox',
        name: 'Personal Sandbox',
        slug: 'personal-sandbox',
        ownerId: 'usr_owner_1',
        ownerName: 'Farhan Hilmy',
        ownerEmail: 'farhanmuftihilmy@gmail.com',
        createdAt: daysAgo(12),
      },
    ],
    projects: [
      {
        id: projAtlas,
        workspaceId: wsId,
        name: 'Atlas Auth Migration',
        description:
          'Migrating legacy session cookies to short-lived JWT access tokens, rotating refresh tokens, and OAuth2 PKCE across web and mobile clients.',
        summary:
          'Core identity migration for 180k active accounts. Standardized on RS256 15-minute access tokens, HTTP-only refresh rotation with reuse detection, and zero-downtime dual-verification during the 30-day rollout window.',
        icon: 'shield',
        tags: ['security', 'identity', 'oauth2', 'q4-roadmap'],
        status: 'active',
        createdAt: daysAgo(24),
        updatedAt: hoursAgo(2),
      },
      {
        id: projLoom,
        workspaceId: wsId,
        name: 'Loom Billing Engine',
        description:
          'Usage-based metering pipeline, idempotent Stripe webhook ingestion, and immutable invoice ledger for enterprise seat + compute billing.',
        summary:
          'Event-sourced usage aggregator backed by idempotency keys and a double-entry ledger. Enforces hourly rollup thresholds before Stripe invoice finalization.',
        icon: 'database',
        tags: ['billing', 'stripe', 'ledger'],
        status: 'active',
        createdAt: daysAgo(18),
        updatedAt: hoursAgo(9),
      },
      {
        id: projBeacon,
        workspaceId: wsId,
        name: 'Beacon Mobile Sync',
        description:
          'Offline-first delta sync protocol and conflict resolution strategy for field inspection clients on iOS and Android.',
        summary:
          'Uses hybrid logical clocks (HLC) with field-level last-writer-wins for notes and explicit conflict queues for inspection sign-offs.',
        icon: 'compass',
        tags: ['mobile', 'offline-sync', 'crdt'],
        status: 'active',
        createdAt: daysAgo(11),
        updatedAt: daysAgo(1),
      },
    ],
    sources: [
      {
        id: 'src_atlas_claude_1',
        projectId: projAtlas,
        title: 'Claude Thread: Refresh Token Reuse & Cookie Strategy',
        sourceType: 'claude',
        originalContentRef: 'manual-import/claude-refresh-token-2026-12-08.md',
        fileSizeBytes: 2480,
        processingStatus: 'processed',
        extractedCount: 4,
        importedAt: daysAgo(5),
        lastProcessedAt: daysAgo(5),
        originalContent: `User: We are migrating Atlas from Redis session cookies to JWTs. Mobile needs bearer tokens, web needs XSS protection. How should we structure refresh tokens?

Claude: For hybrid web + mobile clients, separate the transport while unifying the token rotation model:
1. Keep access tokens short-lived (15 minutes) signed with RS256 so downstream microservices verify signatures offline using JWKS.
2. On Web, deliver the refresh token inside an HttpOnly, Secure, SameSite=Lax cookie scoped strictly to /api/auth/refresh so JavaScript cannot read it.
3. On iOS/Android, store the refresh token in the OS Keychain / Keystore and send it explicitly to /api/auth/refresh.
4. Implement strict refresh token family rotation: every refresh mints a new token and invalidates the previous one. If a previously rotated token is replayed, revoke the entire token family immediately and force re-authentication.

User: Agreed on RS256 and 15-minute expiry. Also remember our enterprise SOC2 requirement: audit logs must retain every token revocation event for at least 365 days, and we cannot break existing v1 mobile clients until March 2027.`,
      },
      {
        id: 'src_atlas_md_2',
        projectId: projAtlas,
        title: 'RFC-014: Dual-Validation Rollout & PKCE Spec',
        sourceType: 'markdown',
        originalContentRef: 'docs/rfcs/rfc-014-pkce-rollout.md',
        fileSizeBytes: 1940,
        processingStatus: 'processed',
        extractedCount: 3,
        importedAt: daysAgo(2),
        lastProcessedAt: daysAgo(2),
        originalContent: `# RFC-014: Dual-Validation & PKCE Rollout

## Constraints
- Gateway must accept both legacy Redis session cookies and RS256 JWTs during the 30-day migration window.
- Public SPA and mobile OAuth flows must enforce PKCE (S256) with no embedded client secrets.

## Open Decisions & Ideas
- Should we switch JWT signing from RS256 to EdDSA (Ed25519) in phase 2 to reduce token payload size?
- Assumption: Legacy mobile app v3.4 users will auto-upgrade within 60 days of the forced banner.
- Idea: Add a /api/auth/sessions endpoint so users can inspect and revoke active device families in Settings.`,
      },
      {
        id: 'src_loom_chatgpt_1',
        projectId: projLoom,
        title: 'ChatGPT Architecture Review: Stripe Idempotency & Rollups',
        sourceType: 'chatgpt',
        originalContentRef: 'manual-import/chatgpt-loom-billing.txt',
        fileSizeBytes: 1720,
        processingStatus: 'processed',
        extractedCount: 3,
        importedAt: daysAgo(6),
        lastProcessedAt: daysAgo(6),
        originalContent: `User: Our usage metering workers occasionally deliver duplicate compute events from Kafka. How do we prevent double-charging customers?

ChatGPT: Use a deterministic idempotency key composed of (tenant_id, meter_name, event_uuid) with a unique database constraint on the raw usage ledger. Aggregate metered usage into hourly buckets before syncing invoice line items to Stripe.

User: Good. Also Stripe webhook handlers must verify the Stripe-Signature header with raw request body bytes before JSON parsing, and every ledger adjustment must be append-only (never UPDATE historical rows).`,
      },
      {
        id: 'src_beacon_gemini_1',
        projectId: projBeacon,
        title: 'Gemini Notes: Field Inspection Conflict Resolution',
        sourceType: 'gemini',
        originalContentRef: 'manual-import/gemini-beacon-crdt.md',
        fileSizeBytes: 1460,
        processingStatus: 'processed',
        extractedCount: 2,
        importedAt: daysAgo(3),
        lastProcessedAt: daysAgo(3),
        originalContent: `Gemini Design Summary:
- Field inspectors often work in underground basements with zero cellular connectivity for 4–6 hours.
- Offline queue must persist up to 500 pending inspection mutations locally in SQLite without blocking UI frames.
- Safety sign-off fields must never silently overwrite via Last-Writer-Wins; conflicting sign-offs must enter a supervisor resolution state.`,
      },
    ],
    knowledgeItems: [
      {
        id: 'kn_atlas_1',
        projectId: projAtlas,
        title: 'Access tokens use RS256 with 15-minute TTL',
        content:
          'All Atlas access tokens are stateless JWTs signed with RS256 and expire after 15 minutes. Downstream services verify signatures locally via the cached JWKS endpoint without synchronous auth database lookups.',
        knowledgeType: 'decision',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_atlas_claude_1',
            sourceTitle: 'Claude Thread: Refresh Token Reuse & Cookie Strategy',
            sourceType: 'claude',
            excerpt:
              'Keep access tokens short-lived (15 minutes) signed with RS256 so downstream microservices verify signatures offline using JWKS.',
            timestamp: daysAgo(5),
          },
        ],
        tags: ['jwt', 'rs256', 'tokens'],
        version: 2,
        createdAt: daysAgo(5),
        updatedAt: daysAgo(3),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_atlas_2',
        projectId: projAtlas,
        title: 'Web refresh tokens stored in scoped HttpOnly cookies',
        content:
          'Browser clients receive refresh tokens strictly via HttpOnly, Secure, SameSite=Lax cookies scoped to Path=/api/auth/refresh so client-side JavaScript cannot access refresh credentials.',
        knowledgeType: 'decision',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_atlas_claude_1',
            sourceTitle: 'Claude Thread: Refresh Token Reuse & Cookie Strategy',
            sourceType: 'claude',
            excerpt:
              'On Web, deliver the refresh token inside an HttpOnly, Secure, SameSite=Lax cookie scoped strictly to /api/auth/refresh.',
            timestamp: daysAgo(5),
          },
        ],
        tags: ['cookies', 'xss', 'web'],
        version: 1,
        createdAt: daysAgo(5),
        updatedAt: daysAgo(5),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_atlas_3',
        projectId: projAtlas,
        title: 'Token family revocation on refresh replay',
        content:
          'Each refresh token belongs to a rotation family. Replaying a previously rotated refresh token triggers immediate revocation of the entire token family and forces re-authentication.',
        knowledgeType: 'requirement',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_atlas_claude_1',
            sourceTitle: 'Claude Thread: Refresh Token Reuse & Cookie Strategy',
            sourceType: 'claude',
            excerpt:
              'If a previously rotated token is replayed, revoke the entire token family immediately and force re-authentication.',
            timestamp: daysAgo(5),
          },
        ],
        tags: ['security', 'refresh-rotation'],
        version: 1,
        createdAt: daysAgo(5),
        updatedAt: daysAgo(5),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_atlas_4',
        projectId: projAtlas,
        title: 'SOC2 requires 365-day revocation audit retention',
        content:
          'Every token revocation, family invalidation, and failed refresh replay must be written to an immutable audit log retained for at least 365 days.',
        knowledgeType: 'constraint',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_atlas_claude_1',
            sourceTitle: 'Claude Thread: Refresh Token Reuse & Cookie Strategy',
            sourceType: 'claude',
            excerpt:
              'Enterprise SOC2 requirement: audit logs must retain every token revocation event for at least 365 days.',
            timestamp: daysAgo(5),
          },
        ],
        tags: ['soc2', 'compliance', 'audit'],
        version: 1,
        createdAt: daysAgo(4),
        updatedAt: daysAgo(4),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_atlas_5',
        projectId: projAtlas,
        title: 'Dual-validation gateway support during 30-day rollout',
        content:
          'The API gateway must verify both legacy Redis session cookies and new RS256 JWT bearer tokens concurrently throughout the 30-day migration window without breaking v1 mobile clients.',
        knowledgeType: 'constraint',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_atlas_md_2',
            sourceTitle: 'RFC-014: Dual-Validation Rollout & PKCE Spec',
            sourceType: 'markdown',
            excerpt:
              'Gateway must accept both legacy Redis session cookies and RS256 JWTs during the 30-day migration window.',
            timestamp: daysAgo(2),
          },
        ],
        tags: ['migration', 'gateway'],
        version: 1,
        createdAt: daysAgo(2),
        updatedAt: daysAgo(2),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_atlas_6',
        projectId: projAtlas,
        title: 'Legacy mobile v3.4 upgrade timeline',
        content:
          'Assumes at least 95% of legacy mobile app v3.4 users will upgrade within 60 days of showing the in-app update banner.',
        knowledgeType: 'assumption',
        status: 'active',
        verificationStatus: 'inferred',
        sourceReferences: [
          {
            sourceId: 'src_atlas_md_2',
            sourceTitle: 'RFC-014: Dual-Validation Rollout & PKCE Spec',
            sourceType: 'markdown',
            excerpt:
              'Assumption: Legacy mobile app v3.4 users will auto-upgrade within 60 days of the forced banner.',
            timestamp: daysAgo(2),
          },
        ],
        tags: ['mobile', 'rollout'],
        version: 1,
        createdAt: daysAgo(2),
        updatedAt: daysAgo(2),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_loom_1',
        projectId: projLoom,
        title: 'Deterministic idempotency keys on metered usage events',
        content:
          'All Kafka usage metering events must enforce uniqueness on (tenant_id, meter_name, event_uuid) at the ledger layer to guarantee at-most-once billing.',
        knowledgeType: 'requirement',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_loom_chatgpt_1',
            sourceTitle: 'ChatGPT Architecture Review: Stripe Idempotency & Rollups',
            sourceType: 'chatgpt',
            excerpt:
              'Use a deterministic idempotency key composed of (tenant_id, meter_name, event_uuid) with a unique database constraint.',
            timestamp: daysAgo(6),
          },
        ],
        tags: ['idempotency', 'kafka', 'metering'],
        version: 1,
        createdAt: daysAgo(6),
        updatedAt: daysAgo(6),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_loom_2',
        projectId: projLoom,
        title: 'Append-only immutable billing ledger',
        content:
          'Historical invoice and credit ledger entries are strictly append-only. Corrections must emit compensating credit/debit entries rather than mutating existing rows.',
        knowledgeType: 'constraint',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_loom_chatgpt_1',
            sourceTitle: 'ChatGPT Architecture Review: Stripe Idempotency & Rollups',
            sourceType: 'chatgpt',
            excerpt:
              'Every ledger adjustment must be append-only (never UPDATE historical rows).',
            timestamp: daysAgo(6),
          },
        ],
        tags: ['ledger', 'accounting'],
        version: 1,
        createdAt: daysAgo(6),
        updatedAt: daysAgo(6),
        createdBy: 'Farhan Hilmy',
      },
      {
        id: 'kn_beacon_1',
        projectId: projBeacon,
        title: 'Local SQLite queue capacity for 500 offline mutations',
        content:
          'Mobile clients must buffer at least 500 pending field inspection mutations in local SQLite storage during extended 4–6 hour offline underground sessions.',
        knowledgeType: 'fact',
        status: 'active',
        verificationStatus: 'confirmed',
        sourceReferences: [
          {
            sourceId: 'src_beacon_gemini_1',
            sourceTitle: 'Gemini Notes: Field Inspection Conflict Resolution',
            sourceType: 'gemini',
            excerpt:
              'Offline queue must persist up to 500 pending inspection mutations locally in SQLite without blocking UI frames.',
            timestamp: daysAgo(3),
          },
        ],
        tags: ['sqlite', 'offline'],
        version: 1,
        createdAt: daysAgo(3),
        updatedAt: daysAgo(3),
        createdBy: 'Farhan Hilmy',
      },
    ],
    proposals: [
      {
        id: 'prop_atlas_1',
        projectId: projAtlas,
        sourceId: 'src_atlas_md_2',
        sourceTitle: 'RFC-014: Dual-Validation Rollout & PKCE Spec',
        sourceType: 'markdown',
        proposedTitle: 'Enforce PKCE (S256) on all public OAuth2 clients',
        proposedContent:
          'All public SPA and native mobile OAuth2 authorization code flows must require PKCE with S256 code challenges and prohibit embedded client secrets.',
        knowledgeType: 'requirement',
        proposalType: 'new',
        confidence: 0.94,
        potentialDuplicates: [],
        potentialContradictions: [],
        excerpt:
          'Public SPA and mobile OAuth flows must enforce PKCE (S256) with no embedded client secrets.',
        proposedTags: ['oauth2', 'pkce', 'mobile'],
        proposedBy: 'Weave Extractor',
        reviewStatus: 'pending',
        reviewedAt: null,
        reviewedBy: null,
        createdAt: hoursAgo(5),
      },
      {
        id: 'prop_atlas_2',
        projectId: projAtlas,
        sourceId: 'src_atlas_md_2',
        sourceTitle: 'RFC-014: Dual-Validation Rollout & PKCE Spec',
        sourceType: 'markdown',
        proposedTitle: 'Switch JWT signing algorithm from RS256 to EdDSA',
        proposedContent:
          'Replace RS256 asymmetric JWT signing with EdDSA (Ed25519) in Phase 2 to shrink token headers and accelerate signature verification.',
        knowledgeType: 'question',
        proposalType: 'contradiction',
        confidence: 0.78,
        potentialDuplicates: [],
        potentialContradictions: [
          {
            itemId: 'kn_atlas_1',
            title: 'Access tokens use RS256 with 15-minute TTL',
            reason:
              'Confirmed decision kn_atlas_1 specifies RS256 signing across downstream JWKS verifiers; adopting EdDSA requires dual-key JWKS rotation.',
          },
        ],
        excerpt:
          'Should we switch JWT signing from RS256 to EdDSA (Ed25519) in phase 2 to reduce token payload size?',
        proposedTags: ['jwt', 'cryptography'],
        proposedBy: 'Weave Extractor',
        reviewStatus: 'pending',
        reviewedAt: null,
        reviewedBy: null,
        createdAt: hoursAgo(4),
      },
      {
        id: 'prop_atlas_3',
        projectId: projAtlas,
        sourceId: 'src_atlas_md_2',
        sourceTitle: 'RFC-014: Dual-Validation Rollout & PKCE Spec',
        sourceType: 'markdown',
        proposedTitle: 'Expose user session management endpoint',
        proposedContent:
          'Add GET /api/auth/sessions and DELETE /api/auth/sessions/:familyId so users can view active devices and revoke individual refresh token families.',
        knowledgeType: 'idea',
        proposalType: 'new',
        confidence: 0.87,
        potentialDuplicates: [
          {
            itemId: 'kn_atlas_3',
            title: 'Token family revocation on refresh replay',
            reason:
              'Related to token family management, though user-initiated revocation is a distinct endpoint feature.',
          },
        ],
        potentialContradictions: [],
        excerpt:
          'Idea: Add a /api/auth/sessions endpoint so users can inspect and revoke active device families in Settings.',
        proposedTags: ['api', 'sessions'],
        proposedBy: 'Weave Extractor',
        reviewStatus: 'pending',
        reviewedAt: null,
        reviewedBy: null,
        createdAt: hoursAgo(3),
      },
      {
        id: 'prop_loom_1',
        projectId: projLoom,
        sourceId: 'src_loom_chatgpt_1',
        sourceTitle: 'ChatGPT Architecture Review: Stripe Idempotency & Rollups',
        sourceType: 'chatgpt',
        proposedTitle: 'Verify raw body Stripe-Signature before JSON parsing',
        proposedContent:
          'All incoming Stripe webhook endpoints must validate the Stripe-Signature HMAC against raw unparsed request bytes before any JSON middleware runs.',
        knowledgeType: 'requirement',
        proposalType: 'new',
        confidence: 0.96,
        potentialDuplicates: [],
        potentialContradictions: [],
        excerpt:
          'Stripe webhook handlers must verify the Stripe-Signature header with raw request body bytes before JSON parsing.',
        proposedTags: ['stripe', 'webhooks', 'security'],
        proposedBy: 'Weave Extractor',
        reviewStatus: 'pending',
        reviewedAt: null,
        reviewedBy: null,
        createdAt: hoursAgo(8),
      },
      {
        id: 'prop_beacon_1',
        projectId: projBeacon,
        sourceId: 'src_beacon_gemini_1',
        sourceTitle: 'Gemini Notes: Field Inspection Conflict Resolution',
        sourceType: 'gemini',
        proposedTitle: 'Route safety sign-off conflicts to supervisor queue',
        proposedContent:
          'Safety sign-off fields must never resolve via Last-Writer-Wins; concurrent edits must transition the inspection record to a supervisor review state.',
        knowledgeType: 'constraint',
        proposalType: 'new',
        confidence: 0.92,
        potentialDuplicates: [],
        potentialContradictions: [],
        excerpt:
          'Safety sign-off fields must never silently overwrite via Last-Writer-Wins; conflicting sign-offs must enter a supervisor resolution state.',
        proposedTags: ['conflict-resolution', 'safety'],
        proposedBy: 'Weave Extractor',
        reviewStatus: 'pending',
        reviewedAt: null,
        reviewedBy: null,
        createdAt: daysAgo(1),
      },
    ],
    versions: [
      {
        id: 'ver_atlas_1_v1',
        knowledgeItemId: 'kn_atlas_1',
        projectId: projAtlas,
        versionNumber: 1,
        previousTitle: '',
        newTitle: 'Access tokens use RS256 JWTs',
        previousContent: '',
        newContent:
          'All Atlas access tokens are stateless JWTs signed with RS256 and expire after 30 minutes.',
        previousVerification: null,
        newVerification: 'extracted',
        changeDescription: 'Approved initial extraction from Claude architecture thread',
        actor: 'Farhan Hilmy',
        timestamp: daysAgo(5),
      },
      {
        id: 'ver_atlas_1_v2',
        knowledgeItemId: 'kn_atlas_1',
        projectId: projAtlas,
        versionNumber: 2,
        previousTitle: 'Access tokens use RS256 JWTs',
        newTitle: 'Access tokens use RS256 with 15-minute TTL',
        previousContent:
          'All Atlas access tokens are stateless JWTs signed with RS256 and expire after 30 minutes.',
        newContent:
          'All Atlas access tokens are stateless JWTs signed with RS256 and expire after 15 minutes. Downstream services verify signatures locally via the cached JWKS endpoint without synchronous auth database lookups.',
        previousVerification: 'extracted',
        newVerification: 'confirmed',
        changeDescription:
          'Tightened access token TTL from 30m to 15m and confirmed JWKS offline verification',
        actor: 'Farhan Hilmy',
        timestamp: daysAgo(3),
      },
    ],
    integrations: [
      {
        id: 'int_mcp_primary',
        workspaceId: wsId,
        name: 'Workspace MCP Server',
        clientLabel: 'Model Context Protocol (JSON-RPC 2.0)',
        integrationType: 'mcp',
        connectionStatus: 'disconnected',
        projectPermissions: [
          { projectId: projAtlas, access: 'read_propose' },
          { projectId: projLoom, access: 'read_propose' },
          { projectId: projBeacon, access: 'read' },
        ],
        permissions: ['read_context', 'propose_knowledge', 'read_sources'],
        tokenPrefix: tokMcp.tokenPrefix,
        tokenValue: tokMcp.tokenValue,
        lastActivityAt: null,
        requestCount: 0,
        createdAt: daysAgo(10),
      },
      {
        id: 'int_claude_desktop',
        workspaceId: wsId,
        name: 'Claude Desktop',
        clientLabel: 'Anthropic Claude via MCP',
        integrationType: 'claude',
        connectionStatus: 'disconnected',
        projectPermissions: [
          { projectId: projAtlas, access: 'read_propose' },
          { projectId: projLoom, access: 'read' },
        ],
        permissions: ['read_context', 'propose_knowledge'],
        tokenPrefix: tokClaude.tokenPrefix,
        tokenValue: tokClaude.tokenValue,
        lastActivityAt: null,
        requestCount: 0,
        createdAt: daysAgo(8),
      },
      {
        id: 'int_cursor_ide',
        workspaceId: wsId,
        name: 'Cursor IDE',
        clientLabel: 'Cursor Agent via MCP',
        integrationType: 'cursor',
        connectionStatus: 'disconnected',
        projectPermissions: [
          { projectId: projAtlas, access: 'read_propose' },
          { projectId: projBeacon, access: 'read_propose' },
        ],
        permissions: ['read_context', 'propose_knowledge', 'read_sources'],
        tokenPrefix: tokCursor.tokenPrefix,
        tokenValue: tokCursor.tokenValue,
        lastActivityAt: null,
        requestCount: 0,
        createdAt: daysAgo(6),
      },
      {
        id: 'int_rest_api',
        workspaceId: wsId,
        name: 'REST Context API',
        clientLabel: 'Direct HTTP / Bearer Token',
        integrationType: 'rest_api',
        connectionStatus: 'disconnected',
        projectPermissions: [
          { projectId: projAtlas, access: 'read' },
          { projectId: projLoom, access: 'read' },
          { projectId: projBeacon, access: 'read' },
        ],
        permissions: ['read_context', 'read_sources'],
        tokenPrefix: tokRest.tokenPrefix,
        tokenValue: tokRest.tokenValue,
        lastActivityAt: null,
        requestCount: 0,
        createdAt: daysAgo(5),
      },
    ],
    activities: [
      {
        id: 'act_1',
        workspaceId: wsId,
        projectId: projAtlas,
        projectName: 'Atlas Auth Migration',
        type: 'source_imported',
        actor: 'Farhan Hilmy',
        description: 'Imported RFC-014: Dual-Validation Rollout & PKCE Spec (Markdown)',
        timestamp: daysAgo(2),
      },
      {
        id: 'act_2',
        workspaceId: wsId,
        projectId: projAtlas,
        projectName: 'Atlas Auth Migration',
        type: 'source_processed',
        actor: 'Weave Extractor',
        description: 'Generated 3 knowledge proposals from RFC-014 (1 potential contradiction flagged)',
        timestamp: hoursAgo(5),
      },
      {
        id: 'act_3',
        workspaceId: wsId,
        projectId: projAtlas,
        projectName: 'Atlas Auth Migration',
        type: 'knowledge_updated',
        actor: 'Farhan Hilmy',
        description: 'Updated "Access tokens use RS256 with 15-minute TTL" to v2 (Confirmed)',
        timestamp: daysAgo(3),
      },
      {
        id: 'act_4',
        workspaceId: wsId,
        projectId: projLoom,
        projectName: 'Loom Billing Engine',
        type: 'proposal_approved',
        actor: 'Farhan Hilmy',
        description: 'Approved "Deterministic idempotency keys on metered usage events"',
        timestamp: daysAgo(6),
      },
      {
        id: 'act_5',
        workspaceId: wsId,
        projectId: projBeacon,
        projectName: 'Beacon Mobile Sync',
        type: 'source_imported',
        actor: 'Farhan Hilmy',
        description: 'Imported Gemini Notes: Field Inspection Conflict Resolution',
        timestamp: daysAgo(3),
      },
    ],
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDb(): WeaveDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const seeded = createSeedDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(seeded, null, 2), 'utf-8');
    return seeded;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  return JSON.parse(raw) as WeaveDatabase;
}

export function writeDb(db: WeaveDatabase): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function resetDbToDemo(): WeaveDatabase {
  const seeded = createSeedDatabase();
  writeDb(seeded);
  return seeded;
}
