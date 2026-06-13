'use client';

import { useState, useEffect, useRef } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
import { type Provider, type SearchProvider, defaultModelForProvider } from '@/store/useProjectStore';

const PROVIDERS: { value: Provider; label: string; hint: string }[] = [
  { value: 'anthropic', label: 'Anthropic Claude', hint: 'Best quality. Requires API key.' },
  { value: 'openai', label: 'OpenAI', hint: 'GPT models. Requires API key.' },
  { value: 'gemini', label: 'Google Gemini', hint: 'Free tier available.' },
  { value: 'huggingface', label: 'Hugging Face', hint: 'Free inference API.' },
  { value: 'ollama', label: 'Ollama (Local)', hint: 'Fully local. No API key.' },
];

const DEFAULT_MODELS: Record<Provider, string[]> = {
  anthropic: ['claude-haiku-4-5-20251001', 'claude-sonnet-4-6', 'claude-opus-4-7'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo'],
  gemini: ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash'],
  huggingface: [
    'mistralai/Mistral-7B-Instruct-v0.3',
    'meta-llama/Meta-Llama-3-8B-Instruct',
    'HuggingFaceH4/zephyr-7b-beta',
  ],
  ollama: ['llama3.2', 'llama3.1', 'mistral', 'phi3', 'gemma2'],
};

const SEARCH_PROVIDERS: { value: SearchProvider; label: string }[] = [
  { value: 'none', label: 'None (LLM knowledge only)' },
  { value: 'tavily', label: 'Tavily (1000 req/month free)' },
  { value: 'brave', label: 'Brave Search (2000 req/month free)' },
];

interface SettingsModalProps {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: SettingsModalProps) {
  const { settings, updateSettings } = useProjectStore();
  const [local, setLocal] = useState({ ...settings });
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function handleProviderChange(provider: Provider) {
    setLocal((prev) => ({
      ...prev,
      provider,
      model: defaultModelForProvider(provider),
      apiKey: '',
    }));
  }

  function save() {
    updateSettings(local);
    onClose();
  }

  const needsApiKey = local.provider !== 'ollama';
  const needsOllamaEndpoint = local.provider === 'ollama';

  return (
    <div
      ref={overlayRef}
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        className="fade-in"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 14,
          width: '100%',
          maxWidth: 520,
          maxHeight: '90vh',
          overflow: 'auto',
          padding: '28px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>⚙️ Settings</h2>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 20, lineHeight: 1 }}
          >
            ×
          </button>
        </div>

        {/* LLM Provider */}
        <section style={{ marginBottom: 24 }}>
          <label style={labelStyle}>LLM Provider</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PROVIDERS.map((p) => (
              <button
                key={p.value}
                onClick={() => handleProviderChange(p.value)}
                style={{
                  padding: '10px 14px',
                  background: local.provider === p.value ? 'var(--accent-dim)' : 'var(--surface-2)',
                  border: `1px solid ${local.provider === p.value ? 'var(--accent)' : 'var(--border)'}`,
                  borderRadius: 8,
                  color: 'var(--text)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontWeight: 500, fontSize: 14 }}>{p.label}</span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.hint}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Model */}
        <section style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Model</label>
          <select
            value={local.model}
            onChange={(e) => setLocal((p) => ({ ...p, model: e.target.value }))}
            style={selectStyle}
          >
            {DEFAULT_MODELS[local.provider].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <p style={hintStyle}>Or type a custom model ID in the field below.</p>
          <input
            type="text"
            placeholder="Custom model ID (optional)"
            value={local.model}
            onChange={(e) => setLocal((p) => ({ ...p, model: e.target.value }))}
            style={inputStyle}
          />
        </section>

        {/* API Key */}
        {needsApiKey && (
          <section style={{ marginBottom: 20 }}>
            <label style={labelStyle}>API Key</label>
            <input
              type="password"
              placeholder={`Enter your ${PROVIDERS.find(p => p.value === local.provider)?.label} API key`}
              value={local.apiKey}
              onChange={(e) => setLocal((p) => ({ ...p, apiKey: e.target.value }))}
              style={inputStyle}
              autoComplete="off"
            />
            <p style={hintStyle}>
              Stored only in your browser (localStorage). Never sent to PM Agent servers.
            </p>
          </section>
        )}

        {/* Ollama endpoint */}
        {needsOllamaEndpoint && (
          <section style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Ollama Endpoint</label>
            <input
              type="text"
              placeholder="http://localhost:11434"
              value={local.ollamaEndpoint}
              onChange={(e) => setLocal((p) => ({ ...p, ollamaEndpoint: e.target.value }))}
              style={inputStyle}
            />
            <p style={hintStyle}>Must be localhost. Run `ollama serve` to start.</p>
          </section>
        )}

        {/* Divider */}
        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '20px 0' }} />

        {/* Search Provider */}
        <section style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Web Search (optional)</label>
          <select
            value={local.searchProvider}
            onChange={(e) =>
              setLocal((p) => ({ ...p, searchProvider: e.target.value as SearchProvider, searchApiKey: '' }))
            }
            style={selectStyle}
          >
            {SEARCH_PROVIDERS.map((sp) => (
              <option key={sp.value} value={sp.value}>{sp.label}</option>
            ))}
          </select>
        </section>

        {local.searchProvider !== 'none' && (
          <section style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Search API Key</label>
            <input
              type="password"
              placeholder={`Enter your ${local.searchProvider === 'tavily' ? 'Tavily' : 'Brave Search'} API key`}
              value={local.searchApiKey}
              onChange={(e) => setLocal((p) => ({ ...p, searchApiKey: e.target.value }))}
              style={inputStyle}
              autoComplete="off"
            />
          </section>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
          <button
            onClick={save}
            style={{
              flex: 1,
              padding: '12px',
              background: 'var(--accent)',
              color: 'white',
              border: 'none',
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Save Settings
          </button>
          <button
            onClick={onClose}
            style={{
              padding: '12px 20px',
              background: 'var(--surface-2)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'var(--text-muted)',
  marginBottom: 8,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  background: 'var(--surface-2)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
  fontSize: 14,
  outline: 'none',
  marginTop: 6,
};

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  background: 'var(--surface-2)',
  border: '1px solid var(--border)',
  borderRadius: 8,
  color: 'var(--text)',
  fontSize: 14,
  outline: 'none',
};

const hintStyle: React.CSSProperties = {
  margin: '6px 0 0',
  fontSize: 12,
  color: 'var(--text-muted)',
};
