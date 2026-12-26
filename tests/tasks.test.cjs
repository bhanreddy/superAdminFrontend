const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loader, frontend, backend } = require('./helpers.cjs');
const { getEffectivePermissions, ROLE_PERMISSIONS } = require(path.join(backend, 'src/config/rbac'));
function setup() {
  const requests = [];
  const api = {};
  for (const method of ['get', 'post', 'patch'])
    api[method] = async (url, payload) => {
      requests.push({ method, url, payload });
      return { data: {} };
    };
  const load = loader({
    [path.join(frontend, 'src/api/superAdminClient.ts')]: { superAdminClient: api },
    [path.join(frontend, 'src/services/connect/files.ts')]: {},
  });
  return {
    tasks: load(path.join(frontend, 'src/api/tasks.ts')),
    roles: load(path.join(frontend, 'src/constants/rbac.ts')),
    requests,
  };
}
test('limited contributor defaults and permission catalogues agree across both repositories', () => {
  const { roles } = setup();
  const defaults = ['tasks.read', 'tasks.contribute'];
  assert.deepEqual(ROLE_PERMISSIONS[roles.ROLES.TASK_CONTRIBUTOR], defaults);
  assert.deepEqual(
    getEffectivePermissions('TASK_CONTRIBUTOR', [{ permission: 'schools.read.all', effect: 'GRANT' }]),
    defaults
  );
  const taskKeys = Object.values(roles.PERMISSIONS).filter((p) => p.startsWith('tasks.'));
  assert.deepEqual(
    taskKeys.sort(),
    getEffectivePermissions('FOUNDER')
      .filter((p) => p.startsWith('tasks.'))
      .sort()
  );
});
test('workload, filters, edits and deep links use the authenticated SuperAdmin client', async () => {
  const {
    tasks: { tasks },
    requests,
  } = setup();
  await tasks.list({ metric: 'ready', priority: 'P0', workforce: 'intern' });
  await tasks.detail('a/b');
  await tasks.edit({ id: 'task', version: 3 }, { reason: 'Batch scope approved' });
  await tasks.workload({ start: '2026-12-25', end: '2026-12-31' });
  assert.deepEqual(
    requests.map((r) => r.url),
    ['', '/a%2Fb', '/task', '/workload'].map((s) => '/api/super-admin/tasks' + s)
  );
  assert.equal(requests[2].payload.version, 3);
  assert.equal(requests[0].payload.params.workforce, 'intern');
  assert.ok(!JSON.stringify(requests).includes('school_id'));
});
test('unknown hours stay unknown and case-sensitive prerequisite IDs survive entry', () => {
  const {
    tasks: { estimate, split },
  } = setup();
  assert.equal(estimate({ hours_low: null, hours_high: null }), 'Unknown');
  assert.equal(estimate({ hours_low: 4, hours_high: 6 }), '4–6 h');
  assert.deepEqual(split(' A1, a1 , MP02, '), ['A1', 'a1', 'MP02']);
});

test('SchoolIMS surfaces a NexMaxx-only intern for access editing without making them eligible', () => {
  const { ownerChoices } = loader()(path.join(frontend, 'src/screens/tasks/owners.ts'));
  const intern = {
    id: 'intern', active: true, own: true, role: 'TECHNICAL_INTERN', workforce: 'intern',
    products: ['NexMaxx'], teams: [],
  };
  const employee = { ...intern, id: 'employee', workforce: 'employee', role: 'SOFTWARE_ENGINEER' };
  const task = { product: 'SchoolIMS', workforce: 'intern', available_owner_ids: ['employee'] };
  const people = [employee, intern];
  const choices = (admin) => ownerChoices(people, task, admin).map((c) => [c.person.id, c.eligible]);
  assert.deepEqual(choices(false), [['employee', true]]);
  assert.deepEqual(choices(true), [['intern', false], ['employee', true]]);
  intern.products.push('SchoolIMS');
  // A workload change alone must not enable preview before the new task list arrives.
  assert.deepEqual(choices(true), [['employee', true]]);
  task.available_owner_ids.push('intern');
  assert.deepEqual(choices(true), [['intern', true], ['employee', true]]);
});

test('scope hints respect team grants, unclassified technical interns and restricted directory data', () => {
  const { needsTaskAccess, ownerChoices } = loader()(path.join(frontend, 'src/screens/tasks/owners.ts'));
  const task = {
    product: 'SchoolIMS', team: 'QA', workforce: 'intern', available_owner_ids: [],
    owner_id: 'current', reviewer_id: 'reviewer',
  };
  const intern = { id: 'new', role: 'TECHNICAL_INTERN', active: true, own: true, products: [], teams: [] };
  assert.ok(needsTaskAccess(intern, task));
  assert.equal(needsTaskAccess({ ...intern, teams: ['QA'] }, task), false);
  assert.equal(needsTaskAccess({ ...intern, rights: ['tasks.admin'] }, task), false);
  const people = [
    intern,
    { ...intern, id: 'current' },
    { ...intern, id: 'reviewer' },
    { ...intern, id: 'inactive', active: false },
    { ...intern, id: 'denied', own: false },
    { ...intern, id: 'redacted', products: undefined, teams: undefined },
  ];
  assert.deepEqual(ownerChoices(people, task, true).map((c) => c.person.id), ['new']);
});

test('bulk assignment groups missing access by owner and accepts a team or product for each task', () => {
  const { coversTask, missingOwnerAccess, requiredAccess } = loader()(path.join(frontend, 'src/screens/tasks/owners.ts'));
  const first = { id: 'first', active: true, own: true, products: ['NexMaxx'], teams: [] };
  const second = { ...first, id: 'second' };
  const school = { product: 'SchoolIMS', team: 'QA' };
  const medical = { product: 'Medical POS' };
  const rows = [school, school, medical, { product: 'NexMaxx' }, medical];
  const values = rows.map((_, i) => ({ owner_id: i === 4 ? second.id : first.id }));
  const missing = missingOwnerAccess([first, second], rows, values);
  assert.deepEqual(missing.map((g) => [g.person.id, requiredAccess(g.tasks)]), [
    ['first', 'SchoolIMS or team QA, Medical POS'],
    ['second', 'Medical POS'],
  ]);
  assert.ok(missing[0].tasks.every((t) => coversTask(['Medical POS'], ['QA'], t)));
  assert.ok(!missing[0].tasks.every((t) => coversTask(['Medical POS'], [], t)));
});
