export interface AiSettings {
  workspaceId: string;
  enabled: boolean;
  dailyTokenLimit: number;
  activeProvider: string;
  configuredProviders: string[];
  currentDailyUsage: number;
  usagePercentage: number;
  resetAt: string;
}

const globalAiBudgetStore = globalThis as unknown as {
  __klyro_ai_usage?: Map<string, number>;
  __klyro_ai_settings?: Map<string, { enabled: boolean; dailyTokenLimit: number }>;
};

if (!globalAiBudgetStore.__klyro_ai_usage) {
  globalAiBudgetStore.__klyro_ai_usage = new Map<string, number>();
}
if (!globalAiBudgetStore.__klyro_ai_settings) {
  globalAiBudgetStore.__klyro_ai_settings = new Map<string, { enabled: boolean; dailyTokenLimit: number }>();
}

const usageStore = globalAiBudgetStore.__klyro_ai_usage;
const settingsStore = globalAiBudgetStore.__klyro_ai_settings;

function getTodayKey(workspaceId: string): string {
  const date = new Date().toISOString().slice(0, 10);
  return `${workspaceId}:${date}`;
}

export function recordAiTokenUsage(workspaceId: string, tokens: number): void {
  const key = getTodayKey(workspaceId);
  const current = usageStore.get(key) || 0;
  usageStore.set(key, current + tokens);
}

export function getAiSettings(workspaceId: string): AiSettings {
  const custom = settingsStore.get(workspaceId) || { enabled: true, dailyTokenLimit: 150000 };
  const key = getTodayKey(workspaceId);
  const currentUsage = usageStore.get(key) || 0;

  const configuredProviders: string[] = [];
  if (process.env.NVIDIA_API_KEY) configuredProviders.push('NVIDIA NIM');
  if (process.env.OPENAI_API_KEY) configuredProviders.push('OpenAI');
  if (process.env.GEMINI_API_KEY) configuredProviders.push('Google Gemini');
  if (process.env.ANTHROPIC_API_KEY) configuredProviders.push('Anthropic Claude');

  let activeProvider = 'Heuristic Fallback (No key configured)';
  if (process.env.NVIDIA_API_KEY) {
    activeProvider = `NVIDIA NIM (${process.env.NVIDIA_MODEL || 'meta/llama-3.1-70b-instruct'})`;
  } else if (process.env.OPENAI_API_KEY) {
    activeProvider = 'OpenAI (gpt-4o-mini)';
  } else if (process.env.GEMINI_API_KEY) {
    activeProvider = 'Google Gemini (gemini-1.5-flash)';
  } else if (process.env.ANTHROPIC_API_KEY) {
    activeProvider = 'Anthropic Claude (claude-3-5-haiku)';
  }

  // End of current UTC day
  const tomorrow = new Date();
  tomorrow.setUTCHours(23, 59, 59, 999);

  const usagePercentage = Math.min(100, Math.round((currentUsage / custom.dailyTokenLimit) * 100));

  return {
    workspaceId,
    enabled: custom.enabled,
    dailyTokenLimit: custom.dailyTokenLimit,
    activeProvider,
    configuredProviders,
    currentDailyUsage: currentUsage,
    usagePercentage,
    resetAt: tomorrow.toISOString(),
  };
}

export function updateAiSettings(
  workspaceId: string,
  updates: { enabled?: boolean; dailyTokenLimit?: number }
): AiSettings {
  const current = settingsStore.get(workspaceId) || { enabled: true, dailyTokenLimit: 150000 };
  if (updates.enabled !== undefined) current.enabled = updates.enabled;
  if (updates.dailyTokenLimit !== undefined) current.dailyTokenLimit = Math.max(1000, updates.dailyTokenLimit);
  settingsStore.set(workspaceId, current);
  return getAiSettings(workspaceId);
}
