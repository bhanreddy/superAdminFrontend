import React, { useState, useCallback } from 'react';
import { View, ScrollView, Linking, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../../hooks/useAuth';
import { Drawer } from '../../components/ui/Drawer';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { tasks, Task, Fields, Load, show, options, estimate, problem } from '../../api/tasks';
import { Pill, Row, Action, Txt, Card, Tag, s, useAction, useForm } from './ui';
import { Assign, Batches, PlanForm } from './Forms';
import { age } from './Workspace';
const labels: Fields = {
  start: 'Start work',
  progress: 'Log progress',
  comment: 'Comment',
  link: 'Add evidence link',
  check: 'Add checklist item',
  block: 'Report blocker',
  submit: 'Submit for review',
  accept: 'Accept',
  return: 'Request changes',
  park: 'Park',
  reactivate: 'Reactivate',
  archive: 'Archive',
  restore: 'Restore',
  reopen: 'Reopen',
  assign: 'Assign work',
  plan: 'Edit plan',
  batch: 'Add volume or batch',
};
type Operation = (action: string, data?: object) => Promise<void>;
function ActionForm({ kind: k, t, me, send }: { kind: string; t: Task; me: string; send: Operation }) {
  const { field, values: v } = useForm({
      outcome: 'delivered',
      severity: 'medium',
      responsible: t.owner_id || '',
    }),
    { run, busy, error } = useAction();
  const [checks, setChecks] = useState<string[]>([]);
  const review = k === 'return' || k === 'accept';
  const people = [t.owner_id, t.reviewer_id, ...t.collaborators]
    .map((id, i) => [id, [t.owner, t.reviewer, ...t.collaborator_names][i]])
    .filter((x) => !!x[0]);
  return (
    <View style={s.stack}>
      <Txt bold>
        {t.external_id} · {t.title}
      </Txt>
      {k === 'progress' && (
        <>
          {field('completed', 'Completed work', { multi: true })}
          {field('next', 'Next step', { multi: true })}
          <Row>
            {field('effort', 'Hours spent this update')}
            {field('remaining', 'Remaining hours (optional)')}
          </Row>
        </>
      )}
      {k === 'check' && field('label', 'Checklist item')}
      {k === 'comment' && field('comment', 'Comment', { multi: true })}
      {k === 'link' && field('link', 'Private HTTPS evidence URL', { placeholder: 'https://…' })}
      {k === 'block' && (
        <>
          {field('reason', 'Blocker', { multi: true })}
          {field('responsible', 'Responsible participant', { items: people })}
          {field('check_on', 'Next check', { placeholder: 'YYYY-MM-DD' })}
        </>
      )}
      {k === 'submit' && (
        <>
          {field('output', 'What changed?', { multi: true })}
          {field('result', 'Documented test result', {
            multi: true,
            placeholder: 'Required if no evidence is attached',
          })}
          {field('outcome', 'Verification', {
            items: [
              ['delivered', 'Deliverable ready'],
              ['passed', 'Existing behaviour verified'],
              ['failed', 'Issue reproduced'],
            ],
          })}
          {v.outcome === 'failed' && (
            <>
              {field('reproduction', 'Reproduction steps', { multi: true })}
              {field('severity', 'Severity', { items: options(['low', 'medium', 'high', 'critical']) })}
              {field('follow_up', 'Linked repair task ID')}
            </>
          )}
          {t.parent_code === 'NM12' && (
            <>
              <Txt bold>Confirm coverage for every volume</Txt>
              <Row>
                {['single-sided', 'mirrored', 'cutting proof', 'digital'].map((name) => (
                  <Pill
                    key={name}
                    label={name}
                    active={checks.includes(name)}
                    onPress={() =>
                      setChecks(checks.includes(name) ? checks.filter((c) => c !== name) : [...checks, name])
                    }
                  />
                ))}
              </Row>
            </>
          )}
        </>
      )}
      {review && (
        <>
          {field('comment', k === 'return' ? 'Required changes' : 'Decision notes (optional)', { multi: true })}
          {me !== t.reviewer_id && field('override', 'Reason for acting as another lead')}
          {k === 'accept' &&
            t.parent_code === 'NM10' &&
            field('recheck', 'NM10 independent correction check', { multi: true })}
          <Txt muted>Approval covers this task only. Printing and deployment require separate authorisation.</Txt>
        </>
      )}
      {['reopen', 'park', 'reactivate', 'archive', 'restore'].includes(k) &&
        field('reason', 'Reason', { multi: true })}
      {error}
      <Action
        primary
        disabled={busy}
        title={labels[k]}
        onPress={() =>
          run(async () => {
            if (['effort', 'remaining'].some((key) => v[key] && !Number.isFinite(Number(v[key]))))
              throw Error('Enter hours as numbers');
            await send(k, {
              ...v,
              effort: Number(v.effort || 0),
              remaining: v.remaining ? Number(v.remaining) : null,
              exports: checks,
            });
          })
        }
      />
    </View>
  );
}
function historyText(data: Record<string, any>) {
  return Object.entries(data)
    .filter(([, v]) => v !== null && v !== '' && v !== undefined && (!Array.isArray(v) || v.length > 0))
    .filter(([k]) => !['responsible'].includes(k))
    .map(
      ([k, v]) =>
        show(k) +
        ' · ' +
        (k === 'evidence' ? v.length + ' files / links' : Array.isArray(v) ? v.join(', ') : String(v))
    )
    .join('\n');
}
export default function Detail() {
  const { can } = useAuth();
  const id = String(useLocalSearchParams().id),
    router = useRouter(),
    wide = useWindowDimensions().width >= 1150;
  const [t, set] = useState<Task>(),
    [me, setMe] = useState(''),
    [panel, open] = useState(''),
    [load, setLoad] = useState<Load>(),
    [err, setErr] = useState(''),
    [revision, refresh] = useState(0);
  const { error, busy, run } = useAction();
  useFocusEffect(
    useCallback(() => {
      let live = true;
      setErr('');
      tasks
        .detail(id)
        .then((d) => {
          if (live) {
            set(d);
            setMe(d.me || '');
          }
        })
        .catch((e) => {
          if (live) {
            set(undefined);
            setErr(problem(e));
          }
        });
      return () => {
        live = false;
      };
    }, [id, revision])
  );
  function finish() {
    open('');
    refresh((x) => x + 1);
  }
  if (!t || t.id !== id)
    return (
      <View style={s.stack}>
        <Action title="Back to tasks" onPress={() => router.replace('/(app)/tasks' as any)} />
        {err ? <Txt>{err}</Txt> : <ActivityIndicator />}
      </View>
    );
  const send: Operation = async (action, values = {}) => {
    await tasks.post('/' + t.id + '/action', { version: t.version, action, ...values });
    finish();
  };
  const act = (kind: string, primary = false, title?: string) => (
    <Action
      key={kind}
      title={title || labels[kind]}
      primary={primary}
      disabled={busy}
      onPress={() => {
        if (kind === 'start') run(() => send('start'));
        else if (kind === 'assign')
          run(async () => {
            setLoad(await tasks.workload());
            open('assign');
          });
        else open(kind);
      }}
    />
  );
  const writable = t.active && t.contribute && ['in_progress', 'blocked', 'changes_requested'].includes(t.stage);
  const book = ['NM10', 'NM12'].includes(t.external_id);
  const submissions = t.history.filter((h) => h.kind === 'submit');
  const latest = submissions[0]?.details;
  const actions = (
    <Card>
      <Txt size={17} bold>
        Next actions
      </Txt>
      {!!t.waiting_on.length && <Txt>Waiting on {t.waiting_on.join(', ')}</Txt>}
      {t.revalidate && <Txt bold>Prerequisites changed. Revalidation is required.</Txt>}
      {t.blocker && (
        <Txt>
          Blocked · {t.blocker.reason} · {t.blocker.name} · Check {t.blocker.check_on}
        </Txt>
      )}
      {!!t.next_step && <Txt>Next · {t.next_step}</Txt>}
      {!!t.feedback && <Txt>Review feedback · {t.feedback}</Txt>}
      {t.valid && (
        <Txt>
          Accepted by {t.approver_name} · {new Date(t.completed_at).toLocaleString()}
        </Txt>
      )}
      <Row>
        {t.active &&
          t.contribute &&
          !t.waiting_on.length &&
          (['queued', 'blocked', 'changes_requested'].includes(t.stage) || (t.stage === 'done' && t.revalidate)) &&
          act('start', true, t.stage === 'queued' ? 'Start work' : 'Resume work')}
        {writable && (
          <>
            {act('progress', true)}
            {act('comment')}
            {t.stage !== 'blocked' && act('block')}
            {t.stage !== 'blocked' && act('submit')}
          </>
        )}
        {t.review && t.active && t.stage === 'in_review' && (
          <>
            {!t.revalidate && !t.waiting_on.length && act('accept', true)}
            {act('return')}
          </>
        )}
      </Row>
      {t.manage && (
        <>
          <Txt bold>Manage</Txt>
          <Row>
            {t.archived ? (
              act('restore')
            ) : (
              <>
                {t.stage === 'done'
                  ? act('reopen')
                  : t.stage === 'parked'
                  ? act('reactivate')
                  : t.stage !== 'in_review' && (
                      <>
                        {act('assign', true)}
                        {act('park')}
                        {book && act('batch')}
                      </>
                    )}
                {!t.parent_id && !['done', 'in_review'].includes(t.stage) && act('plan')}
                {act('archive')}
              </>
            )}
          </Row>
        </>
      )}
      {error}
    </Card>
  );
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          title={t.external_id + ' · ' + t.product}
          showBack
          rightAction={<Action title="Refresh" onPress={finish} />}
        />
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16, alignItems: 'stretch' }}>
          <View style={[s.stack, wide && { flex: 1 }]}>
            <Card>
              <Row>
                <Tag value={t.priority} />
                <Tag value={t.status} />
                {t.overdue && <Tag value="overdue" />}
                <Txt muted>
                  {show(t.workforce)} · {t.suggested_role}
                </Txt>
              </Row>
              <Txt size={22} bold>
                {t.title}
              </Txt>
              {(['description', 'scope', 'expected_output', 'acceptance'] as const).map((k) => (
                <View key={k} style={{ gap: 4 }}>
                  <Txt bold>
                    {k === 'description' ? 'Instructions' : k === 'acceptance' ? 'Acceptance check' : show(k)}
                  </Txt>
                  <Txt>{t[k] || 'Unspecified'}</Txt>
                </View>
              ))}
              <Txt muted size={13}>
                {t.basis || 'Local plan'}
                {t.source_ref ? ' · Guide ' + t.source_ref : ''} · Prerequisites ·{' '}
                {t.depends_on.join(', ') || 'None'}
              </Txt>
            </Card>
            {!wide && actions}
            {book && (
              <Card>
                <Txt bold>
                  Approved batches · {t.children.flatMap((ch) => ch.volumes).length} / 96 volumes listed
                </Txt>
                <Txt muted>
                  Approve a single pilot volume before expanding. Record references only, without QR values.
                </Txt>
                {t.children.map((ch) => (
                  <Pill
                    key={ch.id}
                    label={ch.external_id + ' · ' + ch.title + ' · ' + show(ch.status)}
                    onPress={() => router.push(('/(app)/tasks/' + ch.id) as any)}
                  />
                ))}
              </Card>
            )}
            {latest && (
              <Card>
                <Txt size={17} bold>
                  Latest submission · {submissions.length}
                </Txt>
                <Txt muted>
                  Submitted {age(submissions[0].created_at)} ago by {submissions[0].actor}
                </Txt>
                <Txt>{latest.output}</Txt>
                <Txt>{latest.result || 'See linked evidence'}</Txt>
                <Txt bold>{show(latest.outcome)}</Txt>
                {latest.reproduction && (
                  <Txt>
                    {latest.severity} · {latest.reproduction} · Repair {latest.follow_up}
                  </Txt>
                )}
                {submissions.length > 1 && (
                  <>
                    <Txt bold>Changed since last review · {latest.changed.map(show).join(', ') || 'None'}</Txt>
                    <Txt muted>{historyText(submissions[1].details)}</Txt>
                  </>
                )}
              </Card>
            )}
            <Card>
              <Txt bold size={17}>
                Evidence & checklist
              </Txt>
              {!t.evidence.length && (
                <Txt muted>
                  {latest?.result
                    ? 'Test result documented with the submission.'
                    : 'Evidence or a test result is required for submission.'}
                </Txt>
              )}
              {t.evidence.map((file) => (
                <Action
                  key={file.id}
                  title={file.filename || file.link}
                  onPress={() => run(() => (file.link ? Linking.openURL(file.link) : tasks.save({}, t, file)))}
                />
              ))}
              {t.checklist.map((item) => (
                <Pill
                  key={item.id}
                  label={(item.checked ? '✓ ' : '○ ') + item.label}
                  active={item.checked}
                  onPress={() => writable && run(() => send('check', { item: item.id }))}
                />
              ))}
              {writable && (
                <Row>
                  {act('link')}
                  <Action
                    title="Attach file"
                    disabled={busy}
                    onPress={() =>
                      run(async () => {
                        await tasks.file(t);
                        finish();
                      })
                    }
                  />
                  {act('check')}
                </Row>
              )}
            </Card>
          </View>
          <View style={[s.stack, wide && { width: 345 }]}>
            <Card>
              <Txt bold size={17}>
                Assignment
              </Txt>
              <Txt>Owner · {t.owner || 'Unassigned'}</Txt>
              <Txt>
                Reviewer · {t.reviewer || 'Unset'} ({t.review_role})
              </Txt>
              {!!t.collaborator_names.length && <Txt>With · {t.collaborator_names.join(', ')}</Txt>}
              <Txt>Target · {t.due_on || 'No target date'}</Txt>
              <Txt>
                Estimate · {estimate(t)}
                {t.hours_low != null ? ' · ' + (t.hours_low + t.hours_high!) / 2 + ' h midpoint' : ''}
              </Txt>
              <Txt>
                {t.actual} h logged · {t.open_hours ?? 'Unknown'} h remaining
              </Txt>
            </Card>
            {wide && actions}
            <Card>
              <Txt bold size={17}>
                Activity · {t.history.length}
              </Txt>
              {t.history.map((h, i) => (
                <View key={i} style={{ gap: 3 }}>
                  <Txt bold>
                    {show(h.kind)} · {h.actor}
                  </Txt>
                  <Txt muted size={12}>
                    {new Date(h.created_at).toLocaleString()}
                    {h.effort ? ' · ' + h.effort + ' h' : ''}
                  </Txt>
                  {!!historyText(h.details) && <Txt size={13}>{historyText(h.details)}</Txt>}
                </View>
              ))}
            </Card>
          </View>
        </View>
      </ScrollView>
      {!!panel && (
        <Drawer visible title={labels[panel]} onClose={() => open('')} width={570}>
          {panel === 'assign' && load ? (
            <Assign
              rows={[t]}
              load={load}
              onAccessSaved={can('tasks.admin') ? () => run(async () => setLoad(await tasks.workload())) : undefined}
              finish={finish}
            />
          ) : panel === 'plan' ? (
            <PlanForm t={t} finish={finish} />
          ) : panel === 'batch' ? (
            <Batches t={t} finish={finish} />
          ) : (
            <ActionForm kind={panel} t={t} me={me} send={send} />
          )}
        </Drawer>
      )}
    </View>
  );
}
