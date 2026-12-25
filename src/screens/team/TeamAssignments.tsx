import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { CheckCircle2, CheckSquare, Square } from 'lucide-react-native';
import { estimate, TeamBrief, BriefOptions, options, problem, tasks } from '../../api/tasks';
import { useTheme } from '../../contexts/ThemeContext';
import { Assign } from '../tasks/Forms';
import { Action, Field, Pill, Row, s, Tag, Txt } from '../tasks/ui';
import { matchReason, rankedBriefs, preferredSpecialty } from './briefMatches';
import { ROLE_LABELS } from '../../constants/rbac';
import { Account, specialtiesFor } from './teamRoles';

type Props = { account: Account; close: () => void; editAccess?: () => void };

export function TeamAssignments({ account, close, editAccess }: Props) {
  const { colors } = useTheme();
  const workforce = account.role === 'TECHNICAL_INTERN' ? 'intern' : 'employee';
  const specialties = specialtiesFor(account.role);
  const preferred = preferredSpecialty(account);
  const [data, setData] = useState<BriefOptions>();
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [specialty, setSpecialty] = useState(preferred);
  const [product, setProduct] = useState('');
  const [query, setQuery] = useState('');
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState<'choose' | 'review' | 'saved'>('choose');
  const [notice, setNotice] = useState('');
  const review = useRef<ScrollView>(null);
  const narrow = useWindowDimensions().width < 540;
  const [filters, setFilters] = useState(false);
  useEffect(() => {
    let current = true;
    tasks
      .briefOptions(account.id, workforce)
      .then((result) => {
        if (!current) return;
        setData(result);
        setSelected((ids) => ids.filter((id) => result.rows.some((t) => t.id === id && !t.unavailable)));
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [account.id, refresh, workforce]);

  function reload() {
    setStep('choose');
    setData(undefined);
    setError('');
    setRefresh((n) => n + 1);
  }

  if (step === 'saved')
    return (
      <ScrollView contentContainerStyle={styles.body}>
        <CheckCircle2 size={32} color={colors.success} />
        <Txt bold size={18}>
          Assignment saved
        </Txt>
        <Txt>{notice}</Txt>
        <Row>
          <Action
            title="Assign more"
            onPress={() => {
              setSelected([]);
              reload();
            }}
          />
          <Action title="Done" primary onPress={close} />
        </Row>
      </ScrollView>
    );
  if (error)
    return (
      <View style={styles.body}>
        <Txt>{error}</Txt>
        <Action title="Retry" onPress={reload} />
      </View>
    );
  if (!data) return <ActivityIndicator style={{ margin: 24 }} />;
  const { rows, load } = data;
  const recipient = load.people.find((member) => member.id === account.id);
  if (!recipient)
    return (
      <View style={styles.body}>
        <Txt>Account unavailable. Check the account and task access.</Txt>
      </View>
    );
  const chosen = rows.filter((t) => selected.includes(t.id) && !t.unavailable);
  const matches = rankedBriefs(rows, specialty);
  const q = query.toLowerCase().trim();
  const filtered = matches.filter(
    (t) =>
      (!product || t.product === product) &&
      (!ready || t.status === 'ready') &&
      [t.external_id, t.title, t.suggested_role, t.product].join(' ').toLowerCase().includes(q)
  );
  const hours = chosen.some((t) => t.open_hours == null)
    ? 'Unknown effort'
    : chosen.reduce((total, t) => total + (t.open_hours ?? 0), 0) + ' h estimated';

  if (step === 'review')
    return (
      <ScrollView
        ref={review}
        key="review"
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <Row>
          <Action title="Back to selection" onPress={() => setStep('choose')} />
          <Action title="Refresh tasks" onPress={reload} />
        </Row>
        <Assign
          rows={chosen}
          recipient={recipient}
          load={load}
          onPreview={() => review.current?.scrollTo({ y: 0, animated: false })}
          finish={(message) => {
            setNotice(message);
            setStep('saved');
          }}
        />
      </ScrollView>
    );

  return (
    <>
      <ScrollView key="choose" contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Row>
          <View style={s.grow}>
            <Txt bold size={17}>
              {recipient.name} · {recipient.code}
            </Txt>
            <Txt muted size={13}>
              {account.job_title || ROLE_LABELS[account.role]}
              {recipient.team ? ' · ' + recipient.team : ''}
            </Txt>
          </View>
          {editAccess && <Action title="Edit access" onPress={editAccess} />}
        </Row>
        {!rows.length ? (
          <Txt>
            No original {workforce} briefs are available in your scope. Check the backlog import and product
            access.
          </Txt>
        ) : (
          <>
            {narrow && (
              <Action
                title={filters ? 'Hide filters' : 'Search and filters'}
                onPress={() => setFilters(!filters)}
              />
            )}
            {(!narrow || filters) && (
              <>
                <Row>
                  <Field
                    label="Specialization"
                    value={specialty}
                    set={setSpecialty}
                    items={options(specialties)}
                    blank="All specializations"
                  />
                  <Field
                    label="Product"
                    value={product}
                    set={setProduct}
                    items={options([...new Set(rows.map((t) => t.product))])}
                    blank="All products"
                  />
                </Row>
                <Field
                  label="Search briefs"
                  value={query}
                  set={setQuery}
                  placeholder="Task ID, title or suggested role"
                />
              </>
            )}
            {narrow && !filters && (product || q || (specialty && specialty !== preferred)) && (
              <Txt muted size={13}>
                {[specialty, product, q].filter(Boolean).join(' · ')}
              </Txt>
            )}
            <Row>
              <Pill
                label={'All ' + rows.length + ' tasks'}
                active={!specialty && !product && !q && !ready}
                onPress={() => {
                  setSpecialty('');
                  setProduct('');
                  setQuery('');
                  setReady(false);
                }}
              />
              {preferred && (
                <Pill
                  label={preferred + ' matches'}
                  active={specialty === preferred}
                  onPress={() => setSpecialty(preferred)}
                />
              )}
              <Pill label="Ready only" active={ready} onPress={() => setReady(!ready)} />
            </Row>
            <Txt muted size={13}>
              {filtered.length} shown · {filtered.filter((t) => !t.unavailable).length} available to assign
              {filtered.some((t) => !t.unavailable && t.status === 'waiting')
                ? '. Waiting tasks can start after their prerequisites are approved.'
                : ''}
            </Txt>
            {!filtered.length && <Txt>No briefs match these filters. Choose All tasks to reset them.</Txt>}
            {filtered.map((t) => (
              <BriefRow
                key={t.id}
                task={t}
                selected={selected.includes(t.id)}
                reason={matchReason(t, specialty)}
                toggle={() =>
                  setSelected((ids) =>
                    ids.includes(t.id) ? ids.filter((id) => id !== t.id) : [...ids, t.id]
                  )
                }
              />
            ))}
          </>
        )}
      </ScrollView>
      <View style={[styles.footer, { borderColor: colors.border }]}>
        <View style={s.grow}>
          <Txt bold>{chosen.length} selected</Txt>
          <Txt muted size={13}>
            {chosen.length ? hours : 'Select one or more briefs'}
          </Txt>
        </View>
        <Action
          title="Review selection"
          primary
          disabled={!chosen.length}
          onPress={() => setStep('review')}
        />
      </View>
    </>
  );
}

function BriefRow({
  task: t,
  selected,
  reason,
  toggle,
}: {
  task: TeamBrief;
  selected: boolean;
  reason: string;
  toggle: () => void;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const Icon = selected ? CheckSquare : Square;
  return (
    <View style={[styles.brief, { borderColor: selected ? colors.primary : colors.border }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={'Select ' + t.external_id}
        accessibilityState={{ checked: selected, disabled: !!t.unavailable }}
        disabled={!!t.unavailable}
        onPress={toggle}
        style={styles.choice}
      >
        <Icon
          size={21}
          color={selected ? colors.primary : t.unavailable ? colors.border : colors.textSecondary}
        />
        <View style={[s.grow, { gap: 6 }]}>
          <Row>
            <Txt bold size={13}>
              {t.external_id} · {t.product}
            </Txt>
            <Tag value={t.priority} />
            <Tag value={t.status} />
          </Row>
          <Txt bold muted={!!t.unavailable}>
            {t.title}
          </Txt>
          <Txt muted size={13}>
            {estimate(t)} · {t.suggested_role}
            {reason ? ' · ' + reason : ''}
          </Txt>
          {!!t.waiting_on.length && (
            <Txt muted size={13}>
              Waiting on {t.waiting_on.join(', ')}
            </Txt>
          )}
          {!!t.unavailable && (
            <Txt bold size={13}>
              {t.unavailable}
              {t.owner ? ' · ' + t.owner : ''}
            </Txt>
          )}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={(expanded ? 'Hide brief ' : 'Show brief ') + t.external_id}
        onPress={() => setExpanded(!expanded)}
        style={{ alignSelf: 'flex-start', paddingVertical: 6, marginLeft: 31 }}
      >
        <Txt color={colors.primary} bold size={13}>
          {expanded ? 'Hide brief' : 'Show brief'}
        </Txt>
      </Pressable>
      {expanded && (
        <View style={{ gap: 8 }}>
          <Txt>{t.description}</Txt>
          {!!t.scope && <Txt>Scope · {t.scope}</Txt>}
          {!!t.expected_output && <Txt>Output · {t.expected_output}</Txt>}
          <Txt>Acceptance · {t.acceptance}</Txt>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { padding: 18, gap: 14 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
  },
  brief: { borderRadius: 12, borderWidth: 1, padding: 14, paddingBottom: 9 },
  choice: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
});
