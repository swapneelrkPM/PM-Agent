'use client';

import { useState, useRef, useEffect } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
import { getModule, type ModuleId } from '@/lib/modules/definitions';
import { validateInput } from '@/lib/guardrails';

// Simple markdown renderer (avoids heavy dependencies)
function renderMarkdown(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // Headers
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // Bold/italic
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Code blocks
    .replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    // Horizontal rule
    .replace(/^---$/gm, '<hr/>')
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)(?!\s*<li>)/g, '<ul>$1</ul>')
    // Ordered lists
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    // Paragraphs (double newline)
    .replace(/\n\n+/g, '</p><p>')
    .replace(/^(?!<[hlu]|<pre|<hr|<li)(.+)$/gm, '<p>$1</p>')
    // Cleanup
    .replace(/<p><\/p>/g, '')
    .replace(/<p>(<h[123]>)/g, '$1')
    .replace(/(<\/h[123]>)<\/p>/g, '$1');
}

interface ModuleViewProps {
  moduleId: ModuleId;
}

export default function ModuleView({ moduleId }: ModuleViewProps) {
  const mod = getModule(moduleId);
  const {
    productIdea,
    outputs,
    completed,
    settings,
    setOutput,
    setCompleted,
  } = useProjectStore();

  const [userInput, setUserInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [showContext, setShowContext] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);

  const existingOutput = outputs[moduleId];
  const isCompleted = completed[moduleId];

  useEffect(() => {
    setStreamedText('');
    setError(null);
    setWarnings([]);
  }, [moduleId]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [streamedText]);

  async function run() {
    if (!productIdea.trim()) {
      setError('Please set a product idea before running modules.');
      return;
    }

    // Validate inputs
    const ideaCheck = validateInput(productIdea, 'Product idea');
    if (!ideaCheck.ok) {
      setError(ideaCheck.error!);
      return;
    }

    if (userInput.trim()) {
      const inputCheck = validateInput(userInput, 'Additional input');
      if (!inputCheck.ok) {
        setError(inputCheck.error!);
        return;
      }
      if (inputCheck.warnings?.length) {
        setWarnings(inputCheck.warnings);
      }
    }

    setError(null);
    setStreaming(true);
    setStreamedText('');

    try {
      const res = await fetch('/api/run-module', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          moduleId,
          productIdea,
          userInput: userInput.trim(),
          previousOutputs: outputs,
          settings,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? `Request failed: ${res.status}`);
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalOutput = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.error) {
              throw new Error(data.error);
            }
            if (data.text) {
              setStreamedText((prev) => prev + data.text);
            }
            if (data.done && data.output) {
              finalOutput = data.output;
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== 'Unexpected token') {
              throw parseErr;
            }
          }
        }
      }

      if (finalOutput) {
        setOutput(moduleId, finalOutput);
        setCompleted(moduleId, true);
        setStreamedText(finalOutput);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setStreaming(false);
    }
  }

  const displayOutput = streamedText || existingOutput || '';
  const contextModules = mod.requires
    .map((id) => ({ id, output: outputs[id], title: getModule(id).title }))
    .filter((m) => m.output);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        maxWidth: 820,
        margin: '0 auto',
        padding: '24px',
        width: '100%',
      }}
    >
      {/* Module header */}
      <div className="fade-in" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          {isCompleted && (
            <span
              style={{
                fontSize: 11,
                padding: '2px 8px',
                background: 'rgba(34, 197, 94, 0.1)',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                borderRadius: 12,
                color: '#22c55e',
                fontWeight: 600,
              }}
            >
              ✓ COMPLETED
            </span>
          )}
          {mod.usesSearch && settings.searchProvider !== 'none' && (
            <span
              style={{
                fontSize: 11,
                padding: '2px 8px',
                background: 'var(--accent-dim)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                color: 'var(--accent-hover)',
                fontWeight: 600,
              }}
            >
              🔍 Web search enabled
            </span>
          )}
        </div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>
          {mod.title}
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: 14, color: 'var(--text-muted)' }}>
          {mod.description}
        </p>
      </div>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div
          style={{
            padding: '10px 14px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            borderRadius: 8,
            color: '#f59e0b',
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          ⚠ {warnings.join(' ')}
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          style={{
            padding: '10px 14px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: 8,
            color: '#f87171',
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      {/* Previous context accordion */}
      {contextModules.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <button
            onClick={() => setShowContext((s) => !s)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: 0,
              marginBottom: showContext ? 10 : 0,
            }}
          >
            <span style={{ display: 'inline-block', transform: showContext ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }}>▶</span>
            {contextModules.length} previous module{contextModules.length > 1 ? 's' : ''} in context
          </button>
          {showContext && (
            <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {contextModules.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: '8px 12px',
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                    fontSize: 12,
                    color: 'var(--text-muted)',
                  }}
                >
                  <strong style={{ color: 'var(--text)' }}>{m.title}</strong>
                  {' — '}
                  {m.output.slice(0, 80)}...
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Input area */}
      <div style={{ marginBottom: 16 }}>
        <label
          style={{
            display: 'block',
            fontSize: 12,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: 'var(--text-muted)',
            marginBottom: 8,
          }}
        >
          {mod.inputLabel}
        </label>
        <textarea
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          placeholder={mod.inputPlaceholder}
          disabled={streaming}
          rows={3}
          style={{
            width: '100%',
            padding: '12px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            color: 'var(--text)',
            fontSize: 14,
            resize: 'vertical',
            outline: 'none',
            fontFamily: 'inherit',
            lineHeight: 1.5,
          }}
        />
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, textAlign: 'right' }}>
          {userInput.length}/3000
        </div>
      </div>

      {/* Run button */}
      <button
        onClick={run}
        disabled={streaming}
        style={{
          padding: '12px 24px',
          background: streaming ? 'var(--surface-2)' : 'var(--accent)',
          color: streaming ? 'var(--text-muted)' : 'white',
          border: 'none',
          borderRadius: 8,
          fontSize: 14,
          fontWeight: 600,
          cursor: streaming ? 'not-allowed' : 'pointer',
          marginBottom: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: 'fit-content',
          transition: 'background 0.2s',
        }}
      >
        {streaming ? (
          <>
            <span
              style={{
                display: 'inline-block',
                width: 12,
                height: 12,
                borderRadius: '50%',
                border: '2px solid var(--text-muted)',
                borderTopColor: 'var(--accent)',
                animation: 'spin 0.8s linear infinite',
              }}
            />
            Generating...
          </>
        ) : (
          <>⚡ {isCompleted ? 'Re-run Module' : 'Run Module'}</>
        )}
      </button>

      {/* Output area */}
      {displayOutput && (
        <div
          ref={outputRef}
          className="fade-in"
          style={{
            flex: 1,
            overflowY: 'auto',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: '20px 24px',
          }}
        >
          <div
            className={`prose-output${streaming ? ' streaming-cursor' : ''}`}
            dangerouslySetInnerHTML={{ __html: renderMarkdown(displayOutput) }}
          />
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
