export type ModuleId =
  | 'market-research'
  | 'competitive-analysis'
  | 'user-personas'
  | 'problem-validation'
  | 'prd'
  | 'user-stories'
  | 'gtm-strategy'
  | 'stakeholder-update';

export interface ModuleDefinition {
  id: ModuleId;
  title: string;
  description: string;
  requires: ModuleId[];
  inputLabel: string;
  inputPlaceholder: string;
  usesSearch: boolean;
  isGated: boolean;
}

export const MODULES: ModuleDefinition[] = [
  {
    id: 'market-research',
    title: 'Market Research',
    description: 'Analyze market size, growth trends, target segments, and key opportunities.',
    requires: [],
    inputLabel: 'Product Idea or Concept',
    inputPlaceholder: 'Describe your product idea, the problem it solves, and your target market...',
    usesSearch: true,
    isGated: false,
  },
  {
    id: 'competitive-analysis',
    title: 'Competitive Analysis',
    description: 'Map the competitive landscape, identify direct and indirect competitors, and find positioning gaps.',
    requires: ['market-research'],
    inputLabel: 'Additional Context (optional)',
    inputPlaceholder: 'Specific competitors to analyze, geographic market, or any other context...',
    usesSearch: true,
    isGated: false,
  },
  {
    id: 'user-personas',
    title: 'User Personas',
    description: 'Define 3 detailed user personas with demographics, goals, pain points, and behaviors.',
    requires: ['competitive-analysis'],
    inputLabel: 'Target User Context (optional)',
    inputPlaceholder: 'Any additional context about your target users or segments...',
    usesSearch: false,
    isGated: false,
  },
  {
    id: 'problem-validation',
    title: 'Problem Validation',
    description: 'Validate the core problem, assess pain severity, and estimate willingness to pay.',
    requires: ['user-personas'],
    inputLabel: 'Additional Context (optional)',
    inputPlaceholder: 'Any research, interviews, or data you have about the problem...',
    usesSearch: false,
    isGated: true,
  },
  {
    id: 'prd',
    title: 'PRD',
    description: 'Generate a Product Requirements Document with objectives, features, and success metrics.',
    requires: ['problem-validation'],
    inputLabel: 'Vision & Constraints (optional)',
    inputPlaceholder: 'Technical constraints, timeline, team size, or specific feature priorities...',
    usesSearch: false,
    isGated: false,
  },
  {
    id: 'user-stories',
    title: 'User Stories',
    description: 'Break down features into actionable user stories with acceptance criteria.',
    requires: ['prd'],
    inputLabel: 'Sprint Focus (optional)',
    inputPlaceholder: 'Specific features or sprint goals to prioritize...',
    usesSearch: false,
    isGated: false,
  },
  {
    id: 'gtm-strategy',
    title: 'GTM Strategy',
    description: 'Develop a go-to-market strategy with channels, pricing model, and launch plan.',
    requires: ['user-stories'],
    inputLabel: 'Launch Context (optional)',
    inputPlaceholder: 'Budget, timeline, geographic focus, or partnership opportunities...',
    usesSearch: false,
    isGated: false,
  },
  {
    id: 'stakeholder-update',
    title: 'Stakeholder Update',
    description: 'Generate an executive-ready stakeholder update summarizing all PM deliverables.',
    requires: ['gtm-strategy'],
    inputLabel: 'Audience (optional)',
    inputPlaceholder: 'Board, investors, internal leadership — who will read this?',
    usesSearch: false,
    isGated: false,
  },
];

export function getModule(id: ModuleId): ModuleDefinition {
  const mod = MODULES.find((m) => m.id === id);
  if (!mod) throw new Error(`Unknown module: ${id}`);
  return mod;
}

export function isUnlocked(
  moduleId: ModuleId,
  completed: Record<string, boolean>,
  gateApproved: boolean,
): boolean {
  const mod = getModule(moduleId);
  const prereqsMet = mod.requires.every((req) => completed[req]);
  if (!prereqsMet) return false;
  // Modules after problem-validation require gate approval
  const gatedModules: ModuleId[] = ['prd', 'user-stories', 'gtm-strategy', 'stakeholder-update'];
  if (gatedModules.includes(moduleId) && !gateApproved) return false;
  return true;
}
