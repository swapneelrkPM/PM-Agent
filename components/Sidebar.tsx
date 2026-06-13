'use client';

import { MODULES, isUnlocked, type ModuleId } from '@/lib/modules/definitions';
import { useProjectStore } from '@/store/useProjectStore';

interface SidebarProps {
  onSelect: (moduleId: ModuleId) => void;
}

const STATUS_ICONS = {
  completed: (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="7" fill="#22c55e" />
      <path d="M4 7l2 2 4-4" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  active: (
    <span
      style={{
        display: 'inline-block',
        width: 8,
        height: 8,
        borderRadius: '50%',
        background: '#6366f1',
        boxShadow: '0 0 6px #6366f1',
      }}
    />
  ),
  locked: (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <rect x="2" y="5" width="8" height="6" rx="1" fill="#4b5563" />
      <path
        d="M4 5V4a2 2 0 014 0v1"
        stroke="#4b5563"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  ),
  unlocked: (
    <span
      style={{
        display: 'inline-block',
        width: 8,
        height: 8,
        borderRadius: '50%',
        background: '#374151',
        border: '2px solid #6b7280',
      }}
    />
  ),
};

export default function Sidebar({ onSelect }: SidebarProps) {
  const { completed, activeModule, gateApproved, outputs } = useProjectStore();

  function getStatus(moduleId: ModuleId) {
    if (completed[moduleId]) return 'completed';
    if (activeModule === moduleId) return 'active';
    if (isUnlocked(moduleId, completed, gateApproved)) return 'unlocked';
    return 'locked';
  }

  const completedCount = Object.values(completed).filter(Boolean).length;
  const progress = Math.round((completedCount / MODULES.length) * 100);

  return (
    <aside
      style={{
        width: 260,
        minWidth: 260,
        background: 'var(--surface)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Progress header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
            Pipeline
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {completedCount}/{MODULES.length}
          </span>
        </div>
        <div
          style={{
            height: 4,
            background: 'var(--border)',
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              background: 'linear-gradient(90deg, #6366f1, #818cf8)',
              borderRadius: 2,
              transition: 'width 0.4s ease',
            }}
          />
        </div>
      </div>

      {/* Module list */}
      <nav style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {MODULES.map((mod, idx) => {
          const status = getStatus(mod.id);
          const isActive = activeModule === mod.id;
          const locked = status === 'locked';
          const isGatePoint = mod.id === 'problem-validation' && completed['problem-validation'] && !gateApproved;

          return (
            <div key={mod.id}>
              <button
                onClick={() => !locked && onSelect(mod.id)}
                disabled={locked}
                title={locked ? `Complete previous modules first` : mod.description}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 20px',
                  background: isActive ? 'var(--accent-dim)' : 'transparent',
                  border: 'none',
                  borderLeft: isActive ? '3px solid var(--accent)' : '3px solid transparent',
                  cursor: locked ? 'not-allowed' : 'pointer',
                  color: locked ? 'var(--text-muted)' : 'var(--text)',
                  textAlign: 'left',
                  opacity: locked ? 0.5 : 1,
                  transition: 'background 0.15s, border-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  if (!locked && !isActive)
                    (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.04)';
                }}
                onMouseLeave={(e) => {
                  if (!locked && !isActive)
                    (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                }}
              >
                <span
                  style={{
                    minWidth: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {STATUS_ICONS[status]}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: isActive ? 600 : 500,
                      color: isActive ? 'var(--accent-hover)' : locked ? 'var(--text-muted)' : 'var(--text)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {idx + 1}. {mod.title}
                  </div>
                </div>
              </button>

              {/* Gate indicator */}
              {isGatePoint && (
                <div
                  style={{
                    margin: '4px 16px',
                    padding: '6px 10px',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    borderRadius: 6,
                    fontSize: 11,
                    color: '#f59e0b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>⚠</span>
                  <span>Validation gate required</span>
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Outputs indicator */}
      {Object.keys(outputs).length > 0 && (
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--border)',
            fontSize: 11,
            color: 'var(--text-muted)',
          }}
        >
          {Object.keys(outputs).length} module{Object.keys(outputs).length !== 1 ? 's' : ''} completed
        </div>
      )}
    </aside>
  );
}
