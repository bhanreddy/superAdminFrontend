import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import {
  tasks,
  Member,
  Task,
  TeamBrief,
  Fields,
  options,
  products,
  split,
  show,
  estimate,
  Load,
} from '../../api/tasks';
import { Action, Card, Row, Txt, Pill, Field, s, useAction, useForm } from './ui';
import { coversTask, missingOwnerAccess, ownerChoices, ownerWorkforce, requiredAccess } from './owners';
type Finish = { finish: (notice: string) => void };
export const personOptions = (people: Member[]) =>
  people.map((p) => [
    p.id,
    p.name +
      ' · ' +
      (p.workforce || 'Unclassified') +
      (p.team ? ' · ' + p.team : '') +
      ' · ' +
      (p.active ? (p.hours ?? '?') + ' h / ' + (p.capacity ?? '?') + ' h' : 'Unavailable'),
  ]);
type AssignmentProps = (
  | { rows: Task[]; recipient?: undefined; ownerOnly?: false }
  | { rows: [Task]; recipient?: undefined; ownerOnly: true }
  | { rows: TeamBrief[]; recipient: Member; ownerOnly?: false }
) & {
  load: Load;
  onPreview?: () => void;
  onAccessSaved?: () => void;
} & Finish;
export function Assign({ rows, load, finish, recipient, onPreview, ownerOnly, onAccessSaved }: AssignmentProps) {
  const { run, busy, error } = useAction(),
    [preview, setPreview] = useState<any>(null);
  const [reason, setReason] = useState(''),
    [shared, setShared] = useState<Fields>({});
  const [values, setValues] = useState(
    rows.map((t) => ({
      id: t.id,
      version: t.version,
      owner_id: ownerOnly ? '' : recipient?.id || t.owner_id,
      reviewer_id: t.reviewer_id,
      due_on: t.due_on,
      collaborators: t.collaborators,
    }))
  );
  const [expand, setExpand] = useState(rows.length === 1 ? rows[0].id : '');
  const [editing, setEditing] = useState<string>();
  const candidates = ownerOnly ? ownerChoices(load.people, rows[0], !!onAccessSaved) : [];
  const ownerReady = !ownerOnly || candidates.some((c) => c.eligible && c.person.id === values[0].owner_id);
  const missing = onAccessSaved && !(ownerOnly && ownerReady) ? missingOwnerAccess(load.people, rows, values) : [];
  const edit = missing.find(({ person }) => person.id === editing);
  if (edit && onAccessSaved)
    return (
      <View style={s.stack}>
        <Action title="Back to assignment" onPress={() => setEditing(undefined)} />
        <AccessForm
          person={edit.person}
          required={edit.tasks}
          finish={() => {
            setEditing(undefined);
            onAccessSaved();
          }}
        />
      </View>
    );
  const payload = {
    rows: values,
    reason,
    start: load.from,
    end: load.to,
    ...(recipient
      ? recipient.workforce === 'intern'
        ? { intern_id: recipient.id }
        : { employee_id: recipient.id }
      : {}),
  };
  function reviewers(i: number) {
    if (!recipient) return load.people.filter((p) => p.review);
    return load.people.filter((p) =>
      rows.every((t, n) => (i >= 0 && i !== n) || t.reviewer_ids.includes(p.id))
    );
  }
  const controls = (i: number, obj: any) => (
    <View style={s.stack}>
      {['owner_id', 'reviewer_id', 'due_on'].map((k, index) =>
        recipient && index === 0 ? null : (
          <Field
            key={k}
            label={['Owner', 'Reviewer', 'Target date'][index]}
            value={obj[k]}
            items={
              index === 2 ? undefined : personOptions(index ? reviewers(i) : load.people.filter((p) => p.own))
            }
            placeholder="YYYY-MM-DD"
            blank={index ? 'No reviewer' : 'Choose owner'}
            set={(v) => {
              if (i < 0) setShared((x) => ({ ...x, [k]: v }));
              setValues((prev) =>
                prev.map((old, n) => (i === n || i < 0 ? { ...old, [k]: v || null } : old))
              );
              setPreview(null);
            }}
          />
        )
      )}
      {!recipient && i >= 0 && (
        <>
          <Txt bold>Collaborators</Txt>
          <Row>
            {load.people
              .filter((p) => p.own && p.id !== obj.owner_id)
              .map((p) => (
                <Pill
                  key={p.id}
                  label={p.name}
                  active={obj.collaborators.includes(p.id)}
                  onPress={() => {
                    setValues((prev) =>
                      prev.map((x, n) =>
                        i === n
                          ? {
                              ...x,
                              collaborators: x.collaborators.includes(p.id)
                                ? x.collaborators.filter((id) => id !== p.id)
                                : [...x.collaborators, p.id],
                            }
                          : x
                      )
                    );
                    setPreview(null);
                  }}
                />
              ))}
          </Row>
        </>
      )}
    </View>
  );
  return (
    <View style={s.stack}>
      {recipient && (
        <Txt bold size={17}>
          {recipient.name} · {recipient.code}
        </Txt>
      )}
      {!ownerOnly && (
        <Txt muted>
          Load through {load.to} includes overdue work. Capacity covers {load.from} to {load.to}. A question
          mark means unknown.
        </Txt>
      )}
      {recipient && preview ? (
        <Action title="Edit reviewer and dates" onPress={() => setPreview(null)} disabled={busy} />
      ) : (
        <>
          {rows.length > 1 && (
            <Card>
              <Txt bold>Apply to all {rows.length} tasks</Txt>
              {controls(-1, shared)}
            </Card>
          )}
          {rows.map((t, i) => (
            <Card key={t.id}>
              <Txt bold>
                {t.external_id} · {t.title}
              </Txt>
              <Txt muted>
                {estimate(t)} · {t.suggested_role} · {t.review_role}
              </Txt>
              {ownerOnly ? (
                <>
                  <Txt>{t.product} · {t.owner ? 'Currently assigned to ' + t.owner : 'Unassigned'}</Txt>
                  {t.stage === 'parked' && <Txt muted>Assigning an owner keeps this task parked.</Txt>}
                  {!values[i].owner_id && candidates.some((c) => c.matches && !c.eligible) &&
                    !candidates.some((c) => c.matches && c.eligible) && (
                      <Txt bold>
                        No eligible {t.workforce} for {t.product}. Choose a person marked “needs access” to
                        update their task access.
                      </Txt>
                    )}
                  {candidates.length ? (
                    <Field
                      label="New owner"
                      blank="Choose one person"
                      items={candidates.map(({ person: p, eligible }) => [
                        p.id,
                        [p.name, ownerWorkforce(p), p.code, !eligible && 'needs access'].filter(Boolean).join(' · '),
                      ])}
                      value={values[i].owner_id}
                      set={(id) => {
                        if (busy) return;
                        setPreview(null);
                        setValues([
                          { ...values[i], owner_id: id, collaborators: t.collaborators.filter((v) => v !== id) },
                        ]);
                      }}
                    />
                  ) : (
                    <Txt bold>
                      No other eligible owner. Check contributor access for this product or team in Team workload.
                    </Txt>
                  )}
                </>
              ) : expand === t.id ? (
                controls(i, values[i])
              ) : (
                <Txt>
                  {load.people.find((p) => p.id === values[i].owner_id)?.name || 'Unassigned'} ·{' '}
                  {values[i].due_on || 'No date'}
                </Txt>
              )}
              {rows.length > 1 && (
                <Action
                  title={expand === t.id ? 'Collapse' : 'Adjust ' + t.external_id}
                  onPress={() => setExpand(expand === t.id ? '' : t.id)}
                />
              )}
            </Card>
          ))}
          {missing.map(({ person: p, tasks: needed }) => (
            <Card key={p.id}>
              <Txt bold>{p.name} needs task access to {requiredAccess(needed)}.</Txt>
              <Txt muted>Current products · {p.products?.join(', ') || 'None'}</Txt>
              <Action
                title="Edit task access"
                disabled={busy}
                onPress={() => {
                  setPreview(null);
                  setEditing(p.id);
                }}
              />
            </Card>
          ))}
          {!ownerOnly && (!recipient || rows.some((t) => t.due_on)) && (
            <Field
              label="Reason for changing existing deadlines"
              value={reason}
              set={(v) => {
                setReason(v);
                setPreview(null);
              }}
            />
          )}
          {(!ownerOnly || !preview || error) && (
            <Action
              title={ownerOnly ? 'Preview assignment' : 'Preview assignments'}
              primary
              disabled={busy || !ownerReady || missing.length > 0}
              onPress={() =>
                run(async () => {
                  setPreview(await tasks.post('/assign/preview', payload));
                  onPreview?.();
                })
              }
            />
          )}
        </>
      )}
      {preview && (
        <>
          <Txt size={18} bold>
            Review before saving
          </Txt>
          {preview.rows.map((r: any) => (
            <Card key={r.id}>
              <Txt bold>
                {recipient
                  ? r.external_id + ' · ' + rows.find((row) => row.id === r.id)?.title
                  : r.external_id + ' → ' + (r.owner || 'No owner')}
              </Txt>
              <Txt>
                {r.reviewer ? 'Reviewer · ' + r.reviewer : 'No reviewer'} · {r.due_on || 'No date'}
              </Txt>
              <Txt>
                By the period end · {r.load.before ?? '?'} → {r.load.after ?? '?'} h · Capacity{' '}
                {r.load.capacity ?? 'unknown'}
              </Txt>
              <Txt>
                All open estimates · {r.load.totalBefore ?? '?'} → {r.load.totalAfter ?? '?'} h ·{' '}
                {r.load.undated} undated
              </Txt>
              {r.errors.length > 0 && <Txt bold>Cannot assign · {r.errors.join(' · ')}</Txt>}
              {r.warnings.length > 0 && <Txt muted>{r.warnings.join(' · ')}</Txt>}
            </Card>
          ))}
          <Action
            primary
            disabled={busy || preview.rows.some((r: any) => r.errors.length)}
            title={rows.length === 1 ? 'Confirm assignment' : 'Confirm ' + rows.length + ' assignments'}
            onPress={() =>
              run(async () => {
                const saved = await tasks.post('/assign/confirm', { ...payload, token: preview.token });
                finish('Assigned ' + saved.rows.map((r: any) => r.external_id + ' → ' + r.owner).join(', '));
              })
            }
          />
        </>
      )}
      {error}
    </View>
  );
}
export function PlanForm({ t, finish }: { t?: Task } & Finish) {
  const init: Fields = { product: products[0], workforce: 'intern', priority: 'P1' };
  if (t)
    for (const key of [
      'external_id',
      'product',
      'team',
      'workforce',
      'priority',
      'title',
      'description',
      'scope',
      'expected_output',
      'acceptance',
      'suggested_role',
      'review_role',
      'hours_low',
      'hours_high',
    ])
      init[key] = String((t as any)[key] ?? '');
  init.depends_on = t?.depends_on.join(', ') || '';
  const { field, values: v } = useForm(init),
    { run, busy, error } = useAction();
  return (
    <View style={s.stack}>
      {!t && field('external_id', 'Task ID')}
      {field('title', 'Title')}
      <Row>
        {field('product', 'Product', { items: options(products) })}
        {field('team', 'Team (optional)')}
      </Row>
      <Row>
        {field('priority', 'Priority', { items: options(['P0', 'P1', 'P2']) })}
        {field('workforce', 'Suggested workforce', { items: options(['intern', 'employee']) })}
      </Row>
      <Row>
        {field('suggested_role', 'Suggested role')}
        {field('review_role', 'Reviewer role')}
      </Row>
      {field('description', 'Instructions', { multi: true })}
      {field('scope', 'Scope (optional)', { multi: true })}
      {field('expected_output', 'Expected output (optional)', { multi: true })}
      {field('acceptance', 'Acceptance check', { multi: true })}
      <Row>
        {field('hours_low', 'Low hours (optional)')}
        {field('hours_high', 'High hours (optional)')}
      </Row>
      {field('depends_on', 'Prerequisite IDs, comma separated')}
      {t && field('reason', 'Reason for changes')}
      {error}
      <Action
        primary
        disabled={busy}
        title={t ? 'Save changes' : 'Create task'}
        onPress={() =>
          run(async () => {
            const plan = {
              ...v,
              hours_low: v.hours_low ? Number(v.hours_low) : null,
              hours_high: v.hours_high ? Number(v.hours_high) : null,
            };
            if ([plan.hours_low, plan.hours_high].some((n) => n !== null && !Number.isFinite(n)))
              throw Error('Enter valid numeric estimates');
            const depends_on = split(v.depends_on);
            if (t) await tasks.edit(t, { plan, depends_on, reason: v.reason });
            else await tasks.post('', { ...plan, depends_on });
            finish(v.external_id + (t ? ' updated' : ' created'));
          })
        }
      />
    </View>
  );
}
export function Batches({ t, finish }: { t: Task } & Finish) {
  const { field, values } = useForm(),
    { run, busy, error } = useAction();
  return (
    <View style={s.stack}>
      <Txt>
        Enter approved volume references only. Start with one pilot volume. The parent keeps its original
        budget.
      </Txt>
      {field('external_id', 'Child ID')}
      {field('title', 'Batch label')}
      {field('volumes', 'Approved references, comma separated', { multi: true })}
      {field('approval', 'Approval reference')}
      {error}
      <Action
        primary
        disabled={busy}
        title="Add batch"
        onPress={() =>
          run(async () => {
            await tasks.post('', {
              ...values,
              parent_id: t.id,
              version: t.version,
              volumes: split(values.volumes),
            });
            finish('Batch created');
          })
        }
      />
    </View>
  );
}
export function ImportForm({ finish }: Finish) {
  const { run, busy, error } = useAction(),
    [preview, setPreview] = useState<any>(),
    [reason, setReason] = useState(''),
    [raw, setRaw] = useState('');
  return (
    <View style={s.stack}>
      <Txt bold>Technical backlog · schema v1</Txt>
      <Txt>
        Leave the field empty to preview the supplied 81 tasks. The workbook is a reference only. Existing
        progress, reviewers and target dates are preserved.
      </Txt>
      <Field
        label="Optional replacement JSON"
        multi
        value={raw}
        set={(v) => {
          setRaw(v);
          setPreview(undefined);
        }}
      />
      <Action
        title="Preview import"
        primary
        disabled={busy}
        onPress={() =>
          run(async () =>
            setPreview(await tasks.post('/import/preview', raw ? { document: JSON.parse(raw) } : {}))
          )
        }
      />
      {preview && (
        <>
          <Txt bold>
            {Object.entries(preview.counts)
              .map(([k, v]) => show(k) + ' ' + v)
              .join(' · ')}
          </Txt>
          {preview.rows.map((r: any) => (
            <View key={r.row} style={{ gap: 3 }}>
              <Txt bold>
                #{r.row} · {r.external_id} · {r.status}
              </Txt>
              <Txt muted>
                {r.error || r.title} {r.warning}
              </Txt>
              {(r.owner || r.reviewer || r.due_on) && (
                <Txt>
                  Source owner {r.owner || '—'} · Reviewer {r.reviewer || '—'} · {r.due_on}
                </Txt>
              )}
              {r.diff?.map((d: any) => (
                <Txt key={d.field}>
                  {show(d.field)} · {String(d.before)} → {String(d.after)}
                </Txt>
              ))}
            </View>
          ))}
          {preview.counts.conflict > 0 && (
            <Field label="Reason for reviewed changes" value={reason} set={setReason} />
          )}
          <Action
            title="Confirm reviewed import"
            primary
            disabled={busy || !!preview.counts.invalid || !(preview.counts.create + preview.counts.conflict)}
            onPress={() =>
              run(async () => {
                const result = await tasks.post('/import/confirm', {
                  token: preview.token,
                  reason,
                  document: raw ? JSON.parse(raw) : undefined,
                });
                finish('Import completed · Recovery ID ' + result.batch);
              })
            }
          />
        </>
      )}
      {error}
    </View>
  );
}
export function AccessForm({
  person: p,
  load,
  required,
  finish,
  chooseTasks,
  assignmentWorkforce,
}: {
  person: Member;
  required?: Task[];
  assignmentWorkforce?: string;
  load?: Load;
  chooseTasks?: () => void;
} & Finish) {
  const {
    field,
    values: v,
    set,
  } = useForm({
    workforce: required ? ownerWorkforce(p) : p.workforce || '',
    team: p.team,
    teams: p.teams?.join(', ') || '',
    capacity: p.capacity == null ? '' : String(p.capacity),
  });
  const [selected, select] = useState(required ? [] : p.products || []);
  const [teams, setTeams] = useState<string[]>([]);
  const productOptions = required ? [...new Set(required.map((t) => t.product))] : products;
  const teamOptions = required ? [...new Set(required.map((t) => t.team).filter(Boolean))] : [];
  const { run, busy, error } = useAction();
  function saveAccess(after: () => void) {
    return run(async () => {
      const changes = required
        ? { workforce: v.workforce, add_scopes: { products: selected, teams } }
        : { ...v, capacity: undefined, teams: split(v.teams), products: selected };
      await tasks.post('/access', { user_id: p.id, ...changes });
      after();
    });
  }
  return (
    <View style={s.stack}>
      <Txt bold size={18}>
        {p.name} · {p.code}
      </Txt>
      {required ? (
        <>
          <Txt>Choose task access for {requiredAccess(required)}.</Txt>
          <Txt muted>Current products · {p.products?.join(', ') || 'None'}</Txt>
          <Txt muted>Saving keeps existing access. You’ll review the assignment separately.</Txt>
        </>
      ) : load ? (
        <>
          <Txt>
            Grant task permissions in Team Management. Choose products or teams below to limit access.
          </Txt>
          <Txt muted>{p.rights?.join(' · ') || 'No task permissions'}</Txt>
        </>
      ) : (
        <Txt muted>
          Home team is for the directory. Access comes from authorised products and additional team scopes.
        </Txt>
      )}
      {(!required || !p.workforce) && field('workforce', 'Workforce', {
        items: options(['intern', 'employee']),
        blank: 'Choose classification',
      })}
      {!required && field('team', 'Home team')}
      {!required && field(
        'employee_code',
        p.employee ? 'Payroll code (linked, leave blank to keep)' : 'Payroll code (optional)'
      )}
      <Txt bold>{required ? 'Add product access' : 'Authorised products'}</Txt>
      <Row>
        {productOptions.map((k) => (
          <Pill
            key={k}
            label={k}
            active={selected.includes(k)}
            onPress={() => select(selected.includes(k) ? selected.filter((v) => v !== k) : [...selected, k])}
          />
        ))}
      </Row>
      {!required && field('teams', 'Additional team scopes, comma separated')}
      {!!teamOptions.length && (
        <>
          <Txt bold>Add team access</Txt>
          <Row>
            {teamOptions.map((k) => (
              <Pill
                key={k}
                label={k}
                active={teams.includes(k)}
                onPress={() => setTeams(teams.includes(k) ? teams.filter((v) => v !== k) : [...teams, k])}
              />
            ))}
          </Row>
        </>
      )}
      {chooseTasks && !p.own && (
        <Txt bold>To assign work, grant tasks.read and tasks.contribute under Overrides on this account.</Txt>
      )}
      {chooseTasks && v.workforce !== assignmentWorkforce && (
        <Txt bold>
          Choose {assignmentWorkforce === 'intern' ? 'Intern' : 'Employee'} to assign these briefs.
        </Txt>
      )}
      {chooseTasks && (
        <Action
          title="Save access & choose tasks"
          primary
          disabled={
            busy ||
            !p.own ||
            v.workforce !== assignmentWorkforce ||
            (!selected.length && !split(v.teams).length)
          }
          onPress={() => saveAccess(chooseTasks)}
        />
      )}
      <Action
        title="Save access"
        primary={!chooseTasks}
        disabled={busy || !v.workforce || required?.some((t) => !coversTask(selected, teams, t))}
        onPress={() => saveAccess(() => finish('Access updated'))}
      />
      {load && (
        <>
          {field('capacity', 'Available hours · ' + load.from + ' to ' + load.to)}
          <Action
            title="Save capacity"
            disabled={busy || !v.capacity}
            onPress={() =>
              run(async () => {
                await tasks.post('/access', {
                  user_id: p.id,
                  capacity: Number(v.capacity),
                  start: load.from,
                  end: load.to,
                });
                finish('Capacity updated');
              })
            }
          />
        </>
      )}
      {error}
    </View>
  );
}
