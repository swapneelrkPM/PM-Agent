import { NextRequest, NextResponse } from 'next/server';
import { callLLM } from '@/lib/providers';
import { validateInput } from '@/lib/guardrails';

const VIABILITY_SYSTEM_PROMPT = `You are an expert product validation analyst. Your task is to analyze the problem validation output provided and return a JSON viability score.

You MUST respond with ONLY valid JSON in this exact format:
{
  "overallScore": <number 0-100>,
  "painSeverity": <number 0-100>,
  "marketFit": <number 0-100>,
  "willingnessToPay": <number 0-100>,
  "solutionGap": <number 0-100>,
  "recommendation": "<STRONGLY PROCEED | PROCEED WITH CAUTION | DO NOT PROCEED>",
  "rationale": "<2-3 sentence summary of the key deciding factors>"
}

Scoring criteria:
- 80–100: Strong signal, move forward aggressively
- 60–79: Moderate signal, proceed with validating assumptions
- 40–59: Weak signal, significant unknowns remain
- 0–39: Insufficient signal, do not invest further

Be honest and critical. Do not inflate scores.`;

export async function POST(req: NextRequest) {
  let body: {
    problemValidationOutput: string;
    productIdea: string;
    settings: {
      provider: string;
      model: string;
      apiKey: string;
      ollamaEndpoint: string;
      searchProvider: string;
      searchApiKey: string;
    };
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const { problemValidationOutput, productIdea, settings } = body;

  const check = validateInput(problemValidationOutput, 'Problem validation output');
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const userPrompt = `PRODUCT IDEA: ${productIdea}\n\nPROBLEM VALIDATION OUTPUT:\n${problemValidationOutput}\n\nAnalyze this and return the viability JSON.`;

  try {
    const raw = await callLLM({
      systemPrompt: VIABILITY_SYSTEM_PROMPT,
      userPrompt,
      settings: settings as Parameters<typeof callLLM>[0]['settings'],
    });

    // Extract JSON from response (model may wrap it in markdown)
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Could not parse viability scores from model response.' }, { status: 500 });
    }

    const scores = JSON.parse(jsonMatch[0]);

    // Validate required fields
    const required = ['overallScore', 'painSeverity', 'marketFit', 'willingnessToPay', 'solutionGap', 'recommendation', 'rationale'];
    for (const field of required) {
      if (!(field in scores)) {
        return NextResponse.json({ error: `Missing field: ${field}` }, { status: 500 });
      }
    }

    return NextResponse.json(scores);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
