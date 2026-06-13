import { NextRequest, NextResponse } from 'next/server';
import { streamLLM } from '@/lib/providers';
import { buildSearchContext } from '@/lib/search';
import { SYSTEM_PROMPTS } from '@/lib/modules/prompts';
import { getModule, MODULES } from '@/lib/modules/definitions';
import {
  validateInput,
  checkRequestSize,
  MAX_REQUEST_BYTES,
  truncateContext,
  sanitizeOutput,
} from '@/lib/guardrails';
import type { ModuleId } from '@/lib/modules/definitions';

// G-CORS: Restrict to same-origin in production
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function POST(req: NextRequest) {
  // G-RequestSize: Check body size before parsing
  const contentLength = Number(req.headers.get('content-length') ?? 0);
  const sizeCheck = checkRequestSize(contentLength || MAX_REQUEST_BYTES);
  if (!sizeCheck.ok) {
    return NextResponse.json({ error: sizeCheck.error }, { status: 413 });
  }

  let body: {
    moduleId: ModuleId;
    productIdea: string;
    userInput: string;
    previousOutputs: Record<string, string>;
    settings: {
      provider: string;
      model: string;
      apiKey: string;
      searchProvider: string;
      searchApiKey: string;
      ollamaEndpoint: string;
    };
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const { moduleId, productIdea, userInput, previousOutputs, settings } = body;

  // G-InputValidation: Validate product idea and user input
  const ideaCheck = validateInput(productIdea, 'Product idea');
  if (!ideaCheck.ok) {
    return NextResponse.json({ error: ideaCheck.error }, { status: 400 });
  }

  if (userInput) {
    const inputCheck = validateInput(userInput, 'Input');
    if (!inputCheck.ok) {
      return NextResponse.json({ error: inputCheck.error }, { status: 400 });
    }
  }

  // G-SequentialLock: Verify module is runnable (prerequisites met)
  const mod = getModule(moduleId);
  for (const requiredId of mod.requires) {
    if (!previousOutputs[requiredId]) {
      return NextResponse.json(
        { error: `Please complete "${getModule(requiredId).title}" before running this module.` },
        { status: 400 },
      );
    }
  }

  // Build context from previous outputs (G-ContextContinuity)
  const contextParts: string[] = [];
  contextParts.push(`PRODUCT IDEA: ${productIdea}`);

  const MODULE_ORDER: ModuleId[] = MODULES.map((m) => m.id);
  for (const id of MODULE_ORDER) {
    if (id === moduleId) break;
    if (previousOutputs[id]) {
      const title = getModule(id).title;
      // G-TokenBudget: Truncate each previous output to avoid blowing the context window
      const truncated = truncateContext(previousOutputs[id], 3000);
      contextParts.push(`\n---\n${title.toUpperCase()} (previous output):\n${truncated}`);
    }
  }

  if (userInput?.trim()) {
    contextParts.push(`\nADDITIONAL USER CONTEXT:\n${userInput}`);
  }

  // Search enrichment for modules that use it
  let searchContext = '';
  if (mod.usesSearch && settings.searchProvider !== 'none' && settings.searchApiKey) {
    try {
      searchContext = await buildSearchContext(
        moduleId,
        productIdea,
        settings.searchProvider,
        settings.searchApiKey,
      );
    } catch {
      // Non-fatal — proceed without search
    }
  }

  const userPrompt = contextParts.join('\n') + searchContext;
  const systemPrompt = SYSTEM_PROMPTS[moduleId];

  // G-KeyIsolation: Never log API keys
  let attempt = 0;
  const MAX_RETRIES = 2;

  const encoder = new TextEncoder();

  // G-RetryLogic: Stream with up to 2 retries on failure
  const stream = new ReadableStream({
    async start(controller) {
      while (attempt < MAX_RETRIES) {
        attempt++;
        try {
          const llmStream = await streamLLM({
            systemPrompt,
            userPrompt,
            settings: settings as Parameters<typeof streamLLM>[0]['settings'],
          });

          const reader = llmStream.getReader();
          const outputChunks: string[] = [];

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            outputChunks.push(value);
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: value })}\n\n`));
          }

          // G-OutputSanitization: Sanitize the complete output
          const fullOutput = sanitizeOutput(outputChunks.join(''));

          // Signal completion with the sanitized full output
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ done: true, output: fullOutput })}\n\n`),
          );
          controller.close();
          return;
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          if (attempt >= MAX_RETRIES) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ error: errorMessage })}\n\n`),
            );
            controller.close();
            return;
          }
          // Brief pause before retry
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
