import React from 'react';
import { usePathname } from 'expo-router';
import { SALES_ROLES } from '../../content/salesPlaybook';
import type { Role } from '../../constants/rbac';
import { PERMISSIONS, ROLES } from '../../constants/rbac';
import { useAuth } from '../../hooks/useAuth';
import { RouteGuard } from './RouteGuard';

type RoutePolicy =
  | { pattern: RegExp; allowedRoles: Role[] }
  | { pattern: RegExp; founderOnly: true }
  | { pattern: RegExp; superAdminOnly: true }
  | { pattern: RegExp; permission: string }
  | { pattern: RegExp; anyPermissions: string[] }
  | { pattern: RegExp; publicForAuthenticated: true };

/**
 * Central route policy for the single SuperAdmin application. Unknown routes
 * fail closed to Founder access until a policy is explicitly added.
 */
const ROUTE_POLICIES: RoutePolicy[] = [
  { pattern: /^\/tasks(?:\/.*)?$/, permission: PERMISSIONS.TASKS_READ },
  { pattern: /^\/console\/revenue-os(?:\/.*)?$/, superAdminOnly: true },
  {pattern:/^\/question-bank(?:\/.*)?$/,permission:PERMISSIONS.QUESTION_BANK_READ},
  { pattern: /^\/notifications\/?$/, allowedRoles: Object.values(ROLES) },
  { pattern: /^\/connect\/?$/, allowedRoles: Object.values(ROLES) },
  { pattern: /^\/account\/?$/, allowedRoles: Object.values(ROLES).filter((role) => role !== 'CA' && role !== 'CA_LEAD') },
  {pattern:/^\/(?:media-qr|smartqr)\/?$/,founderOnly:true},
  { pattern: /^\/sales\/(?:pipeline|performance|deal\/[^/]+)\/?$/, allowedRoles: [...SALES_ROLES, 'TERRITORY_SUPER_ADMIN'] },
  { pattern: /^\/sales\/operations\/?$/, allowedRoles: [...SALES_ROLES] },
  { pattern: /^\/sales\/approvals\/?$/, allowedRoles: ['SALES_MANAGER'] },
  { pattern: /^\/field(?:\/.*)?$/, allowedRoles: [...SALES_ROLES] },
  { pattern: /^\/sales\/(?:playbook|training|pricing)\/?$/, allowedRoles: [...SALES_ROLES, 'TERRITORY_SUPER_ADMIN'] },
  { pattern: /^\/$/, publicForAuthenticated: true },
  { pattern: /^\/schools\/add\/?$/, permission: PERMISSIONS.SCHOOLS_CREATE },
  { pattern: /^\/schools\/[^/]+\/features\/?$/, permission: PERMISSIONS.CONFIGS_MODIFY },
  { pattern: /^\/schools\/[^/]+\/app-config\/?$/, permission: PERMISSIONS.CONFIGS_MODIFY },
  { pattern: /^\/schools\/[^/]+\/build-config\/?$/, permission: PERMISSIONS.BUILDS_READ },
  { pattern: /^\/schools\/[^/]+\/setup-guide\/?$/, permission: PERMISSIONS.CONFIGS_READ },
  {
    pattern: /^\/schools(?:\/.*)?$/,
    anyPermissions: [PERMISSIONS.SCHOOLS_READ_ALL, PERMISSIONS.SCHOOLS_READ_ASSIGNED],
  },
  { pattern: /^\/students\/import\/?$/, permission: PERMISSIONS.STUDENTS_IMPORT },
  { pattern: /^\/students(?:\/.*)?$/, permission: PERMISSIONS.STUDENTS_READ_ASSIGNED },
  {
    pattern: /^\/users(?:\/.*)?$/,
    anyPermissions: [PERMISSIONS.USERS_MANAGE, PERMISSIONS.USERS_READ_TEAM],
  },
  { pattern: /^\/requirements(?:\/.*)?$/, permission: PERMISSIONS.REQUIREMENTS_READ },
  { pattern: /^\/complaints(?:\/.*)?$/, permission: PERMISSIONS.COMPLAINTS_READ },
  { pattern: /^\/checklist(?:\/.*)?$/, permission: PERMISSIONS.CHECKLIST_READ },
  {
    pattern: /^\/(?:console|admins|clusters|manage-content|content-programs|medical|microservices|messenger|whatsapp)(?:\/.*)?$/,
    founderOnly: true,
  },
];

export function AppRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const { role, isFounder, permissions } = useAuth();
  if (/^\/territory(?:\/.*)?$/.test(pathname)) {
    if (role === 'TERRITORY_SUPER_ADMIN' || (role === 'SALES_EXECUTIVE' && /^\/territory\/?$/.test(pathname))) return <>{children}</>;
    return <RouteGuard requiredPermission={PERMISSIONS.TERRITORY_MANAGE}>{children}</RouteGuard>;
  }
  if (role === 'TERRITORY_SUPER_ADMIN' && /^\/field\/planner\/?$/.test(pathname)) return <>{children}</>;
  if (/^\/books\/access\/?$/.test(pathname)) return <RouteGuard allowedRoles={['CA_LEAD']}>{children}</RouteGuard>;
  if (/^\/books\/account\/?$/.test(pathname)) return <RouteGuard allowedRoles={['CA', 'CA_LEAD']}>{children}</RouteGuard>;
  if (/^\/books\/?$/.test(pathname) && (isFounder || (role === 'CA' || role === 'CA_LEAD') || permissions.some(p => p.startsWith('books.')))) return <>{children}</>;
  const policy = ROUTE_POLICIES.find((candidate) => candidate.pattern.test(pathname));

  if (!policy || 'founderOnly' in policy) {
    return <RouteGuard founderOnly>{children}</RouteGuard>;
  }
  if ('superAdminOnly' in policy) {
    return <RouteGuard superAdminOnly>{children}</RouteGuard>;
  }
  if ('allowedRoles' in policy) {
    return <RouteGuard allowedRoles={policy.allowedRoles}>{children}</RouteGuard>;
  }
  if ('permission' in policy) {
    return <RouteGuard requiredPermission={policy.permission}>{children}</RouteGuard>;
  }
  if ('anyPermissions' in policy) {
    return <RouteGuard anyPermissions={policy.anyPermissions}>{children}</RouteGuard>;
  }
  return <>{children}</>;
}
