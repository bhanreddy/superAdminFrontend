// Synthetic data only. The preview client rejects every write.
export function salesFixture(url, { params = {} } = {}) {
  const query = new URLSearchParams(location.search);
  const role = query.get('role');
  const review = ['FOUNDER', 'SUPER_ADMIN'].includes(role);
  const manage = review || role === 'SALES_MANAGER';
  const assigned = role === 'TERRITORY_SUPER_ADMIN' || query.get('assigned') === '1';
  const permissions = {
    manage,
    review,
    review_losses: manage,
    write: true,
    assign: manage,
    capture: true,
    pilot: true,
  };
  const rep = { id: '101', owner_id: '101', name: 'QA Demo User', role };
  const date = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const due_at = new Date(Date.now() + 3600000).toISOString();
  const account = {
    account_id: '101',
    school_name: 'Cedar Grove Academy',
    priority: 'A',
    source_id: 'QA-101',
    mandal: 'Maddur',
    district: 'Siddipet',
    pin_state: 'VERIFIED',
    has_mobile: true,
    locality: 'Central Road',
    current_rep: 'QA Demo User',
  };
  const lead = {
    id: '101',
    version: 1,
    name: account.school_name,
    stage: 'CONTACTED',
    priority: 'HIGH',
    outcome: 'OPEN',
    currency: 'INR',
    owner: rep.name,
    assigned_to: rep.id,
    amount: 240000,
    next: '201',
    title: 'Call the principal',
    due_at,
  };
  const row = { ...account, id: '201', kind: 'APPOINTMENT', detail: 'Campus visit', at: due_at };
  const day = {
    id: '101',
    date,
    source_label: rep.name,
    status: 'PLANNED',
    territory_hub: 'Maddur',
    planned_count: 1,
  };
  switch (url.replace('/api/super-admin/', '')) {
    case 'sales/opportunities':
      return {
        permissions,
        team: [rep],
        open: 24,
        overdue: 3,
        today: 8,
        attention: 5,
        quotes: 3,
        reviews: 2,
        team_reviews: 1,
        demos: 4,
        expiring: 2,
        failed: 0,
        value: { INR: '1840000' },
        stages: { NEW: 8, CONTACTED: 12, QUALIFIED: 4 },
        total: 1,
        rows: [lead],
      };
    case 'sales/opportunities/101':
      return {
        lead,
        permissions,
        team: [rep],
        stages: [{ code: 'QUALIFIED', label: 'Qualified', entry_requirements: {} }],
        contacts: [],
        tasks: [{ id: lead.next, title: lead.title, due_at, status: 'OPEN', row_version: 1 }],
        proposals: [],
        reviews: [],
        demos: [],
        activities: [],
        pilots: [],
        history: [],
        milestones: { contacted: true },
        school: { students: 300 },
      };
    case 'sales/performance':
      return {
        manage,
        start: date,
        team: [{ ...rep, goals: { wins: 10 }, actual: { wins: 6 } }],
        forecast: [{ confidence: 'COMMIT', deals: 4, currency: 'INR', amount: '120000' }],
        losses: [],
      };
    case 'sales/followups':
    case 'territory/assets':
      return [];
    case 'field/today':
      return { visits: [{ ...row, status: 'PLANNED', appointment_at: due_at }] };
    case 'territory/today':
      return {
        date,
        manager: manage,
        label: assigned ? rep.name : null,
        budget_approver: review,
        target: 10,
        conversions: [{ rep: rep.name, won: 6 }],
        campus: { schools: 64, verified: 32, candidates: 12 },
        workload: { overdue: 0, appointments: 1, first_contacts: 12 },
        next_field_day: { id: '101', date, hub: 'Maddur', stops: 1, released: false },
        rows: !params.kind || params.kind === row.kind ? [row] : [],
      };
    case 'territory/schools':
      return { rows: [account], next: null };
    case 'territory/schools/mandals':
      return ['Maddur'];
    case 'territory/schools/101':
      return {
        ...account,
        mobile: '0000000000',
        opportunity: { id: lead.id, task_id: lead.next, title: lead.title, due_at },
        contacts: [],
        visits: [],
        sources: [],
        followups: [],
        demos: [],
        events: [],
      };
    case 'territory/days':
      return [day];
    case 'territory/days/101':
      return {
        day,
        stops: [{ ...account, school_account_id: '101', id: '101', status: 'PLANNED' }],
        budget: { fuel_rate: 103, fuel_rate_label: 'QA rate' },
      };
  }
}
