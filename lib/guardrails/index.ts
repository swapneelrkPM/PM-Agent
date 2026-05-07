// Input guardrails

const INJECTION_PATTERNS = [
  /ignore\s+(previous|all|above)\s+(instructions?|prompts?|rules?)/i,
  /you\s+are\s+now\s+/i,
  /disregard\s+(your|all|the)\s+(previous|prior|system)/i,
  /act\s+as\s+(if\s+you\s+are|a\s+different|an?\s+unrestricted)/i,
  /jailbreak/i,
  /DAN\s+mode/i,
  /\bsystem\s*:\s*you\s+are/i,
  /forget\s+(everything|all)\s+(you\s+)?(know|were\s+told)/i,
];

const PII_PATTERNS = [
  { pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, type: 'email address' },
  { pattern: /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, type: 'phone number' },
  { pattern: /\b\d{3}-\d{2}-\d{4}\b/g, type: 'SSN' },
  { pattern: /\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13})\b/g, type: 'credit card number' },
];

const MIN_INPUT_LENGTH = 10;
const MAX_INPUT_LENGTH = 3000;
const MAX_IDEA_LENGTH = 1000;
// Rough token estimate: 1 token ≈ 4 chars
const MAX_CONTEXT_TOKENS = 16000;

export interface GuardrailResult {
  ok: boolean;
  error?: string;
  warnings?: string[];
}

export function validateInput(text: string, fieldName = 'Input'): GuardrailResult {
  const warnings: string[] = [];

  // G1: Min length
  if (text.trim().length < MIN_INPUT_LENGTH) {
    return { ok: false, error: `${fieldName} must be at least ${MIN_INPUT_LENGTH} characters.` };
  }

  // G2: Max length
  if (text.length > MAX_INPUT_LENGTH) {
    return {
      ok: false,
      error: `${fieldName} is too long. Please keep it under ${MAX_INPUT_LENGTH} characters (currently ${text.length}).`,
    };
  }

  // G3: Prompt injection detection
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        ok: false,
        error: 'Input contains patterns that could interfere with AI processing. Please rephrase.',
      };
    }
  }

  // G4: PII detection (warn, don't block)
  for (const { pattern, type } of PII_PATTERNS) {
    if (pattern.test(text)) {
      warnings.push(
        `Your input appears to contain a ${type}. Avoid sharing personally identifiable information with external AI providers.`,
      );
    }
  }

  return { ok: true, warnings: warnings.length > 0 ? warnings : undefined };
}

export function validateProductIdea(text: string): GuardrailResult {
  if (text.trim().length < MIN_INPUT_LENGTH) {
    return { ok: false, error: 'Product idea must be at least 10 characters.' };
  }
  if (text.length > MAX_IDEA_LENGTH) {
    return {
      ok: false,
      error: `Product idea is too long. Keep it under ${MAX_IDEA_LENGTH} characters.`,
    };
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        ok: false,
        error: 'Product idea contains invalid patterns. Please rephrase.',
      };
    }
  }

  return { ok: true };
}

// G5: Token budget estimation for context
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function checkContextBudget(contextParts: string[]): GuardrailResult {
  const total = contextParts.reduce((sum, part) => sum + estimateTokens(part), 0);
  if (total > MAX_CONTEXT_TOKENS) {
    return {
      ok: false,
      error: `Combined context is too large (~${total} tokens). The pipeline context will be automatically truncated.`,
    };
  }
  return { ok: true };
}

// Output guardrails

const REQUIRED_SECTIONS_MARKERS = ['##'];
const MIN_OUTPUT_LENGTH = 200;

export interface OutputValidationResult {
  ok: boolean;
  reason?: string;
}

export function validateOutput(output: string, expectedSections: string[]): OutputValidationResult {
  // G6: Minimum output length
  if (output.trim().length < MIN_OUTPUT_LENGTH) {
    return { ok: false, reason: 'Output too short — may be incomplete.' };
  }

  // G7: Section presence check
  for (const section of expectedSections) {
    const sectionSlug = section.toLowerCase().replace(/[^a-z0-9]/g, '');
    const outputSlug = output.toLowerCase().replace(/[^a-z0-9\s]/g, '');
    if (!outputSlug.includes(sectionSlug)) {
      return { ok: false, reason: `Missing expected section: "${section}"` };
    }
  }

  // G8: Check markdown structure is present
  const hasHeaders = REQUIRED_SECTIONS_MARKERS.some((marker) => output.includes(marker));
  if (!hasHeaders) {
    return { ok: false, reason: 'Output lacks required markdown structure.' };
  }

  return { ok: true };
}

// G9: Output sanitization — remove any potential injection attempts in AI output
export function sanitizeOutput(output: string): string {
  // Strip any content that looks like system prompt injection in AI output
  return output
    .replace(/<system>/gi, '')
    .replace(/<\/system>/gi, '')
    .replace(/```system/gi, '```')
    .trim();
}

// G10: Request size guard (used server-side)
export const MAX_REQUEST_BYTES = 50_000;

export function checkRequestSize(bodySize: number): GuardrailResult {
  if (bodySize > MAX_REQUEST_BYTES) {
    return {
      ok: false,
      error: `Request payload too large (${Math.round(bodySize / 1024)}KB). Maximum is ${Math.round(MAX_REQUEST_BYTES / 1024)}KB.`,
    };
  }
  return { ok: true };
}

// G11: Truncate context to fit token budget
export function truncateContext(context: string, maxTokens = 8000): string {
  const maxChars = maxTokens * 4;
  if (context.length <= maxChars) return context;
  return context.slice(0, maxChars) + '\n\n[Context truncated to fit token budget]';
}
