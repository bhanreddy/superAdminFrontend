import type { Member, Task } from '../../api/tasks';

export function ownerWorkforce(p: Member) {
  return p.workforce || (p.role === 'TECHNICAL_INTERN' ? 'intern' : '');
}

export function coversTask(products: string[], teams: string[], t: Task) {
  return products.includes(t.product) || !!(t.team && teams.includes(t.team));
}

// Only task admins receive product and team grants in the workload response.
// Use them to explain a missing scope, never to authorise an assignment.
export function needsTaskAccess(p: Member, t: Task) {
  return (
    p.active && p.own && !!p.products && !!p.teams &&
    !p.rights?.includes('tasks.admin') && !coversTask(p.products, p.teams, t)
  );
}

export function missingOwnerAccess(people: Member[], tasks: Task[], values: { owner_id: string }[]) {
  const members = new Map(people.map((p) => [p.id, p]));
  const missing = new Map<string, { person: Member; tasks: Task[] }>();
  tasks.forEach((t, i) => {
    const person = members.get(values[i].owner_id);
    if (!person || !needsTaskAccess(person, t)) return;
    const group = missing.get(person.id) || { person, tasks: [] };
    group.tasks.push(t);
    missing.set(person.id, group);
  });
  return [...missing.values()];
}

export function requiredAccess(tasks: Task[]) {
  return [...new Set(tasks.map((t) => t.product + (t.team ? ' or team ' + t.team : '')))].join(', ');
}

export function ownerChoices(people: Member[], task: Task, canEditAccess: boolean) {
  const eligible = new Set(task.available_owner_ids);
  return people
    .filter((p) => p.active && p.own && p.id !== task.reviewer_id && p.id !== task.owner_id)
    .filter((p) => eligible.has(p.id) || (
      canEditAccess && ownerWorkforce(p) === task.workforce && needsTaskAccess(p, task)
    ))
    .map((person) => ({
      person,
      matches: ownerWorkforce(person) === task.workforce,
      eligible: eligible.has(person.id),
    }))
    .sort((a, b) => Number(b.matches) - Number(a.matches) || Number(b.eligible) - Number(a.eligible));
}
