import {
  MapPinned,
  CalendarDays,
  Route,
  Fuel,
  ListChecks,
  PhoneCall,
  Presentation,
  FileText,
  Calculator,
  BookOpen,
  GraduationCap,
  School,
  ClipboardCheck,
  FileInput,
  UploadCloud,
  Users,
  ClipboardList,
  MessagesSquare,
  CircleAlert,
  Target,
  LayoutList,
  Gauge,
  TrendingUp,
  BriefcaseBusiness,
} from 'lucide-react-native';
import type { Role } from '../../constants/rbac';

export const salesIcons = {
  MapPinned,
  CalendarDays,
  Route,
  Fuel,
  ListChecks,
  PhoneCall,
  Presentation,
  FileText,
  Calculator,
  BookOpen,
  GraduationCap,
  School,
  ClipboardCheck,
  FileInput,
  UploadCloud,
  Users,
  ClipboardList,
  MessagesSquare,
  CircleAlert,
  Target,
  LayoutList,
  Gauge,
  TrendingUp,
  BriefcaseBusiness,
};
export const salesCategories = {
  'Field sales': 'blue',
  Opportunities: 'crimson',
  Performance: 'mint',
  'School operations': 'lavender',
  'Sales tools': 'honey',
  Management: 'slate',
} as const;
export type SalesWorkspace = {
  title: string;
  detail: string;
  route: string;
  category: keyof typeof salesCategories;
  icon: keyof typeof salesIcons;
};

export function salesWorkspaces(role: Role | null, can: (permission: string) => boolean, personal = false) {
  const rep = role === 'TERRITORY_SUPER_ADMIN';
  const exec = role === 'SALES_EXECUTIVE';
  const manager = role === 'SALES_MANAGER';
  const founder = role === 'FOUNDER' || role === 'SUPER_ADMIN';
  const entries: SalesWorkspace[] = [];
  const add = (
    category: SalesWorkspace['category'],
    icon: SalesWorkspace['icon'],
    title: string,
    detail: string,
    path: string
  ) => entries.push({ category, icon, title, detail, route: '/(app)/' + path });
  if (rep || exec || founder || can('territory.manage')) {
    add(
      'Field sales',
      'MapPinned',
      rep || personal || (!founder && !can('territory.manage')) ? 'My Territory' : 'SchoolIMS Territories',
      'Find schools and plan outreach',
      'territory'
    );
  }
  if (rep || founder) {
    add(
      'Field sales',
      'School',
      'School directory',
      'Search by school, Lead ID, district or mandal',
      'territory?tab=schools'
    );
    add('Field sales', 'Route', 'Field days', 'Review stops and routes', 'territory?tab=days');
    if (rep || personal)
      add('Field sales', 'Fuel', 'Mileage', 'Log fuel and track efficiency', 'territory?tab=mileage');
  }
  if (exec || manager) {
    add('Field sales', 'ListChecks', 'Today’s visits', 'Open your field day and check in', 'field/today');
    add('Field sales', 'Route', 'Route', 'Review the day’s journey', 'field/route');
    add('Performance', 'Gauge', 'Field performance', 'Review activity and visits', 'field/performance');
  }
  add('Field sales', 'CalendarDays', 'Planner', 'Schedule school visits', 'field/planner');
  add(
    'Opportunities',
    'BriefcaseBusiness',
    'Deal pipeline',
    'Manage stages and next actions',
    'sales/pipeline'
  );
  add(
    'Opportunities',
    'PhoneCall',
    'Follow-ups',
    'Work through field callbacks',
    'sales/pipeline?callbacks=1'
  );
  add('Opportunities', 'Presentation', 'Demos', 'Prepare and record results', 'sales/pipeline?view=demos');
  add(
    'Opportunities',
    'FileText',
    'Quotations',
    'Track offers and approvals',
    'sales/pipeline?view=proposals'
  );
  add(
    'Performance',
    'Target',
    manager ? 'Team performance' : 'Sales performance',
    'Review targets and results',
    'sales/performance'
  );
  add(
    'Performance',
    'TrendingUp',
    'Forecast',
    'Explore this month’s decisions',
    'sales/pipeline?view=forecast'
  );
  if (manager || exec)
    add(
      'School operations',
      'ClipboardList',
      manager ? 'Team & schools' : 'Assigned schools',
      'Track onboarding and submissions',
      'sales/operations'
    );
  if (can('schools.read.assigned') || can('schools.read.all'))
    add('School operations', 'School', 'My schools', 'Open school records', 'schools');
  if (!rep && can('schools.create'))
    add('School operations', 'FileInput', 'School intake', 'Submit an independent school', 'schools/add');
  if (can('checklist.read'))
    add('School operations', 'ClipboardCheck', 'Onboarding checklist', 'Track launch steps', 'checklist');
  if (can('students.import'))
    add(
      'School operations',
      'UploadCloud',
      'Data uploads',
      'Upload and verify student data',
      'students/import'
    );
  if (can('requirements.read'))
    add('School operations', 'MessagesSquare', 'Requirements', 'Review school requests', 'requirements');
  if (can('complaints.read'))
    add('School operations', 'CircleAlert', 'Complaints', 'Resolve issues with schools', 'complaints');
  add('Sales tools', 'Calculator', 'Pricing calculator', 'Estimate plans and annual cost', 'sales/pricing');
  add('Sales tools', 'BookOpen', 'Sales playbook', 'Prepare for a school meeting', 'sales/playbook');
  add('Sales tools', 'GraduationCap', 'Training', 'Practice the sales process', 'sales/training');
  if (manager && can('users.read.team'))
    add('Management', 'Users', 'My team', 'Manage direct reports', 'users');
  if (manager || founder)
    add(
      'Management',
      'LayoutList',
      manager ? 'Team reviews' : 'Sales approvals',
      manager ? 'Review losses and disqualifications' : 'Review quotes and outcomes',
      'sales/approvals'
    );
  return entries;
}
