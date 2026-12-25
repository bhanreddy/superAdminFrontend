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
