import {
  Code2,
  ClipboardList,
  Megaphone,
  Palette,
  FolderKanban,
  Settings2,
  LifeBuoy,
  HeartHandshake,
  Headset,
  Scale,
  Wallet,
  TrendingUp,
  BarChart3,
  Shapes,
  type LucideIcon,
} from 'lucide-react';

export type TeamSiteStep = 'site' | 'work-type' | 'use-cases' | 'project';

export const TEAM_SITE_STEPS: TeamSiteStep[] = ['site', 'work-type', 'use-cases', 'project'];

export const TEAM_SITE_STEP_INDEX: Record<TeamSiteStep, number> = {
  site: 1,
  'work-type': 2,
  'use-cases': 3,
  project: 4,
};

export interface WorkTypeOption {
  id: string;
  label: string;
  icon: LucideIcon;
}

export const WORK_TYPE_OPTIONS: WorkTypeOption[] = [
  { id: 'software-development', label: 'Software development', icon: Code2 },
  { id: 'product-management', label: 'Product management', icon: Settings2 },
  { id: 'marketing', label: 'Marketing', icon: Megaphone },
  { id: 'design', label: 'Design', icon: Palette },
  { id: 'project-management', label: 'Project management', icon: FolderKanban },
  { id: 'operations', label: 'Operations', icon: ClipboardList },
  { id: 'it-support', label: 'IT support', icon: LifeBuoy },
  { id: 'human-resources', label: 'Human resources', icon: HeartHandshake },
  { id: 'customer-service', label: 'Customer service', icon: Headset },
  { id: 'legal', label: 'Legal', icon: Scale },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'sales', label: 'Sales', icon: TrendingUp },
  { id: 'data-science', label: 'Data science', icon: BarChart3 },
  { id: 'other', label: 'Other', icon: Shapes },
];

/** Per-work-type "how will your team use Klyro" options (Jira: choose up to 3). */
export const USE_CASES_BY_WORK_TYPE: Record<string, string[]> = {
  'software-development': [
    'Track bugs & issues',
    'Plan sprints',
    'Manage backlogs',
    'Ship releases',
    'Review code tasks',
    'Report on velocity',
  ],
  'product-management': [
    'Plan roadmaps',
    'Prioritize backlog',
    'Track feature delivery',
    'Collect stakeholder requests',
    'Report on progress',
    'Manage releases',
  ],
  marketing: [
    'Launch campaigns',
    'Manage marketing content',
    'Create strategies & goals',
    'Manage budget & resources',
    'Report on project progress',
    'Process stakeholder requests',
  ],
  design: [
    'Manage design requests',
    'Track design reviews',
    'Organize design system work',
    'Plan design sprints',
    'Collect feedback',
    'Report on progress',
  ],
  'project-management': [
    'Plan project timelines',
    'Track milestones',
    'Manage resources',
    'Report on project progress',
    'Handle stakeholder requests',
    'Coordinate teams',
  ],
  operations: [
    'Streamline processes',
    'Track operational tasks',
    'Manage resources',
    'Automate workflows',
    'Report on performance',
    'Handle requests',
  ],
  'it-support': [
    'Manage support tickets',
    'Track incidents',
    'Handle service requests',
    'Maintain asset inventory',
    'Report on SLAs',
    'Automate triage',
  ],
  'human-resources': [
    'Track hiring pipelines',
    'Manage onboarding',
    'Handle HR requests',
    'Plan team growth',
    'Review performance cycles',
    'Report on headcount',
  ],
  'customer-service': [
    'Manage support queues',
    'Track customer requests',
    'Resolve escalations',
    'Monitor satisfaction',
    'Report on response times',
    'Build help-center tasks',
  ],
  legal: [
    'Track contract reviews',
    'Manage legal requests',
    'Monitor compliance tasks',
    'Organize case work',
    'Report on workload',
    'Handle approvals',
  ],
  finance: [
    'Track budget approvals',
    'Manage invoices',
    'Plan financial quarters',
    'Handle procurement requests',
    'Report on spend',
    'Reconcile accounts',
  ],
  sales: [
    'Track deals pipeline',
    'Manage follow-ups',
    'Coordinate proposals',
    'Plan quotas & territories',
    'Report on revenue tasks',
    'Handle partner requests',
  ],
  'data-science': [
    'Track experiments',
    'Manage data pipelines',
    'Plan model releases',
    'Review data requests',
    'Report on insights',
    'Organize datasets',
  ],
  other: [
    'Organize teamwork',
    'Track everyday tasks',
    'Plan group projects',
    'Manage incoming requests',
    'Report on progress',
    'Coordinate schedules',
  ],
};

export function slugifySiteName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
}

export function suggestSiteSlug(source: string): string {
  const base = slugifySiteName(source).replace(/-/g, '');
  return (base || 'myteam').slice(0, 40);
}
