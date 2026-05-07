import type { Settings } from '@/store/useProjectStore';

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface LLMStreamRequest {
  systemPrompt: string;
  userPrompt: string;
  settings: Settings;
}

// Returns a ReadableStream of text chunks
export async function streamLLM(req: LLMStreamRequest): Promise<ReadableStream<string>> {
  const { provider } = req.settings;

  switch (provider) {
    case 'anthropic':
      return streamAnthropic(req);
    case 'openai':
      return streamOpenAI(req);
    case 'gemini':
      return streamGemini(req);
    case 'huggingface':
      return streamHuggingFace(req);
    case 'ollama':
      return streamOllama(req);
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

// For non-streaming requests (viability check)
export async function callLLM(req: LLMStreamRequest): Promise<string> {
  const chunks: string[] = [];
  const stream = await streamLLM(req);
  const reader = stream.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  return chunks.join('');
}

// ── Anthropic ────────────────────────────────────────────────────────────────

async function streamAnthropic(req: LLMStreamRequest): Promise<ReadableStream<string>> {
  const apiKey = req.settings.apiKey || process.env.ANTHROPIC_API_KEY || '';
  if (!apiKey) throw new Error('Anthropic API key is required.');

  const body = {
    model: req.settings.model || 'claude-haiku-4-5-20251001',
    max_tokens: 4096,
    stream: true,
    system: req.systemPrompt,
    messages: [{ role: 'user', content: req.userPrompt }],
  };

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic API error ${response.status}: ${err}`);
  }

  return parseSSEStream(response.body!, (data) => {
    if (data.type === 'content_block_delta' && data.delta?.type === 'text_delta') {
      return data.delta.text as string;
    }
    return null;
  });
}

// ── OpenAI ───────────────────────────────────────────────────────────────────

async function streamOpenAI(req: LLMStreamRequest): Promise<ReadableStream<string>> {
  const apiKey = req.settings.apiKey || process.env.OPENAI_API_KEY || '';
  if (!apiKey) throw new Error('OpenAI API key is required.');

  const body = {
    model: req.settings.model || 'gpt-4o-mini',
    max_tokens: 4096,
    stream: true,
    messages: [
      { role: 'system', content: req.systemPrompt },
      { role: 'user', content: req.userPrompt },
    ],
  };

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${err}`);
  }

  return parseSSEStream(response.body!, (data) => {
    if (data === '[DONE]') return null;
    const content = data?.choices?.[0]?.delta?.content;
    return typeof content === 'string' ? content : null;
  });
}

// ── Google Gemini ────────────────────────────────────────────────────────────

async function streamGemini(req: LLMStreamRequest): Promise<ReadableStream<string>> {
  const apiKey = req.settings.apiKey || process.env.GEMINI_API_KEY || '';
  if (!apiKey) throw new Error('Google Gemini API key is required.');

  const model = req.settings.model || 'gemini-1.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

  const body = {
    systemInstruction: { parts: [{ text: req.systemPrompt }] },
    contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
    generationConfig: { maxOutputTokens: 4096 },
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${err}`);
  }

  return parseSSEStream(response.body!, (data) => {
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === 'string' ? text : null;
  });
}

// ── Hugging Face ─────────────────────────────────────────────────────────────

async function streamHuggingFace(req: LLMStreamRequest): Promise<ReadableStream<string>> {
  const apiKey = req.settings.apiKey || process.env.HUGGINGFACE_API_KEY || '';
  if (!apiKey) throw new Error('Hugging Face API key is required.');

  const model = req.settings.model || 'mistralai/Mistral-7B-Instruct-v0.3';
  const url = `https://api-inference.huggingface.co/models/${model}/v1/chat/completions`;

  const body = {
    model,
    messages: [
      { role: 'system', content: req.systemPrompt },
      { role: 'user', content: req.userPrompt },
    ],
    max_tokens: 2048,
    stream: true,
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Hugging Face API error ${response.status}: ${err}`);
  }

  return parseSSEStream(response.body!, (data) => {
    if (data === '[DONE]') return null;
    const content = data?.choices?.[0]?.delta?.content;
    return typeof content === 'string' ? content : null;
  });
}

// ── Ollama ───────────────────────────────────────────────────────────────────

async function streamOllama(req: LLMStreamRequest): Promise<ReadableStream<string>> {
  // G-Ollama: Enforce localhost binding — Ollama should never call external hosts
  const endpoint = req.settings.ollamaEndpoint || 'http://localhost:11434';
  const url = new URL(endpoint);
  if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname)) {
    throw new Error('Ollama endpoint must be localhost for security reasons.');
  }

  const model = req.settings.model || 'llama3.2';
  const apiUrl = `${endpoint}/api/chat`;

  const body = {
    model,
    messages: [
      { role: 'system', content: req.systemPrompt },
      { role: 'user', content: req.userPrompt },
    ],
    stream: true,
  };

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Ollama error ${response.status}: ${err}. Is Ollama running?`);
  }

  // Ollama streams newline-delimited JSON (not SSE)
  return new ReadableStream<string>({
    async start(controller) {
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const json = JSON.parse(line);
              const content = json?.message?.content;
              if (typeof content === 'string' && content) {
                controller.enqueue(content);
              }
              if (json?.done) {
                controller.close();
                return;
              }
            } catch {
              // Skip malformed lines
            }
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
}

// ── SSE Parser helper ────────────────────────────────────────────────────────

function parseSSEStream(
  body: ReadableStream<Uint8Array>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  extract: (data: any) => string | null,
): ReadableStream<string> {
  return new ReadableStream<string>({
    async start(controller) {
      const reader = body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const raw = line.slice(6).trim();
            if (!raw || raw === '[DONE]') continue;
            try {
              const parsed = JSON.parse(raw);
              const text = extract(parsed);
              if (text) controller.enqueue(text);
            } catch {
              // Try passing the raw string (some providers send non-JSON data lines)
              const text = extract(raw);
              if (text) controller.enqueue(text);
            }
          }
        }
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
}
