const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loader, frontend, backend } = require('./helpers.cjs');
const server = require(path.join(backend, 'src/config/rbac'));
const load = loader();
const rbac = load(path.join(frontend, 'src/constants/rbac.ts'));
const { groups, managerChoices, territoryField, titlesFor, suggestedWorkforce } = load(
  path.join(frontend, 'src/screens/team/teamRoles.ts')
);

test('team roles, scoped access and manager rules agree with the API', () => {
  const roles = groups.flatMap((g) => g.roles);
  assert.equal(roles.length, new Set(roles).size);
  for (const role of roles) {
    assert.equal(server.ROLES[role], role);
    assert.ok(rbac.ROLE_LABELS[role] && rbac.ROLE_BADGE_COLORS[role]);
    assert.equal(rbac.isTaskWorkspaceRole(role), server.TASK_WORKSPACE_ROLES.has(role));
    for (const parent of Object.values(server.ROLES)) {
      assert.equal(
        rbac.canManageRole(parent, role),
        server.canManageRole(parent, role),
        parent + ' to ' + role
      );
    }
  }
  for (const role of ['TECHNICAL_INTERN', 'SOFTWARE_ENGINEER', 'TECHNICAL_MANAGER']) {
    const perms = server.getEffectivePermissions(role, [{ permission: 'schools.read.all', effect: 'GRANT' }]);
    assert.deepEqual(perms, [
      'tasks.read',
      'tasks.contribute',
      ...(role === 'TECHNICAL_MANAGER' ? ['tasks.manage', 'tasks.review'] : []),
    ]);
  }
});
test('technical roles keep the appropriate manager and have editable specialist title suggestions', () => {
  const users = [
    { id: 'founder', role: 'FOUNDER', status: 'ACTIVE' },
    { id: 'sales', role: 'SALES_MANAGER', status: 'ACTIVE' },
    { id: 'tech', role: 'TECHNICAL_MANAGER', status: 'ACTIVE' },
    { id: 'inactive', role: 'TECHNICAL_MANAGER', status: 'INACTIVE' },
  ];
  assert.deepEqual(
    managerChoices(users, 'TECHNICAL_INTERN').map((u) => u.id),
    ['founder', 'tech']
  );
  assert.deepEqual(
    managerChoices(users, 'SOFTWARE_ENGINEER', 'tech').map((u) => u.id),
    ['founder']
  );
  assert.deepEqual(
    managerChoices(users, 'SALES_EXECUTIVE').map((u) => u.id),
    ['founder', 'sales']
  );
  assert.ok(titlesFor('TECHNICAL_INTERN').some((t) => t.title === 'Mobile Intern'));
  assert.ok(titlesFor('SOFTWARE_ENGINEER').some((t) => t.title === 'Backend Engineer'));
  assert.ok(titlesFor('QA').some((t) => t.title === 'QA Automation Engineer'));
  assert.ok(titlesFor('DEPLOYMENT_MANAGER').some((t) => t.title === 'Release Manager'));
  assert.ok(titlesFor('TECHNICAL_SUPPORT').some((t) => t.title === 'Integration Support Engineer'));
  assert.equal(suggestedWorkforce('TECHNICAL_INTERN'), 'intern');
  assert.equal(suggestedWorkforce('SOFTWARE_ENGINEER'), 'employee');
  assert.equal(suggestedWorkforce('TASK_CONTRIBUTOR'), '');
});
test('technical accounts omit territory, sales role changes clear it, and sales edits preserve it', () => {
  assert.deepEqual(territoryField('TECHNICAL_INTERN', 'West'), {});
  assert.deepEqual(territoryField('SOFTWARE_ENGINEER', 'West', 'SALES_EXECUTIVE'), { territory: null });
  assert.deepEqual(territoryField('SALES_EXECUTIVE', ' West '), { territory: 'West' });
});

test('every technical intern specialty can find relevant original briefs without mutating task data', () => {
  const { specialtyFor, matchReason, rankedBriefs } = load(
    path.join(frontend, 'src/screens/team/briefMatches.ts')
  );
  const original = require(path.join(backend, 'src/data/NexSyrus_SuperAdmin_Tasks.json')).tasks.filter(
    (t) => t.workforce === 'intern'
  );
  const briefs = Object.freeze(
    original.map((t) =>
      Object.freeze({
        ...t,
        status: t.depends_on.length ? 'waiting' : 'ready',
        unavailable: t.stage === 'parked' ? 'parked' : null,
      })
    )
  );
  const codes = (s) => rankedBriefs(briefs, s).map((t) => t.external_id);
  for (const { name, title } of titlesFor('TECHNICAL_INTERN')) {
    assert.equal(specialtyFor(title), name);
    assert.ok(codes(name).length > 0, name);
  }
  assert.equal(specialtyFor('Android Developer Intern'), 'Mobile');
  assert.equal(specialtyFor('React Native Intern'), 'Mobile');
  assert.equal(specialtyFor('Unknown specialty'), '');
  assert.equal(codes('').length, 38);
  assert.deepEqual(codes('Mobile'), ['SI19', 'NM13', 'NM17']);
  assert.deepEqual(codes('Frontend').sort(), ['NM04', 'NX04']);
  assert.deepEqual(codes('UI / UX'), ['NX06']);
  assert.ok(codes('Data').includes('MP02'));
  assert.ok(codes('QA').includes('MP01'));
  assert.match(
    matchReason(
      briefs.find((t) => t.external_id === 'SI03'),
      'Backend'
    ),
    /^Related/
  );
  assert.equal(
    matchReason(
      briefs.find((t) => t.external_id === 'SI03'),
      'QA'
    ),
    'Role match'
  );
  assert.equal(
    rankedBriefs([{ ...briefs[0], unavailable: 'Taken' }, briefs[2]], 'QA')[0].external_id,
    'SI03'
  );
});

test('all 43 employee briefs match their source specialty with separate related work for custom titles', () => {
  const { preferredSpecialty, specialtyFor, rankedBriefs, matchReason } = load(
    path.join(frontend, 'src/screens/team/briefMatches.ts')
  );
  const briefs = require(path.join(backend, 'src/data/NexSyrus_SuperAdmin_Tasks.json')).tasks.filter(
    (t) => t.workforce === 'employee'
  );
  const roles = ['SOFTWARE_ENGINEER', 'TECHNICAL_MANAGER'];
  assert.equal(briefs.length, 43);
  for (const role of roles) {
    assert.equal(suggestedWorkforce(role), 'employee');
    const labels = titlesFor(role);
    for (const { name, title } of labels) {
      assert.equal(preferredSpecialty({ role, job_title: title }), name);
      assert.ok(rankedBriefs(briefs, name).length > 0, title);
    }
    for (const t of briefs) {
      const specialty = specialtyFor(t.suggested_role);
      assert.ok(
        labels.some((item) => item.name === specialty),
        t.suggested_role
      );
      assert.equal(matchReason(t, specialty), 'Role match');
    }
  }
  assert.equal(rankedBriefs(briefs, 'Backend').length, 12);
  assert.equal(rankedBriefs(briefs, 'Mobile').length, 5);
  assert.equal(rankedBriefs(briefs, 'Technical')[0].external_id, 'NX01');
  assert.equal(preferredSpecialty({ role: 'TECHNICAL_MANAGER' }), 'Technical');
  assert.equal(preferredSpecialty({ role: 'SOFTWARE_ENGINEER' }), '');
  assert.equal(preferredSpecialty({ role: 'TECHNICAL_INTERN', job_title: 'POS lead' }), '');
  assert.match(
    matchReason(
      briefs.find((t) => t.external_id === 'SI02'),
      'QA'
    ),
    /^Related/
  );
  assert.equal(
    preferredSpecialty({ role: 'SOFTWARE_ENGINEER', job_title: 'Senior Web Developer' }),
    'Frontend'
  );
  assert.equal(suggestedWorkforce('SALES_EXECUTIVE'), '');
});
