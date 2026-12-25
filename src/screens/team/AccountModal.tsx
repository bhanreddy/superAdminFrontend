import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { BriefOptions, tasks, problem } from '../../api/tasks';
import { Button } from '../../components/ui/Button';
import {
  isFounderOrSuperAdmin,
  isSalesRole,
  isTaskWorkspaceRole,
  Role,
  ROLE_LABELS,
} from '../../constants/rbac';
import { useTheme } from '../../contexts/ThemeContext';
import { superAdminApi } from '../../services/apiService';
import { AccessForm } from '../tasks/Forms';
import { TeamAssignments } from './TeamAssignments';
import { rankedBriefs, preferredSpecialty } from './briefMatches';
import { Field, Pill, Txt } from '../tasks/ui';
import {
  Account,
  groupFor,
  groups,
  managerChoices,
  roleHints,
  suggestedWorkforce,
  territoryField,
  titlesFor,
} from './teamRoles';

export type AccountEditor = { edit?: Account; access?: Account; assign?: Account };
type Props = {
  editor: AccountEditor;
  users: Account[];
  canSetAccess: boolean;
  canAssign: boolean;
  close: () => void;
  refresh: () => void;
};

function TaskAccess({
  account,
  close,
  saved,
  chooseTasks,
}: {
  account: Account;
  close: () => void;
  saved: boolean;
  chooseTasks?: () => void;
}) {
  const [data, setData] = useState<BriefOptions>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    const workforce = suggestedWorkforce(account.role);
    const request = workforce
      ? tasks.briefOptions(account.id, workforce)
      : tasks.workload().then((load) => ({ load, rows: [] }));
    request
      .then((result) => {
        if (current) setData(result);
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [attempt, account.id, account.role]);
  const person = data?.load.people.find((p) => p.id === account.id);
  const specialty = preferredSpecialty(account);
  const matches = rankedBriefs(data?.rows || [], specialty).filter(
    (t) => t.active && !t.owner_id && t.stage === 'queued'
  );
  const products = [...new Set(matches.map((t) => t.product))];
  return (
    <View style={styles.stack}>
      {saved && <Txt bold>Account saved. Choose the products or teams this person can work on.</Txt>}
      {chooseTasks && !!matches.length && (
        <Txt>
          {specialty || (account.role === 'TECHNICAL_INTERN' ? 'Intern' : 'Employee')} suggestions ·{' '}
          {products.map((p) => p + ' (' + matches.filter((t) => t.product === p).length + ')').join(' · ')}
        </Txt>
      )}
      {error ? (
        <>
          <Txt>{error}</Txt>
          <Button
            title="Retry"
            variant="outline"
            onPress={() => {
              setError('');
              retry(attempt + 1);
            }}
          />
        </>
      ) : !data ? (
        <ActivityIndicator />
      ) : !person ? (
        <Txt>This account needs active NexSyrus membership. Check membership and reopen Task access.</Txt>
      ) : (
        <AccessForm
          person={{ ...person, workforce: person.workforce || suggestedWorkforce(account.role) }}
          finish={close}
          chooseTasks={chooseTasks}
          assignmentWorkforce={suggestedWorkforce(account.role)}
        />
      )}
    </View>
  );
}

export function AccountModal({ editor, users, canSetAccess, canAssign, close, refresh }: Props) {
  const { colors } = useTheme();
  const { edit } = editor;
  const [access, setAccess] = useState(editor.access);
  const [assign, setAssign] = useState(editor.assign);
  const [role, setRole] = useState<Role>(edit?.role || 'SOFTWARE_ENGINEER');
  const [title, setTitle] = useState(edit?.job_title || '');
  const [name, setName] = useState(edit?.full_name || '');
  const [phone, setPhone] = useState(edit?.phone || '');
  const [employeeId, setEmployeeId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [territory, setTerritory] = useState(edit?.territory || '');
  const [status, setStatus] = useState<Account['status']>(edit?.status || 'ACTIVE');
  const [manager, setManager] = useState(edit?.manager_id || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const group = groupFor(role);
  const titles = titlesFor(role);
  const managers = managerChoices(users, role, edit?.id);
  const root = isFounderOrSuperAdmin(role);
  const required = !root && status === 'ACTIVE';
  const configure =
    canSetAccess &&
    status === 'ACTIVE' &&
    (isTaskWorkspaceRole(role) || !!suggestedWorkforce(role)) &&
    (edit?.role !== role || edit.status !== status);

  function chooseRole(next: Role) {
    if (next === role) return;
    if (groupFor(next).name !== group.name || titles.some((item) => item.title === title)) setTitle('');
    if (!managerChoices(users, next, edit?.id).some((m) => m.id === manager)) setManager('');
    if (!isSalesRole(next)) setTerritory('');
    setRole(next);
    setError('');
  }

  async function save() {
    if (busy) return;
    if (name.trim().length < 2) return setError('Enter the full name.');
    if (!edit && (employeeId.trim().length < 2 || !email.includes('@') || password.length < 8))
      return setError('Enter an employee ID, a valid email and a password of at least 8 characters.');
    if ((required || manager) && !managers.some((m) => m.id === manager))
      return setError('Select an active reporting manager for this role.');
    setError('');
    setBusy(true);
    try {
      const profile = {
        full_name: name.trim(),
        role,
        status,
        manager_id: manager || null,
        job_title: title.trim() || null,
        phone: phone.trim() || null,
        ...territoryField(role, territory, edit?.role),
      };
      const result = edit
        ? await superAdminApi.updateInternalUser(edit.id, profile)
        : await superAdminApi.createInternalUser({
            ...profile,
            employee_id: employeeId.trim(),
            email: email.trim(),
            password,
          });
      if (!result?.success) throw new Error(result?.error || 'Unable to save the account.');
      setPassword('');
      refresh();
      if (configure) setAccess(result.data);
      else if (!edit && canAssign && status === 'ACTIVE' && suggestedWorkforce(role)) setAssign(result.data);
      else close();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }

  function input(
    label: string,
    value: string,
    onChangeText: (v: string) => void,
    placeholder: string,
    options: TextInputProps = {}
  ) {
    return (
      <View style={styles.field}>
        <Txt bold size={13}>
          {label}
        </Txt>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          style={[
            styles.input,
            { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.inputBg },
          ]}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          editable={!busy}
          {...options}
        />
      </View>
    );
  }

  const idExample =
    role === 'TECHNICAL_INTERN'
      ? 'INT-015'
      : group.name === 'Technical'
      ? 'ENG-015'
      : isSalesRole(role)
      ? 'SE-015'
      : 'EMP-015';
  const titleExample = titles[1]?.title || ROLE_LABELS[role] || 'Job title';
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={[styles.modal, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.heading, { borderBottomColor: colors.border }]}>
            <Txt size={19} bold>
              {assign
                ? assign.role === 'TECHNICAL_INTERN'
                  ? 'Assign intern tasks'
                  : 'Assign employee tasks'
                : access
                ? 'Task access'
                : edit
                ? 'Edit employee'
                : 'Add employee'}
            </Txt>
            <Pressable
              accessibilityLabel="Close dialog"
              accessibilityRole="button"
              hitSlop={10}
              onPress={close}
              disabled={busy}
            >
              <X size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
          {assign ? (
            <TeamAssignments
              account={assign}
              close={close}
              editAccess={
                canSetAccess
                  ? () => {
                      setAccess(assign);
                      setAssign(undefined);
                    }
                  : undefined
              }
            />
          ) : (
            <ScrollView
              key={access ? 'access' : 'profile'}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.body}
            >
              {access ? (
                <TaskAccess
                  account={access}
                  saved={!editor.access && !editor.assign}
                  close={close}
                  chooseTasks={suggestedWorkforce(access.role) ? () => setAssign(access) : undefined}
                />
              ) : (
                <>
                  <View style={styles.section}>
                    <Txt size={13} bold>
                      Team
                    </Txt>
                    <View style={styles.row}>
                      {groups.map((g) => (
                        <Pressable
                          key={g.name}
                          accessibilityRole="button"
                          accessibilityState={{ selected: g === group }}
                          style={[
                            styles.tab,
                            { backgroundColor: g === group ? colors.primaryFill : colors.inputBg },
                          ]}
                          onPress={() => {
                            if (g !== group) chooseRole(g.roles[0]);
                          }}
                        >
                          <Text
                            style={[
                              styles.tabText,
                              { color: g === group ? '#FFFFFF' : colors.textSecondary },
                            ]}
                          >
                            {g.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                  <View style={styles.section}>
                    <Txt size={13} bold>
                      Permission role *
                    </Txt>
                    <View style={styles.row}>
                      {group.roles.map((r) => (
                        <Pill
                          key={r}
                          label={ROLE_LABELS[r] || r}
                          active={r === role}
                          onPress={() => chooseRole(r)}
                        />
                      ))}
                    </View>
                    {roleHints[role] && (
                      <Txt muted size={13}>
                        {roleHints[role]}
                      </Txt>
                    )}
                  </View>
                  <View style={styles.section}>
                    {input('Job title', title, setTitle, 'e.g. ' + titleExample)}
                    {titles.length > 0 && (
                      <View style={styles.row}>
                        {titles.map((item) => (
                          <Pressable
                            key={item.name}
                            accessibilityRole="button"
                            accessibilityLabel={'Use title ' + item.title}
                            accessibilityState={{ selected: item.title === title }}
                            style={[
                              styles.suggestion,
                              { borderColor: item.title === title ? colors.primary : colors.border },
                            ]}
                            onPress={() => setTitle(item.title)}
                          >
                            <Text
                              style={{
                                color: item.title === title ? colors.primary : colors.textSecondary,
                                fontSize: 12,
                              }}
                            >
                              {item.name}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </View>
                  <View style={styles.row}>
                    {input('Full name *', name, setName, 'First and last name', { autoCapitalize: 'words' })}
                    {!edit &&
                      input('Employee ID *', employeeId, setEmployeeId, 'e.g. ' + idExample, {
                        autoCapitalize: 'characters',
                      })}
                  </View>
                  <View style={styles.row}>
                    {!edit &&
                      input('Corporate email *', email, setEmail, 'name@nexsyrus.com', {
                        autoCapitalize: 'none',
                        keyboardType: 'email-address',
                      })}
                    {input('Phone number', phone, setPhone, '+91', { keyboardType: 'phone-pad' })}
                  </View>
                  {!root && (
                    <View style={styles.section}>
                      <Field
                        label={required ? 'Reporting manager *' : 'Reporting manager'}
                        value={manager}
                        set={setManager}
                        blank={required ? 'Select a manager' : 'No manager'}
                        items={managers.map((m) => [
                          m.id,
                          m.full_name + ' · ' + (ROLE_LABELS[m.role] || m.role),
                        ])}
                      />
                      {!managers.length && (
                        <Txt muted size={13}>
                          No eligible manager is active. Ask a platform administrator to activate one.
                        </Txt>
                      )}
                    </View>
                  )}
                  {isSalesRole(role) && input('Territory', territory, setTerritory, 'e.g. Hyderabad Central')}
                  <View style={styles.row}>
                    <Field
                      label="Account status *"
                      value={status}
                      set={(v) => setStatus(v as Account['status'])}
                      items={['ACTIVE', 'INACTIVE', 'SUSPENDED', 'INVITED'].map((v) => [
                        v,
                        v[0] + v.slice(1).toLowerCase(),
                      ])}
                    />
                    {!edit &&
                      input('Initial password *', password, setPassword, 'Minimum 8 characters', {
                        secureTextEntry: true,
                        autoComplete: 'new-password',
                      })}
                  </View>
                  {configure && (
                    <Txt muted size={13}>
                      {suggestedWorkforce(role)
                        ? 'Next, set product access and choose tasks by specialization.'
                        : 'After saving, choose which products or teams this person can work on.'}
                    </Txt>
                  )}
                </>
              )}
            </ScrollView>
          )}
          {!assign && !access && (
            <View style={[styles.footer, { borderTopColor: colors.border }]}>
              {!!error && (
                <Text accessibilityRole="alert" style={{ color: colors.primary }}>
                  {error}
                </Text>
              )}
              <View style={[styles.row, { justifyContent: 'flex-end' }]}>
                <Button title="Cancel" size="sm" variant="outline" disabled={busy} onPress={close} />
                <Button
                  title={busy ? 'Saving…' : edit ? 'Save Changes' : 'Create Account'}
                  size="sm"
                  disabled={busy}
                  onPress={save}
                />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    backgroundColor: 'rgba(13,22,33,0.58)',
  },
  modal: {
    width: '100%',
    maxWidth: 670,
    maxHeight: '94%',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 19,
    borderBottomWidth: 1,
  },
  body: { padding: 18, gap: 13 },
  stack: { gap: 16 },
  footer: { padding: 16, gap: 10, borderTopWidth: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { gap: 8 },
  field: { flexGrow: 1, minWidth: 205, maxWidth: '100%', gap: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 15, minHeight: 44 },
  tab: {
    minHeight: 39,
    flexBasis: 130,
    flexGrow: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: { fontSize: 13, fontWeight: '700' },
  suggestion: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    minHeight: 32,
    justifyContent: 'center',
  },
});
