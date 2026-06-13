'use client';

import { useState } from 'react';
import { useProjectStore } from '@/store/useProjectStore';

interface ViabilityScores {
  overallScore: number;
  painSeverity: number;
  marketFit: number;
  willingnessToPay: number;
  solutionGap: number;
  recommendation: string;
  rationale: string;
}

interface GateScreenProps {
  onApprove: () => void;
}

function ScoreBar({ label, value }: { label: string; value: number }) {
  const color = value >= 70 ? '#22c55e' : value >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <div style={{ marginBottom: 12 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: 4,
          fontSize: 13,
        }}
      >
        <span style={{ color: 'var(--text-muted)' }}>{label}</span>
        <span style={{ fontWeight: 600, color }}>{value}/100</span>
      </div>
      <div
        style={{
          height: 6,
          background: 'var(--border)',
          borderRadius: 3,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${value}%`,
            background: color,
            borderRadius: 3,
            transition: 'width 0.6s ease',
          }}
        />
      </div>
    </div>
  );
}

export default function GateScreen({ onApprove }: GateScreenProps) {
  const { outputs, settings } = useProjectStore();
  const [scores, setScores] = useState<ViabilityScores | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analyzed, setAnalyzed] = useState(false);

  const problemOutput = outputs['problem-validation'] ?? '';
  const productIdea = useProjectStore((s) => s.productIdea);

  async function analyze() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/check-viability', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          problemValidationOutput: problemOutput,
          productIdea,
          settings,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? 'Analysis failed');
      }

      const data: ViabilityScores = await res.json();
      setScores(data);
      setAnalyzed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  const recColor =
    scores?.recommendation === 'STRONGLY PROCEED'
      ? '#22c55e'
      : scores?.recommendation === 'PROCEED WITH CAUTION'
        ? '#f59e0b'
        : '#ef4444';

  return (
    <div
      className="fade-in"
      style={{
        maxWidth: 640,
        margin: '0 auto',
        padding: '40px 24px',
      }}
    >
      {/* Gate header */}
      <div
        style={{
          background: 'rgba(245, 158, 11, 0.08)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: 12,
          padding: '24px',
          marginBottom: 28,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 12,
          }}
        >
          <span style={{ fontSize: 28 }}>🔒</span>
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>
              Validation Gate
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
              Problem Validation completed — AI analysis required before proceeding
            </p>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6 }}>
          The next 4 modules (PRD, User Stories, GTM Strategy, Stakeholder Update) require validated
          problem-solution fit. Review the viability analysis below before unlocking them.
        </p>
      </div>

      {/* Analyze button */}
      {!analyzed && (
        <button
          onClick={analyze}
          disabled={loading}
          style={{
            width: '100%',
            padding: '14px',
            background: loading ? 'var(--surface-2)' : 'var(--accent)',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            fontSize: 15,
            fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            marginBottom: 24,
            transition: 'background 0.2s',
          }}
        >
          {loading ? 'Analyzing viability...' : '⚡ Run Viability Analysis'}
        </button>
      )}

      {error && (
        <div
          style={{
            padding: '12px 16px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: 8,
            color: '#f87171',
            fontSize: 13,
            marginBottom: 20,
          }}
        >
          {error}
        </div>
      )}

      {/* Scores */}
      {scores && (
        <div className="fade-in">
          {/* Overall score */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: '24px',
              marginBottom: 20,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: 52,
                fontWeight: 800,
                color:
                  scores.overallScore >= 70
                    ? '#22c55e'
                    : scores.overallScore >= 50
                      ? '#f59e0b'
                      : '#ef4444',
                lineHeight: 1,
                marginBottom: 8,
              }}
            >
              {scores.overallScore}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>
              Overall Viability Score
            </div>
            <div
              style={{
                display: 'inline-block',
                padding: '4px 14px',
                borderRadius: 20,
                background: `${recColor}20`,
                border: `1px solid ${recColor}60`,
                color: recColor,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '0.05em',
              }}
            >
              {scores.recommendation}
            </div>
          </div>

          {/* Sub-scores */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: '20px 24px',
              marginBottom: 20,
            }}
          >
            <h3 style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Score Breakdown
            </h3>
            <ScoreBar label="Pain Severity" value={scores.painSeverity} />
            <ScoreBar label="Market Fit" value={scores.marketFit} />
            <ScoreBar label="Willingness to Pay" value={scores.willingnessToPay} />
            <ScoreBar label="Solution Gap" value={scores.solutionGap} />
          </div>

          {/* Rationale */}
          <div
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: '20px 24px',
              marginBottom: 24,
            }}
          >
            <h3 style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              AI Rationale
            </h3>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text)', lineHeight: 1.7 }}>
              {scores.rationale}
            </p>
          </div>

          {/* Decision buttons */}
          <button
            onClick={onApprove}
            style={{
              width: '100%',
              padding: '14px',
              background: '#22c55e',
              color: 'white',
              border: 'none',
              borderRadius: 8,
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
              marginBottom: 12,
              transition: 'opacity 0.2s',
            }}
            onMouseEnter={(e) => ((e.target as HTMLButtonElement).style.opacity = '0.85')}
            onMouseLeave={(e) => ((e.target as HTMLButtonElement).style.opacity = '1')}
          >
            ✓ Approve & Unlock Remaining Modules
          </button>

          <button
            onClick={analyze}
            style={{
              width: '100%',
              padding: '10px',
              background: 'transparent',
              color: 'var(--text-muted)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            Re-analyze
          </button>
        </div>
      )}
    </div>
  );
}
