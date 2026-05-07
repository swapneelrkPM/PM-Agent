'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ModuleId } from '@/lib/modules/definitions';

export type Provider = 'anthropic' | 'openai' | 'gemini' | 'huggingface' | 'ollama';
export type SearchProvider = 'tavily' | 'brave' | 'none';

export interface Settings {
  provider: Provider;
  model: string;
  apiKey: string;
  searchProvider: SearchProvider;
  searchApiKey: string;
  ollamaEndpoint: string;
}

const PROVIDER_DEFAULTS: Record<Provider, string> = {
  anthropic: 'claude-haiku-4-5-20251001',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-1.5-flash',
  huggingface: 'mistralai/Mistral-7B-Instruct-v0.3',
  ollama: 'llama3.2',
};

export function defaultModelForProvider(provider: Provider): string {
  return PROVIDER_DEFAULTS[provider];
}

interface ProjectStore {
  // Project context
  productIdea: string;
  setProductIdea: (idea: string) => void;

  // Module state
  outputs: Record<string, string>;
  setOutput: (moduleId: ModuleId, output: string) => void;

  completed: Record<string, boolean>;
  setCompleted: (moduleId: ModuleId, completed: boolean) => void;

  activeModule: ModuleId | null;
  setActiveModule: (moduleId: ModuleId | null) => void;

  // Gate state
  gateApproved: boolean;
  setGateApproved: (approved: boolean) => void;

  // Settings
  settings: Settings;
  updateSettings: (partial: Partial<Settings>) => void;

  // Reset
  resetProject: () => void;
}

const DEFAULT_SETTINGS: Settings = {
  provider: 'anthropic',
  model: PROVIDER_DEFAULTS.anthropic,
  apiKey: '',
  searchProvider: 'none',
  searchApiKey: '',
  ollamaEndpoint: 'http://localhost:11434',
};

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set) => ({
      productIdea: '',
      setProductIdea: (idea) => set({ productIdea: idea }),

      outputs: {},
      setOutput: (moduleId, output) =>
        set((state) => ({ outputs: { ...state.outputs, [moduleId]: output } })),

      completed: {},
      setCompleted: (moduleId, completed) =>
        set((state) => ({ completed: { ...state.completed, [moduleId]: completed } })),

      activeModule: null,
      setActiveModule: (moduleId) => set({ activeModule: moduleId }),

      gateApproved: false,
      setGateApproved: (approved) => set({ gateApproved: approved }),

      settings: DEFAULT_SETTINGS,
      updateSettings: (partial) =>
        set((state) => ({ settings: { ...state.settings, ...partial } })),

      resetProject: () =>
        set({
          productIdea: '',
          outputs: {},
          completed: {},
          activeModule: null,
          gateApproved: false,
        }),
    }),
    {
      name: 'pm-agent-store',
      // Only persist settings — project state stays session-scoped
      partialize: (state) => ({ settings: state.settings }),
    },
  ),
);
