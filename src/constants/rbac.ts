export type Role =
  | 'CA_LEAD'
  | 'CA'
  | 'FOUNDER'
  | 'SUPER_ADMIN'
  | 'SALES_MANAGER'
  | 'SALES_EXECUTIVE'
  | 'TERRITORY_SUPER_ADMIN'
  | 'IMPLEMENTATION_MANAGER'
  | 'IMPLEMENTATION_EXECUTIVE'
  | 'SUPPORT_MANAGER'
  | 'SUPPORT_EXECUTIVE'
  | 'OPERATIONS_MANAGER'
  | 'ACCOUNTS_MANAGER'
  | 'TECHNICAL_SUPPORT'
  | 'TASK_CONTRIBUTOR'
  | 'TECHNICAL_MANAGER'
  | 'SOFTWARE_ENGINEER'
  | 'TECHNICAL_INTERN'
  | 'QA'
  | 'DEPLOYMENT_MANAGER'
  | 'VIEW_ONLY_ADMIN';

export const ROLES: Record<string, Role> = {
  CA_LEAD: 'CA_LEAD',
  CA: 'CA',
  FOUNDER: 'FOUNDER',
  SUPER_ADMIN: 'SUPER_ADMIN',
  SALES_MANAGER: 'SALES_MANAGER',
  SALES_EXECUTIVE: 'SALES_EXECUTIVE',
  TERRITORY_SUPER_ADMIN: 'TERRITORY_SUPER_ADMIN',
  IMPLEMENTATION_MANAGER: 'IMPLEMENTATION_MANAGER',
  IMPLEMENTATION_EXECUTIVE: 'IMPLEMENTATION_EXECUTIVE',
  SUPPORT_MANAGER: 'SUPPORT_MANAGER',
  SUPPORT_EXECUTIVE: 'SUPPORT_EXECUTIVE',
  OPERATIONS_MANAGER: 'OPERATIONS_MANAGER',
  ACCOUNTS_MANAGER: 'ACCOUNTS_MANAGER',
  TECHNICAL_SUPPORT: 'TECHNICAL_SUPPORT',
  TASK_CONTRIBUTOR: 'TASK_CONTRIBUTOR',
  TECHNICAL_MANAGER: 'TECHNICAL_MANAGER',
  SOFTWARE_ENGINEER: 'SOFTWARE_ENGINEER',
  TECHNICAL_INTERN: 'TECHNICAL_INTERN',
  QA: 'QA',
  DEPLOYMENT_MANAGER: 'DEPLOYMENT_MANAGER',
  VIEW_ONLY_ADMIN: 'VIEW_ONLY_ADMIN',
};

export const ROLE_LABELS: Record<Role, string> = {
  CA_LEAD: 'Lead CA · Nexsyrus & Nexmaxx',
  CA: 'Chartered Accountant',
  FOUNDER: 'Founder / Super Admin',
  SUPER_ADMIN: 'Super Admin',
  SALES_MANAGER: 'Sales Manager',
  SALES_EXECUTIVE: 'Sales Executive',
  TERRITORY_SUPER_ADMIN: 'Territory SuperAdmin',
  IMPLEMENTATION_MANAGER: 'Implementation Manager',
  IMPLEMENTATION_EXECUTIVE: 'Implementation Executive',
  SUPPORT_MANAGER: 'Support Manager',
  SUPPORT_EXECUTIVE: 'Support Executive',
  OPERATIONS_MANAGER: 'Operations Manager',
  ACCOUNTS_MANAGER: 'Accounts Manager',
  TECHNICAL_SUPPORT: 'Technical Support',
  TASK_CONTRIBUTOR: 'Task contributor',
  TECHNICAL_MANAGER: 'Technical Lead',
  SOFTWARE_ENGINEER: 'Software Engineer',
  TECHNICAL_INTERN: 'Technical Intern',
  QA: 'QA Engineer',
  DEPLOYMENT_MANAGER: 'Deployment Manager',
  VIEW_ONLY_ADMIN: 'View-Only Admin',
};

export const ROLE_BADGE_COLORS: Record<Role, { bg: string; text: string; border: string }> = {
  CA_LEAD: { bg: 'rgba(94, 92, 230, 0.15)', text: '#5E5CE6', border: 'rgba(94, 92, 230, 0.3)' },
  CA: { bg: 'rgba(51, 95, 144, 0.15)', text: '#335F90', border: 'rgba(51, 95, 144, 0.3)' },
  FOUNDER: { bg: 'rgba(255, 45, 85, 0.15)', text: '#FF2D55', border: 'rgba(255, 45, 85, 0.3)' },
  SUPER_ADMIN: { bg: 'rgba(175, 82, 222, 0.15)', text: '#AF52DE', border: 'rgba(175, 82, 222, 0.3)' },
  SALES_MANAGER: { bg: 'rgba(10, 132, 255, 0.15)', text: '#0A84FF', border: 'rgba(10, 132, 255, 0.3)' },
  SALES_EXECUTIVE: { bg: 'rgba(100, 210, 255, 0.15)', text: '#64D2FF', border: 'rgba(100, 210, 255, 0.3)' },
  TERRITORY_SUPER_ADMIN: { bg: 'rgba(10, 132, 255, 0.15)', text: '#0A84FF', border: 'rgba(10, 132, 255, 0.3)' },
  IMPLEMENTATION_MANAGER: { bg: 'rgba(51, 95, 144, 0.15)', text: '#335F90', border: 'rgba(51, 95, 144, 0.3)' },
  IMPLEMENTATION_EXECUTIVE: { bg: 'rgba(51, 95, 144, 0.15)', text: '#335F90', border: 'rgba(51, 95, 144, 0.3)' },
  SUPPORT_MANAGER: { bg: 'rgba(255, 159, 10, 0.15)', text: '#FF9F0A', border: 'rgba(255, 159, 10, 0.3)' },
  SUPPORT_EXECUTIVE: { bg: 'rgba(255, 214, 10, 0.15)', text: '#FFD60A', border: 'rgba(255, 214, 10, 0.3)' },
  OPERATIONS_MANAGER: { bg: 'rgba(94, 92, 230, 0.15)', text: '#5E5CE6', border: 'rgba(94, 92, 230, 0.3)' },
  ACCOUNTS_MANAGER: { bg: 'rgba(51, 95, 144, 0.15)', text: '#335F90', border: 'rgba(51, 95, 144, 0.3)' },
  TECHNICAL_SUPPORT: { bg: 'rgba(255, 149, 0, 0.15)', text: '#FF9500', border: 'rgba(255, 149, 0, 0.3)' },
  TASK_CONTRIBUTOR: { bg: 'rgba(150,33,57,0.12)', text: '#BA3852', border: 'rgba(150,33,57,0.3)' },
  TECHNICAL_MANAGER: { bg: 'rgba(94,92,230,0.12)', text: '#6865D7', border: 'rgba(94,92,230,0.3)' },
  SOFTWARE_ENGINEER: { bg: 'rgba(16,155,129,0.12)', text: '#11826F', border: 'rgba(16,155,129,0.3)' },
  TECHNICAL_INTERN: { bg: 'rgba(0,132,205,0.12)', text: '#187EB4', border: 'rgba(0,132,205,0.3)' },
  QA: { bg: 'rgba(191, 90, 242, 0.15)', text: '#BF5AF2', border: 'rgba(191, 90, 242, 0.3)' },
  DEPLOYMENT_MANAGER: { bg: 'rgba(255, 69, 58, 0.15)', text: '#FF453A', border: 'rgba(255, 69, 58, 0.3)' },
  VIEW_ONLY_ADMIN: { bg: 'rgba(142, 142, 147, 0.15)', text: '#8E8E93', border: 'rgba(142, 142, 147, 0.3)' },
};

/** Permission names are shared with the backend RBAC catalogue. */
export const PERMISSIONS = {
  TASKS_READ: 'tasks.read',
  TASKS_CONTRIBUTE: 'tasks.contribute',
  TASKS_MANAGE: 'tasks.manage',
  TASKS_REVIEW: 'tasks.review',
  TASKS_REVIEW_OVERRIDE: 'tasks.review.override',
  TASKS_IMPORT: 'tasks.import',
  TASKS_EXPORT: 'tasks.export',
  TASKS_ADMIN: 'tasks.admin',
  SCHOOLS_READ_ALL: 'schools.read.all',
  SCHOOLS_READ_ASSIGNED: 'schools.read.assigned',
  SCHOOLS_CREATE: 'schools.create',
  SCHOOLS_UPDATE_ASSIGNED: 'schools.update.assigned',
  SCHOOLS_UPDATE_ALL: 'schools.update.all',
  SCHOOLS_ASSIGN: 'schools.assign',
  SCHOOLS_DELETE: 'schools.delete',
  STUDENTS_READ_ASSIGNED: 'students.read.assigned',
  STUDENTS_IMPORT: 'students.import',
  STAFF_IMPORT: 'staff.import',
  TRANSPORT_IMPORT: 'transport.import',
  REQUIREMENTS_READ: 'requirements.read',
  REQUIREMENTS_CREATE: 'requirements.create',
  REQUIREMENTS_MANAGE: 'requirements.manage',
  COMPLAINTS_READ: 'complaints.read',
  COMPLAINTS_READ_ALL: 'complaints.read.all',
  COMPLAINTS_CREATE: 'complaints.create',
  COMPLAINTS_UPDATE_ASSIGNED: 'complaints.update.assigned',
  COMPLAINTS_MANAGE: 'complaints.manage',
  CHECKLIST_READ: 'checklist.read',
  CHECKLIST_UPDATE: 'checklist.update',
  CHECKLIST_DELEGATE: 'checklist.delegate',
  CONFIGS_READ: 'configs.read',
  CONFIGS_MODIFY: 'configs.modify',
  CONFIGS_APPROVE: 'configs.approve',
  BUILDS_READ: 'builds.read',
  BUILDS_TRIGGER: 'builds.trigger',
  BUILDS_APPROVE: 'builds.approve',
  DEPLOYMENTS_APPROVE: 'deployments.approve',
  USERS_CREATE: 'users.create',
  USERS_MANAGE: 'users.manage',
  TERRITORY_MANAGE: 'territory.manage',
  USERS_READ_TEAM: 'users.read.team',
  AUDIT_READ: 'audit.read',
  ANALYTICS_READ: 'analytics.read',
  CURRICULUM_READ: 'curriculum.read',
  CURRICULUM_AUTHOR: 'curriculum.author',
  CURRICULUM_REVIEW: 'curriculum.review',
  CURRICULUM_PUBLISH: 'curriculum.publish',
  QUESTION_BANK_READ: 'curriculum.questions.read',
  QUESTION_BANK_AUTHOR: 'curriculum.questions.author',
  QUESTION_BANK_IMPORT: 'curriculum.questions.import',
  QUESTION_BANK_REVIEW: 'curriculum.questions.review',
  QUESTION_BANK_APPROVE: 'curriculum.questions.approve',
} as const;

export function isFounderOrSuperAdmin(role: string | null | undefined): boolean {
  if (!role) return false;
  const norm = role.trim().toUpperCase();
  return norm === 'FOUNDER' || norm === 'SUPER_ADMIN';
}

export function isSalesRole(role: string | null | undefined): boolean {
  if (!role) return false;
  const norm = role.trim().toUpperCase();
  return norm === 'SALES_MANAGER' || norm === 'SALES_EXECUTIVE' || norm === 'TERRITORY_SUPER_ADMIN';
}

export function isImplementationRole(role: string | null | undefined): boolean {
  if (!role) return false;
  const norm = role.trim().toUpperCase();
  return norm === 'IMPLEMENTATION_MANAGER' || norm === 'IMPLEMENTATION_EXECUTIVE';
}

export function isSupportRole(role: string | null | undefined): boolean {
  if (!role) return false;
  const norm = role.trim().toUpperCase();
  return norm === 'SUPPORT_MANAGER' || norm === 'SUPPORT_EXECUTIVE';
}

export function isTaskWorkspaceRole(role: string | null | undefined): boolean {
  return ['TECHNICAL_MANAGER', 'SOFTWARE_ENGINEER', 'TECHNICAL_INTERN', 'TASK_CONTRIBUTOR'].includes(role || '');
}

export function canManageRole(managerRole: string | null | undefined, targetRole: string | null | undefined): boolean {
  if (!managerRole || !targetRole) return false;
  const m = managerRole.trim().toUpperCase();
  const t = targetRole.trim().toUpperCase();
  if (m === 'FOUNDER' || m === 'SUPER_ADMIN') {
    return t !== 'FOUNDER' && t !== 'SUPER_ADMIN';
  }
  if (m === 'SALES_MANAGER') return t === 'SALES_EXECUTIVE';
  if (m === 'IMPLEMENTATION_MANAGER') return t === 'IMPLEMENTATION_EXECUTIVE';
  if (m === 'SUPPORT_MANAGER') return t === 'SUPPORT_EXECUTIVE' || t === 'TECHNICAL_SUPPORT';
  if (m === 'TECHNICAL_MANAGER') {
    return ['SOFTWARE_ENGINEER', 'TECHNICAL_INTERN', 'TASK_CONTRIBUTOR', 'QA', 'TECHNICAL_SUPPORT', 'DEPLOYMENT_MANAGER'].includes(t);
  }
  if (m === 'DEPLOYMENT_MANAGER') return t === 'QA';
  return false;
}
