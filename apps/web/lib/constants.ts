/*
 * Klyro marketing — shared content constants.
 * Single source of truth for landing page copy so sections stay consistent.
 */

export const INTEGRATIONS = [
  'GitHub',
  'GitLab',
  'Bitbucket',
  'Vercel',
  'Netlify',
  'Cloudflare',
  'Figma',
  'Notion',
  'Slack',
  'Linear',
  'Jira',
] as const;

export interface PreviewProject {
  name: string;
  description: string;
  progress: number;
  status: string;
}

export const PREVIEW_PROJECTS: PreviewProject[] = [
  {
    name: 'Klyro Website',
    description: 'Marketing website',
    progress: 84,
    status: 'In progress',
  },
  {
    name: 'Mobile App',
    description: 'Customer experience',
    progress: 61,
    status: 'In progress',
  },
  {
    name: 'Design System',
    description: 'UI infrastructure',
    progress: 92,
    status: 'On track',
  },
  {
    name: 'Backend API',
    description: 'Core services',
    progress: 73,
    status: 'In progress',
  },
];

export const PREVIEW_METRICS = [
  { value: '6', label: 'Active Projects' },
  { value: '23', label: 'Open Tasks' },
  { value: '3', label: 'Meetings' },
  { value: '8', label: 'Team Members' },
] as const;

export const FOOTER_COLUMNS: { title: string; links: string[] }[] = [
  {
    title: 'Product',
    links: ['Projects', 'Tasks', 'Roadmaps', 'Integrations', 'AI'],
  },
  {
    title: 'Company',
    links: ['About', 'Careers', 'Contact', 'Security'],
  },
  {
    title: 'Resources',
    links: ['Documentation', 'Blog', 'Guides', 'API'],
  },
];
