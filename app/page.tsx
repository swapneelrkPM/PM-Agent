'use client';

import { useState } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
import { isUnlocked, type ModuleId, MODULES } from '@/lib/modules/definitions';
import { validateProductIdea } from '@/lib/guardrails';
import Sidebar from '@/components/Sidebar';
import ModuleView from '@/components/ModuleView';
import GateScreen from '@/components/GateScreen';
import SettingsModal from '@/components/SettingsModal';

export default function Home() {
  const {
    productIdea,
    setProductIdea,
    activeModule,
    setActiveModule,
    completed,
    gateApproved,
    setGateApproved,
    resetProject,
    settings,
  } = useProjectStore();

  const [showSettings, setShowSettings] = useState(false);
  const [ideaInput, setIdeaInput] = useState(productIdea);
  const [ideaError, setIdeaError] = useState<string | null>(null);
  const [ideaSet, setIdeaSet] = useState(!!productIdea);

  function handleSetIdea() {
    const check = validateProductIdea(ideaInput.trim());
    if (!check.ok) {
      setIdeaError(check.error!);
      return;
    }
    setIdeaError(null);
    setProductIdea(ideaInput.trim());
    setIdeaSet(true);
  }

  function handleModuleSelect(moduleId: ModuleId) {
    // G-SequentialLock: Enforce unlock state before activating
    if (!isUnlocked(moduleId, completed, gateApproved)) return;
    setActiveModule(moduleId);
  }

  function handleGateApprove() {
    setGateApproved(true);
    // Auto-select first post-gate module
    setActiveModule('prd');
  }

  function handleReset() {
    if (confirm('Reset all module outputs? Your settings will be preserved.')) {
      resetProject();
      setIdeaInput('');
      setIdeaSet(false);
      setActiveModule(null);
    }
  }

  // Determine what to show in the main panel
  const showGate =
    completed['problem-validation'] && !gateApproved && activeModule !== 'market-research' &&
    activeModule !== 'competitive-analysis' && activeModule !== 'user-personas' && activeModule !== 'problem-validation';

  const showGateOnly =
    completed['problem-validation'] && !gateApproved &&
    (activeModule === null || !['market-research', 'competitive-analysis', 'user-personas', 'problem-validation'].includes(activeModule));

  const providerLabel =
    settings.provider.charAt(0).toUpperCase() + settings.provider.slice(1).replace('-', ' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {/* Top bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          height: 56,
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          flexShrink: 0,
          zIndex: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 20 }}>⚡</span>
          <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--text)' }}>PM Agent</span>
          <span
            style={{
              fontSize: 11,
              padding: '2px 8px',
              background: 'var(--accent-dim)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              color: 'var(--accent-hover)',
            }}
          >
            AI-Powered PM
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Provider pill */}
          <span
            style={{
              fontSize: 12,
              padding: '4px 10px',
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              color: 'var(--text-muted)',
            }}
          >
            {providerLabel} · {settings.model.split('/').pop()}
          </span>

          <button
            onClick={() => setShowSettings(true)}
            style={{
              padding: '6px 14px',
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              color: 'var(--text)',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            ⚙️ Settings
          </button>

          {ideaSet && (
            <button
              onClick={handleReset}
              style={{
                padding: '6px 14px',
                background: 'transparent',
                border: '1px solid var(--border)',
                borderRadius: 8,
                color: 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              Reset
            </button>
          )}
        </div>
      </header>

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sidebar */}
        {ideaSet && (
          <Sidebar onSelect={handleModuleSelect} />
        )}

        {/* Main content */}
        <main
          style={{
            flex: 1,
            overflowY: 'auto',
            background: 'var(--bg)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Product idea setup */}
          {!ideaSet ? (
            <div
              className="fade-in"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 1,
                padding: '40px 24px',
              }}
            >
              <div style={{ maxWidth: 560, width: '100%', textAlign: 'center' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>⚡</div>
                <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 8px', color: 'var(--text)' }}>
                  PM Agent
                </h1>
                <p style={{ fontSize: 16, color: 'var(--text-muted)', marginBottom: 32, lineHeight: 1.6 }}>
                  AI-powered, end-to-end Product Manager. Complete all 8 PM deliverables with any LLM.
                </p>

                {/* Module preview */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 6,
                    justifyContent: 'center',
                    marginBottom: 32,
                  }}
                >
                  {MODULES.map((m, i) => (
                    <span
                      key={m.id}
                      style={{
                        fontSize: 11,
                        padding: '4px 10px',
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        color: 'var(--text-muted)',
                      }}
                    >
                      {i + 1}. {m.title}
                    </span>
                  ))}
                </div>

                <div
                  style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '24px',
                    textAlign: 'left',
                  }}
                >
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12,
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      color: 'var(--text-muted)',
                      marginBottom: 10,
                    }}
                  >
                    Your Product Idea
                  </label>
                  <textarea
                    value={ideaInput}
                    onChange={(e) => {
                      setIdeaInput(e.target.value);
                      setIdeaError(null);
                    }}
                    placeholder="Describe your product idea, the problem it solves, and your target market. This context will be shared across all 8 PM modules..."
                    rows={4}
                    style={{
                      width: '100%',
                      padding: '12px',
                      background: 'var(--surface-2)',
                      border: `1px solid ${ideaError ? 'rgba(239,68,68,0.5)' : 'var(--border)'}`,
                      borderRadius: 8,
                      color: 'var(--text)',
                      fontSize: 14,
                      resize: 'vertical',
                      outline: 'none',
                      fontFamily: 'inherit',
                      lineHeight: 1.5,
                      marginBottom: 6,
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSetIdea();
                    }}
                  />
                  {ideaError && (
                    <p style={{ margin: '0 0 10px', fontSize: 13, color: '#f87171' }}>{ideaError}</p>
                  )}
                  <button
                    onClick={handleSetIdea}
                    style={{
                      width: '100%',
                      padding: '13px',
                      background: 'var(--accent)',
                      color: 'white',
                      border: 'none',
                      borderRadius: 8,
                      fontSize: 15,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Start Pipeline →
                  </button>
                  <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                    Configure your LLM via ⚙️ Settings before running
                  </p>
                </div>
              </div>
            </div>
          ) : activeModule ? (
            // Show gate or module view
            completed['problem-validation'] && !gateApproved &&
            !['market-research', 'competitive-analysis', 'user-personas', 'problem-validation'].includes(activeModule) ? (
              <GateScreen onApprove={handleGateApprove} />
            ) : (
              <ModuleView moduleId={activeModule} />
            )
          ) : completed['problem-validation'] && !gateApproved ? (
            // Auto-show gate when problem validation is done
            <GateScreen onApprove={handleGateApprove} />
          ) : (
            // Welcome / select a module
            <div
              className="fade-in"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 1,
                padding: '40px 24px',
                textAlign: 'center',
              }}
            >
              <div style={{ maxWidth: 400 }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>👈</div>
                <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>
                  Select a module to begin
                </h2>
                <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                  Start with <strong style={{ color: 'var(--text)' }}>Market Research</strong> and work through
                  the pipeline sequentially. Each module unlocks when the previous one is complete.
                </p>
                {productIdea && (
                  <div
                    style={{
                      marginTop: 20,
                      padding: '12px 16px',
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      fontSize: 13,
                      color: 'var(--text-muted)',
                      textAlign: 'left',
                    }}
                  >
                    <strong style={{ color: 'var(--text)' }}>Product:</strong> {productIdea.slice(0, 120)}{productIdea.length > 120 ? '...' : ''}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Settings modal */}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  );
}
