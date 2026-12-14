import { GoogleGenAI, Type } from '@google/genai';
import type { KnowledgeItem, KnowledgeType, Source } from '../src/types';

export interface ExtractedProposalCandidate {
  proposedTitle: string;
  proposedContent: string;
  knowledgeType: KnowledgeType;
  proposalType: 'new' | 'update' | 'contradiction';
  confidence: number;
  excerpt: string;
  proposedTags: string[];
  duplicateItemId?: string;
  duplicateReason?: string;
  contradictsItemId?: string;
  contradictionReason?: string;
}

const VALID_KNOWLEDGE_TYPES = new Set<KnowledgeType>([
  'fact',
  'decision',
  'requirement',
  'assumption',
  'constraint',
  'idea',
  'question',
]);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add a valid Gemini API key in Settings > Secrets to run AI knowledge extraction.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function extractProposalsFromSource(
  source: Source,
  existingItems: KnowledgeItem[]
): Promise<ExtractedProposalCandidate[]> {
  const ai = getGeminiClient();

  const existingSummary =
    existingItems.length === 0
      ? 'No existing confirmed knowledge items in this project yet.'
      : existingItems
          .filter((i) => i.status === 'active')
          .slice(0, 40)
          .map(
            (i) =>
              `- [${i.id}] (${i.knowledgeType}, ${i.verificationStatus}) "${i.title}": ${i.content}`
          )
          .join('\n');

  const prompt = `Analyze the following project source and extract structured project knowledge proposals.

Source Title: ${source.title}
Source Type: ${source.sourceType}

Existing Project Knowledge Items (check for potential duplicates or contradictions):
${existingSummary}

Source Content:
"""
${source.originalContent.slice(0, 24000)}
"""

Instructions:
1. Extract 2 to 8 distinct, high-signal project knowledge items (facts, decisions, requirements, assumptions, constraints, ideas, or open questions).
2. Keep each proposedTitle concise (5-12 words) and proposedContent self-contained and clear (1-3 sentences).
3. Include a verbatim short excerpt from the source content that supports each item.
4. Compare each item against Existing Project Knowledge Items:
   - If it closely overlaps an existing item ID, set duplicateItemId and duplicateReason.
   - If it conflicts with or proposes changing an existing item ID, set contradictsItemId, contradictionReason, and proposalType = "contradiction".
5. Assign a realistic confidence score between 0.55 and 0.99 based on how explicit the statement is in the source.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are the Weave Knowledge Extraction engine. You extract strictly grounded, traceable project knowledge proposals from raw conversations and documents without fabricating details.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            proposedTitle: { type: Type.STRING },
            proposedContent: { type: Type.STRING },
            knowledgeType: {
              type: Type.STRING,
              description:
                'One of: fact, decision, requirement, assumption, constraint, idea, question',
            },
            proposalType: {
              type: Type.STRING,
              description: 'One of: new, update, contradiction',
            },
            confidence: { type: Type.NUMBER },
            excerpt: { type: Type.STRING },
            proposedTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            duplicateItemId: { type: Type.STRING },
            duplicateReason: { type: Type.STRING },
            contradictsItemId: { type: Type.STRING },
            contradictionReason: { type: Type.STRING },
          },
          required: [
            'proposedTitle',
            'proposedContent',
            'knowledgeType',
            'proposalType',
            'confidence',
            'excerpt',
            'proposedTags',
          ],
        },
      },
    },
  });

  const rawText = (response.text ?? '[]').trim();
  const parsed = JSON.parse(rawText) as Array<Partial<ExtractedProposalCandidate>>;

  if (!Array.isArray(parsed)) {
    throw new Error('Model returned an unexpected format during extraction.');
  }

  return parsed
    .filter((item) => item.proposedTitle && item.proposedContent)
    .map((item) => {
      const kType = String(item.knowledgeType ?? 'fact').toLowerCase() as KnowledgeType;
      const pType =
        item.proposalType === 'contradiction' || item.proposalType === 'update'
          ? item.proposalType
          : 'new';
      const rawConf = typeof item.confidence === 'number' ? item.confidence : 0.82;
      const clampedConf = Math.min(0.99, Math.max(0.5, rawConf));

      return {
        proposedTitle: String(item.proposedTitle).trim(),
        proposedContent: String(item.proposedContent).trim(),
        knowledgeType: VALID_KNOWLEDGE_TYPES.has(kType) ? kType : 'fact',
        proposalType: pType,
        confidence: Number(clampedConf.toFixed(2)),
        excerpt: String(item.excerpt ?? '').trim() || source.title,
        proposedTags: Array.isArray(item.proposedTags)
          ? item.proposedTags
              .map((t) => String(t).toLowerCase().trim())
              .filter(Boolean)
              .slice(0, 5)
          : [],
        duplicateItemId: item.duplicateItemId ? String(item.duplicateItemId).trim() : undefined,
        duplicateReason: item.duplicateReason ? String(item.duplicateReason).trim() : undefined,
        contradictsItemId: item.contradictsItemId
          ? String(item.contradictsItemId).trim()
          : undefined,
        contradictionReason: item.contradictionReason
          ? String(item.contradictionReason).trim()
          : undefined,
      };
    });
}
