import { canManageRole, isSalesRole, Role } from '../../constants/rbac';

export type Account = {
  id: string;
  employee_id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: Role;
  job_title?: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'INVITED';
  manager_id?: string | null;
  territory?: string | null;
};

export const groups: { name: string; roles: Role[] }[] = [
  {
    name: 'Technical',
    roles: [
      'SOFTWARE_ENGINEER',
      'TECHNICAL_INTERN',
      'TECHNICAL_MANAGER',
      'QA',
      'TECHNICAL_SUPPORT',
      'DEPLOYMENT_MANAGER',
    ],
  },
  { name: 'Sales', roles: ['SALES_EXECUTIVE', 'SALES_MANAGER'] },
  {
    name: 'Operations',
    roles: [
      'IMPLEMENTATION_EXECUTIVE',
      'IMPLEMENTATION_MANAGER',
      'SUPPORT_EXECUTIVE',
      'SUPPORT_MANAGER',
      'OPERATIONS_MANAGER',
      'ACCOUNTS_MANAGER',
      'TASK_CONTRIBUTOR',
    ],
  },
  { name: 'Administration', roles: ['VIEW_ONLY_ADMIN', 'FOUNDER'] },
];

export const roleHints: Partial<Record<Role, string>> = {
  SOFTWARE_ENGINEER: 'Works on assigned tasks and submits evidence for review.',
  TECHNICAL_INTERN: 'Works on assigned intern tasks under a technical lead or administrator.',
  TECHNICAL_MANAGER: 'Assigns tasks and reviews others’ work within approved products or teams.',
  TASK_CONTRIBUTOR: 'Works on assigned tasks within approved products or teams.',
  QA: 'Can view assigned schools, build information and configuration. Use Technical Intern for a QA intern.',
  DEPLOYMENT_MANAGER: 'Can trigger and approve builds and approve deployments.',
  TECHNICAL_SUPPORT: 'Handles support tickets and requirements for assigned schools.',
  FOUNDER: 'Full platform access, including user management and all products.',
};

const commonSpecialties = [
  'Frontend',
  'Backend',
  'Full-stack',
  'Mobile',
  'DevOps',
  'Data',
  'AI / ML',
  'UI / UX',
  'QA',
  'Product',
];
const internSpecialties = [...commonSpecialties, 'Content'];
const employeeSpecialties = [...commonSpecialties, 'Technical', 'POS', 'Production', 'Academic', 'Tools'];
export function specialtiesFor(role: Role) {
  return role === 'TECHNICAL_INTERN' ? internSpecialties : employeeSpecialties;
}
export function titlesFor(role: Role) {
  if (!['SOFTWARE_ENGINEER', 'TECHNICAL_INTERN', 'TECHNICAL_MANAGER'].includes(role)) return [];
  return specialtiesFor(role).map((name) => {
    const suffix =
      role === 'TECHNICAL_INTERN'
        ? 'Intern'
        : role === 'TECHNICAL_MANAGER'
        ? 'Lead'
        : name === 'UI / UX'
        ? 'Designer'
        : 'Engineer';
    return { name, title: name + ' ' + suffix };
  });
}

export function groupFor(role: Role) {
  // Existing privileged and separately managed roles stay visible only on their own record.
  return groups.find((group) => group.roles.includes(role)) || { name: 'Current role', roles: [role] };
}

export function managerChoices(users: Account[], role: Role, self?: string) {
  return users.filter((u) => u.id !== self && u.status === 'ACTIVE' && canManageRole(u.role, role));
}

export function territoryField(role: Role, value: string, previous?: Role) {
  if (isSalesRole(role)) return { territory: value.trim() || null };
  // Don't overwrite a legacy profile's hidden territory during an unrelated edit.
  return previous && isSalesRole(previous) ? { territory: null } : {};
}

export function suggestedWorkforce(role: Role) {
  if (role === 'TECHNICAL_INTERN') return 'intern';
  if (groupFor(role).name === 'Technical') return 'employee';
  return '';
}
