export const ROUTE_MEMORY_KEYS = {
  currentPath: 'clab_current_path',
  prevPath: 'clab_prev_path',
  experimentNavDirection: 'clab_exp_nav_dir',
  experimentTransitionComplete: 'clab_exp_transition_complete',
} as const;

export type ExperimentNavDirection = 'next' | 'prev';
