import type { TeamBrief } from '../../api/tasks';
import { ROLE_LABELS } from '../../constants/rbac';
import { Account, specialtiesFor } from './teamRoles';

// A title suggests a filter. It never selects work or changes anyone's access.
const aliases: [string, RegExp][] = [
  ['Full-stack', /\bfull[\s-]*stack\b/i],
  ['Backend', /\b(back[\s-]*end|server[\s-]*side|api)\b/i],
  ['UI / UX', /\b(ui|ux|design|designer)\b/i],
  ['QA', /\b(qa|quality assurance|tester|testing|sdet)\b/i],
  ['DevOps', /\b(dev[\s-]*ops|sre|infrastructure|cloud|deployment)\b/i],
  ['AI / ML', /\b(ai|ml|artificial intelligence|machine learning)\b/i],
  ['Mobile', /\b(mobile|android|ios|flutter|react native)\b/i],
  ['Frontend', /\b(front[\s-]*end|web|react)\b/i],
  ['Data', /\b(data|analytics|database)\b/i],
  ['Content', /\b(content|editorial)\b/i],
  ['POS', /\b(pos|point[\s-]+of[\s-]+sale)\b/i],
  ['Production', /\b(production|print|prepress)\b/i],
  ['Academic', /\b(academic|curriculum)\b/i],
  ['Tools', /\b(tools?|tooling)\b/i],
  ['Product', /\bproduct\b/i],
  ['Technical', /\b(tech|technical|engineering) (lead|manager|engineer)\b/i],
];
export function specialtyFor(title?: string | null) {
  return aliases.find(([, pattern]) => pattern.test(title || ''))?.[0] || '';
}

export function preferredSpecialty(account: Account) {
  const match = specialtyFor(account.job_title || ROLE_LABELS[account.role]);
  return specialtiesFor(account.role).includes(match) ? match : '';
}

// The intern briefs have no Backend, Full-stack, DevOps or AI / ML role.
// These explicit cross-specialty suggestions keep the brief's own role visible.
const backend: Record<string, string> = {
  SI03: 'Payment retries and ledger consistency',
  MP08: 'Import validation and duplicate handling',
  MP09: 'Stock transactions and returns',
  MP13: 'Report reconciliation',
  NX10: 'Repeatable data imports',
};
const internRelated: Record<string, Record<string, string>> = {
  Backend: backend,
  'Full-stack': { ...backend, NX04: 'Forms and sign-in flows', NM04: 'Website behaviour' },
  DevOps: {
    SI05: 'Media delivery and network recovery',
    SI19: 'App performance',
    NX04: 'Redirects and availability',
  },
  'AI / ML': { SI14: 'Reference datasets', NM21: 'Dataset mapping', NM17: 'Guided reading prototype' },
};
// Employee recommendations are independent from the intern list, including for shared specialties.
const employeeRelated: Record<string, Record<string, string>> = {
  'Full-stack': {
    SI02: 'API and role isolation',
    SI07: 'Preview and rollback',
    NX07: 'SuperAdmin redesign',
    NX08: 'Expense approval flow',
    NX11: 'Sales pipeline integration',
    SI15: 'Assessment screens and analysis',
  },
  Data: {
    NX02: 'Registry migrations',
    MP05: 'Invoice reconciliation',
    NX09: 'CRM records',
    NM22: 'Question bank import',
    SI15: 'Exam analysis',
  },
  'UI / UX': {
    NX07: 'SuperAdmin redesign',
    SI07: 'Preview workflows',
    NM16: 'Guided reading experience',
    SI26: 'Infirmary workflow',
    SI28: 'Recovery dashboard',
  },
  QA: {
    NX01: 'Release checks',
    MP07: 'Permissions and attachments',
    SI01: 'Scanner verification',
    SI02: 'API isolation tests',
    MP04: 'Concurrent checkout tests',
    SI06: 'Concurrent allocation tests',
  },
};
export function matchReason(t: TeamBrief, specialty: string) {
  if (!specialty) return '';
  if (specialtyFor(t.suggested_role) === specialty) return 'Role match';
  const related = t.workforce === 'employee' ? employeeRelated : internRelated;
  const why = related[specialty]?.[t.external_id];
  return why ? 'Related · ' + why : '';
}
export function rankedBriefs(briefs: TeamBrief[], specialty: string) {
  const rank = (t: TeamBrief) => (t.unavailable ? 2 : t.status === 'ready' ? 0 : 1);
  return briefs
    .filter((t) => !specialty || matchReason(t, specialty))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        a.priority.localeCompare(b.priority) ||
        a.external_id.localeCompare(b.external_id)
    );
}
