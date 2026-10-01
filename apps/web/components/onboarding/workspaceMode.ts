export type WorkspaceMode = 'personal' | 'team';

export const WORKSPACE_MODE_STORAGE_KEY = 'klyro:onboarding-mode';

export function persistWorkspaceMode(mode: WorkspaceMode) {
  try {
    window.localStorage.setItem(WORKSPACE_MODE_STORAGE_KEY, mode);
  } catch {
    /* storage unavailable */
  }
}

export function readWorkspaceMode(): WorkspaceMode | null {
  try {
    const saved = window.localStorage.getItem(WORKSPACE_MODE_STORAGE_KEY);
    if (saved === 'team' || saved === 'personal') return saved;
  } catch {
    /* storage unavailable */
  }
  return null;
}
