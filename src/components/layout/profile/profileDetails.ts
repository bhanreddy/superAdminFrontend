export interface WorkspaceProfileProps {
  name: string;
  email?: string;
  role?: string;
  workspace?: string;
  employeeId?: string | null;
  accountId: string;
  compact: boolean;
  onChangePassword?: () => void;
}

export const lanyardBrand = 'NEXSYRUS';

export function profileDetails({ name, email, role, workspace, employeeId, accountId }: WorkspaceProfileProps) {
  const fields: [string, string | null | undefined][] = [
    ['Name', name], ['Email', email], ['Role', role], ['Workspace', workspace],
    ['Employee ID', employeeId], ['Account ID', accountId],
  ];
  return fields.filter(([, value]) => Boolean(value));
}

export function profileInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase();
}
