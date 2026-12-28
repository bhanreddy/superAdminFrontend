import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  ArrowLeft, ArrowRight, CalendarClock, Check, CircleOff, FileText,
  Handshake, ListChecks, MessagesSquare, MonitorPlay, NotebookTabs, Pencil,
  Phone, Presentation, Route, UserRound, UserRoundX, UsersRound,
} from 'lucide-react-native';
import { brandColors } from '../../constants/experienceColors';
import { workspaceUi } from '../../constants/layout';
import { hasCompleteChecklist, visitTasks } from '../../content/salesFieldGuide';
import { VisitPanel } from './VisitPanel';
import { DetailGroup, Multiple, Single, VisitOptions, type Options } from './VisitChoices';
import { Button } from '../../components/ui/Button';
import { useSalesLayout } from '../sales/salesUi';
import { Choice, Copy, formatDay, formatTime, indiaDate } from '../territory/territoryUi';
import { VisitDatePicker, visitDateOffset } from './VisitDatePicker';

import { NextStepFields, resolveStep, type StepInput } from '../sales/NextStep';
import type { NextStep } from '../../services/salesWorkspace';
import type { School } from '../../services/territoryService';
import type { VisitChecklistRecord } from '../../types/visitChecklist';

export interface SchoolVisitAnswers extends VisitChecklistRecord {
  checklist?: string[];
  step_input?: StepInput;
  next_step?: NextStep;
  outcome?: string;
  reason?: string;
  met_contact_id?: string;
  met_role?: string;
  approval?: string;
  approver_contact_id?: string;
  approver_role?: string;
  erp?: string;
  vendor?: string;
  improvement?: string;
  timing?: string;
  needs?: string[];
  brochure_interests?: string[];
  next_action?: string;
  followup_date?: string;
  next_visit_date?: string;
}

export const visitOutcomes = [
  ['MET', 'Meeting held'], ['DEMO', 'Demo delivered'], ['NO_MEETING', 'No meeting'], ['DECLINED', 'Declined'],
] as const;

const noMeetingReasons = [
  ['UNAVAILABLE', 'Decision-maker unavailable'], ['SCHOOL_CLOSED', 'School closed'],
  ['NO_ACCESS', 'Could not meet anyone'], ['RESCHEDULED', 'Asked to reschedule'], ['OTHER', 'Other'],
] as const;
const blockers = [
  ['PRICE', 'Price'], ['TIMING', 'Timing'], ['CONTRACT', 'Existing contract'], ['FEATURE', 'Missing feature'],
  ['NO_NEED', 'No current need'], ['OTHER', 'Other'],
] as const;
const contactRoles = [
  ['OWNER', 'Owner'], ['PRINCIPAL', 'Principal'], ['MANAGEMENT', 'Management'], ['ADMIN', 'Administrator'],
  ['ACCOUNTS', 'Accounts'], ['TEACHER', 'Teacher'], ['IT', 'IT coordinator'], ['OTHER', 'Other role'], ['UNKNOWN', 'Unknown'],
] as const;
const needs = [
  ['FEES', 'Fees'], ['ATTENDANCE', 'Attendance'], ['PARENT_COMMUNICATION', 'Parent communication'],
  ['TRANSPORT', 'Transport'], ['EXAMS', 'Exams'], ['ADMISSIONS', 'Admissions'], ['REPORTING', 'Reporting'], ['OTHER', 'Other'],
] as const;
const features = [
  ['COPILOT', 'Principal’s Copilot'], ['VOICE_ALERTS', 'Voice alerts'], ['TELUGU_PARENT_APP', 'Parent app in Telugu'],
  ['FEE_RECOVERY', 'Automated fee reminders'], ['LIVE_BUS', 'Live bus tracking and stop alerts'],
  ['EXAM_INTELLIGENCE', 'Exam Intelligence'], ['PAPERFORGE', 'PaperForge question papers'],
  ['EXISTING_ERP', 'Start with one workflow alongside the current ERP'],
] as const;
const vendors = [
  ['SCHOOLIMS', 'SchoolIMS'], ['EDUNEXT', 'Edunext'], ['ENTRAR', 'Entrar'], ['FEDENA', 'Fedena'],
  ['MYCLASSBOARD', 'MyClassboard'], ['TEACHMINT', 'Teachmint'], ['LOCAL', 'Local or custom ERP'],
  ['OTHER', 'Other vendor'], ['UNKNOWN', 'Unknown'],
] as const;
const improvements = [...needs, ['USABILITY', 'Ease of use'], ['SUPPORT', 'Support'], ['INTEGRATION', 'Integration'],
  ['NO_NEED', 'No change needed'], ['UNKNOWN', 'Unknown']] as const;
const timings = [
  ['THIS_MONTH', 'This month'], ['THIS_TERM', 'This term'], ['NEXT_TERM', 'Next term'],
  ['NEXT_ACADEMIC_YEAR', 'Next academic year'], ['UNKNOWN', 'Undecided'],
] as const;
const actions = [
  ['CALL', 'Call'], ['DEMO', 'Book a demo'], ['PROPOSAL', 'Send a proposal'],
  ['PILOT', 'Arrange a pilot'], ['REVISIT', 'Revisit'], ['NONE', 'No next action'],
] as const;

export const locationReasons = [
  ['GPS unavailable', 'GPS unavailable'], ['GPS accuracy too low', 'GPS accuracy too low'],
  ['Meeting off campus', 'Meeting off campus'], ['Wrong campus pin', 'Wrong campus pin'],
] as const;

const outcomeIcons = { MET: MessagesSquare, DEMO: Presentation, NO_MEETING: UserRoundX, DECLINED: CircleOff };
const actionIcons = { CALL: Phone, DEMO: MonitorPlay, PROPOSAL: FileText, PILOT: Handshake, REVISIT: Route, NONE: CalendarClock };

export type VisitContact = { id: string; full_name?: string; role_title?: string };
const label = (options: Options, code?: string) => options.find(([value]) => value === code)?.[1];
const selections = (options: Options, codes?: string[]) => codes?.map(code => label(options, code)).filter(Boolean).join(', ');

export function visitOutcomeLabel(form?: SchoolVisitAnswers | null) {
  return visitOutcomes.find(([key]) => key === form?.outcome)?.[1];
}

function ReviewGroup({ title, fields, onEdit }: {
  title: string; fields: (string | undefined | null)[][]; onEdit?: () => void;
}) {
  const { palette } = useSalesLayout();
  const visible = fields.filter(([, value]) => !!value);
  if (!visible.length) return null;
  return (
    <View style={[styles.reviewGroup, { borderTopColor: palette.line }]}>
      <View style={styles.between}>
        <Text style={[styles.reviewTitle, { color: palette.ink }]}>{title}</Text>
        {onEdit && <Button title="Edit" accessibilityLabel={`Edit ${title.toLowerCase()}`} variant="ghost" size="sm"
          leftIcon={<Pencil size={14} color={palette.muted} />} onPress={onEdit} />}
      </View>
      {visible.map(([name, value]) => (
        <View key={name} style={styles.reviewRow}>
          <Text style={[workspaceUi.body, styles.fieldName, { color: palette.muted }]}>{name}</Text>
          <Text style={[styles.answer, { color: palette.ink }]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

export function SchoolVisitSummary({ form, contacts = [], contactName, location, opportunity, onEdit }: {
  form: SchoolVisitAnswers; contacts?: VisitContact[]; contactName?: string;
  location?: { summary: string; editable: boolean };
  opportunity?: School['opportunity'];
  onEdit?: (step: number) => void;
}) {
  const contact = (id?: string) => contacts.find((person) => person.id === id)?.full_name;
  const who = contactName || contact(form.met_contact_id) || label(contactRoles, form.met_role);
  const approver = form.approval === 'MET_APPROVER' ? 'Met the approver' : form.approval === 'NOT_MET'
    ? contact(form.approver_contact_id) || label(contactRoles, form.approver_role) || 'Approver was not met'
    : form.approval === 'UNKNOWN' ? 'Unknown' : null;
  const erp = form.erp === 'YES' ? label(vendors, form.vendor) || 'Yes' : form.erp === 'NO' ? 'No' : form.erp ? 'Unknown' : null;
  const dealStep = form.next_step;
  const meeting = [
    ['Outcome', visitOutcomeLabel(form)], ['Reason', label(noMeetingReasons, form.reason) || label(blockers, form.reason)],
    ['Person met', who], ['Purchase approval', approver], ['Main needs', selections(needs, form.needs)],
    ['Features of interest', selections(features, form.brochure_interests)], ['Current ERP', erp],
    ['ERP improvement', label(improvements, form.improvement)], ['Decision timing', label(timings, form.timing)],
  ];
  const followup = [
    ['Next action', form.next_action !== 'NONE' ? label(actions, form.next_action) : null],
    ['Follow-up date', form.followup_date && formatDay(form.followup_date)],
    ['Next visit date', form.next_visit_date && formatDay(form.next_visit_date)],
    ['Deal action', dealStep && (dealStep.mode === 'keep'
      ? ['Keep current action', opportunity?.title, formatTime(opportunity?.due_at)].filter(Boolean).join(' · ')
      : [dealStep.mode === 'pause' ? 'Pause · ' + dealStep.reason : dealStep.title, formatTime(dealStep.due_at)].filter(Boolean).join(' · '))],
  ];
  if (onEdit && !followup.some(([, value]) => !!value)) followup.push(['Next action', 'No new follow-up']);
  return <View style={styles.stack}>
    {location && <ReviewGroup title="Location" fields={[[ 'Check-in', location.summary ]]}
      onEdit={location.editable && onEdit ? () => onEdit(0) : undefined} />}
    <ReviewGroup title="Meeting" fields={meeting} onEdit={onEdit && (() => onEdit(1))} />
    <ReviewGroup title="Follow-up" fields={followup} onEdit={onEdit && (() => onEdit(2))} />
  </View>;
}

export function SchoolVisitForm({ value, opportunity, createsDeal, onChange, contacts, principal, canSchedule, busy, error, onSave, location, onStepChange, checkInSummary }: {
  checkInSummary?: string;
  location?: { content: React.ReactNode; capture: React.ReactNode; summary: string; ready: boolean };
  onStepChange?: () => void;
  opportunity?: School['opportunity'];
  createsDeal?: boolean;
  value: SchoolVisitAnswers;
  onChange: (value: SchoolVisitAnswers) => void;
  contacts: VisitContact[];
  principal?: string;
  canSchedule: boolean;
  busy: boolean;
  error?: string;
  onSave: () => void;
}) {
  const { palette, compact } = useSalesLayout();
  const [step, setStep] = useState(location ? 0 : 1);
  const go = (index: number) => {
    if (busy) return;
    setStep(index);
    onStepChange?.();
  };
  const today = indiaDate();
  const latest = visitDateOffset(90, today);
  const patch = (update: Partial<SchoolVisitAnswers>) => onChange({ ...value, ...update });
  const checks = {
    checked: value.checklist || [],
    onChange: (checklist: string[]) => patch({ checklist }),
  };
  const remaining = visitTasks.filter(task => !checks.checked.includes(task.id)).length;
  const met = value.outcome && value.outcome !== 'NO_MEETING';
  const action = value.next_action || 'NONE';
  const availableActions = canSchedule ? actions : actions.filter(([key]) => key !== 'REVISIT');
  const linked = process.env.EXPO_PUBLIC_SALES_WORKSPACE !== 'false' && (opportunity || createsDeal);
  const noActionLabel = value.next_visit_date && action !== 'REVISIT'
    ? 'No other follow-up' : linked ? 'Manage deal action' : 'No next action';
  const nextActions = availableActions.map(([key, label]) =>
    [key, key === 'NONE' ? noActionLabel : label] as const);
  const followup = action !== 'NONE' && action !== 'REVISIT';
  const confirm = linked && !followup && !value.next_visit_date;
  const meetingIssue = !value.outcome ? 'Choose what happened at the school.' :
    ['NO_MEETING', 'DECLINED'].includes(value.outcome) && !value.reason ? 'Choose a reason to continue.' : '';
  const nextIssue = followup && (!value.followup_date || value.followup_date < today || value.followup_date > latest)
    ? 'Choose a follow-up date within 90 days.' :
    (action === 'REVISIT' && !value.next_visit_date) || (value.next_visit_date && (value.next_visit_date <= today || value.next_visit_date > latest))
      ? 'Choose a return date in the next 90 days.' :
    confirm && value.next_step && value.next_step.task_id !== opportunity?.task_id
      ? 'The deal action changed. Choose a next step again.' :
    confirm && !(value.next_step && resolveStep(value.step_input, opportunity)) ? 'Confirm a next step for this opportunity.' : '';
  const locationIssue = location && !location.ready;
  const checklistIssue = step === 3 && !hasCompleteChecklist(value.checklist)
    ? `Complete ${remaining} remaining checklist ${remaining === 1 ? 'task' : 'tasks'} to save this visit.` : '';
  const issue = locationIssue || (step >= 1 && meetingIssue) || (step >= 2 && nextIssue) || checklistIssue;
  const titles = ['Check in at school', 'What happened?', 'What happens next?', 'Review visit'];
  const changeOutcome = (outcome: string) => {
    if (outcome === value.outcome) return;
    if (outcome === 'NO_MEETING') {
      const {next_action, next_visit_date, followup_date, next_step, step_input} = value;
      onChange({outcome, checklist: value.checklist, next_action, next_visit_date, followup_date, next_step, step_input});
    } else patch({outcome, reason: undefined});
  };
  const people = [...contacts.map((person) => [person.id,
    [person.full_name, person.role_title].filter(Boolean).join(' · ')] as const),
    ['ROLE', 'Choose by role'] as const];
  const namedRoles = contactRoles.map(([key, label]) => [key, key === 'PRINCIPAL' && principal ? `Principal · ${principal}` : label] as const);
  const reasons = value.outcome === 'NO_MEETING' ? noMeetingReasons : blockers;

  const purchase = [
    value.approval === 'MET_APPROVER' ? 'Met approver' : value.approval === 'NOT_MET' ? 'Approver absent'
      : value.approval === 'UNKNOWN' ? 'Approver unknown' : undefined,
    value.erp === 'YES' ? label(vendors, value.vendor) || 'Uses ERP' : value.erp === 'NO' ? 'No ERP'
      : value.erp === 'UNKNOWN' ? 'ERP unknown' : undefined,
    label(timings, value.timing),
    value.outcome !== 'DECLINED' && label(blockers, value.reason),
  ].filter(Boolean).join(' · ');
  const controls = step === 0 && location && !location.ready ? location.capture : (
    <View style={styles.stack}>
      {typeof issue === 'string' && !!issue && <Copy>{issue}</Copy>}
      <View style={styles.controls}>
        {step > (location ? 0 : 1) && <Button title="Back" variant="outline"
          leftIcon={<ArrowLeft size={16} color={palette.ink} />} disabled={busy} onPress={() => go(step - 1)} />}
        {step < 3 ? <Button title={step === 2 ? 'Review visit' : 'Continue'} style={compact ? styles.continue : undefined}
          rightIcon={<ArrowRight size={17} color={brandColors.white} />}
          disabled={busy || !!issue} onPress={() => go(step + 1)} /> :
          <Button title="Save visit" style={compact ? styles.continue : undefined}
            leftIcon={<Check size={17} color={brandColors.white} />} onPress={() => { if (!issue && !busy) onSave(); }} disabled={!!issue} loading={busy} />}
      </View>
    </View>
  );

  return <VisitPanel step={step} title={titles[step]} checks={checks} busy={busy} actions={controls}>
    {step === 0 && location?.content}
    {step === 1 && <>
      <VisitOptions label="Visit outcome" items={visitOutcomes} icons={outcomeIcons} value={value.outcome} onChange={changeOutcome} />
      {(value.outcome === 'NO_MEETING' || value.outcome === 'DECLINED') &&
        <Single label={value.outcome === 'DECLINED' ? 'Why did they decline?' : 'Why was there no meeting?'}
          items={reasons} value={value.reason} onChange={(reason) => patch({ reason })} />}
      {!!met && <View>
        <Text style={[styles.optional, { color: palette.muted }]}>Meeting details · Optional</Text>
        <DetailGroup title="Who did you meet?" icon={UserRound}
          summary={label(people, value.met_contact_id) || label(namedRoles, value.met_role)}>
          {!!contacts.length && <Single label="School contacts" items={people}
            value={value.met_contact_id || (value.met_role ? 'ROLE' : undefined)}
            onChange={(id) => patch({ met_contact_id: id === 'ROLE' ? undefined : id, met_role: id === 'ROLE' ? 'UNKNOWN' : undefined })} />}
          {!value.met_contact_id && <Single label="Role of person met" items={namedRoles}
            value={value.met_role} onChange={(met_role) => patch({ met_role })} />}
        </DetailGroup>
        <DetailGroup title="Main needs" icon={ListChecks} summary={selections(needs, value.needs)}>
          <Multiple label={`Choose up to two priorities · ${value.needs?.length || 0} of 2`} items={needs} values={value.needs}
            max={2} onChange={(needs) => patch({ needs })} />
        </DetailGroup>
        <DetailGroup title="Features of interest" icon={NotebookTabs} summary={selections(features, value.brochure_interests)}>
          <Multiple label="Select all the features the school asked about." items={features} values={value.brochure_interests}
            onChange={(brochure_interests) => patch({ brochure_interests })} />
        </DetailGroup>
        <DetailGroup title="Purchase and ERP details" icon={UsersRound} summary={purchase}>
          <Single label="Did you meet the person who approves the purchase?"
            items={[[ 'MET_APPROVER', 'Yes'], ['NOT_MET', 'No'], ['UNKNOWN', 'Unknown']]} value={value.approval}
            onChange={(approval) => patch({ approval, ...(approval !== 'NOT_MET' && {approver_contact_id:undefined,approver_role:undefined}) })} />
          {value.approval === 'NOT_MET' && <>
            {!!contacts.length && <Single label="Who approves the purchase?" items={people}
              value={value.approver_contact_id || (value.approver_role ? 'ROLE' : undefined)}
              onChange={(id) => patch({ approver_contact_id: id === 'ROLE' ? undefined : id, approver_role: id === 'ROLE' ? 'UNKNOWN' : undefined })} />}
            {!value.approver_contact_id && <Single label="Approver’s role" items={namedRoles} value={value.approver_role}
              onChange={(approver_role) => patch({ approver_role })} />}
          </>}
          <Single label="Do they use a school ERP?" items={[[ 'YES', 'Yes'], ['NO', 'No'], ['UNKNOWN', 'Unknown']]}
            value={value.erp} onChange={(erp) => patch({ erp, ...(erp !== 'YES' && {vendor:undefined, improvement:undefined}) })} />
          {value.erp === 'YES' && <>
            <Single label="Current ERP" items={vendors} value={value.vendor} onChange={(vendor) => patch({ vendor })} />
            <Single label="What do they want to improve?" items={improvements}
              value={value.improvement} onChange={(improvement) => patch({ improvement })} />
          </>}
          <Single label="Expected decision or rollout" items={timings} value={value.timing} onChange={(timing) => patch({ timing })} />
          {value.outcome !== 'DECLINED' &&
            <Single label="Main blocker, if any" items={[[ '', 'None'], ...blockers]} value={value.reason} onChange={(reason) => patch({ reason: reason || undefined })} />}
        </DetailGroup>
      </View>}
    </>}
    {step === 2 && <>
      {linked && createsDeal && <Copy>This visit will open a school opportunity.</Copy>}
      <VisitOptions label="Next action" items={nextActions} icons={actionIcons} value={action}
        onChange={(next_action) => {
          if (next_action !== action) patch({ next_action, next_step: undefined, step_input: undefined,
            followup_date: ['NONE','REVISIT'].includes(next_action) ? undefined : value.followup_date,
            next_visit_date: action === 'REVISIT' ? undefined : value.next_visit_date });
        }} />
      {followup && <>
        <Copy>Saving creates a task for you. The school won’t receive a message.</Copy>
        <Copy tone="strong">Follow-up date</Copy>
        <Choice items={[[today,'Today'],[visitDateOffset(1,today),'Tomorrow'],[visitDateOffset(7,today),'In a week']]}
          value={value.followup_date || ''} onChange={followup_date=>patch({followup_date})}/>
        <VisitDatePicker dateOnly label="Choose follow-up date" value={value.followup_date} earliest={today} latest={latest}
          onChange={(followup_date) => patch({ followup_date: followup_date || undefined })}/>
      </>}
      {canSchedule && <>
        <Copy tone="strong">{action === 'REVISIT' ? 'Return visit' : 'Return visit (optional)'}</Copy>
        {action === 'REVISIT' && <Choice items={[[visitDateOffset(1,today),'Tomorrow'],[visitDateOffset(7,today),'In a week']]}
          value={value.next_visit_date || ''} onChange={next_visit_date => patch({next_visit_date})} />}
        <VisitDatePicker dateOnly label="Choose next visit date" value={value.next_visit_date} earliest={visitDateOffset(1, today)} latest={latest}
          onChange={(next_visit_date) => patch({ next_visit_date: next_visit_date || undefined, next_step: undefined, step_input: undefined })} />
        {!!value.next_visit_date && <Copy>Schedules a visit with a reminder at 8:00 AM India time.</Copy>}
      </>}
      {confirm && <NextStepFields current={opportunity} value={value.step_input}
        onChange={(step_input) => patch({ step_input, next_step: resolveStep(step_input, opportunity) })} />}
    </>}
    {step === 3 && <>
      <SchoolVisitSummary form={value} contacts={contacts} opportunity={opportunity}
        location={location ? { summary: location.summary, editable: true } :
          checkInSummary ? { summary: checkInSummary, editable: false } : undefined}
        onEdit={go} />
      {linked && createsDeal && <Copy>This visit will open a school opportunity.</Copy>}
    </>}
    {!!error && <Copy tone="error">{error}</Copy>}
  </VisitPanel>;
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  optional: { ...workspaceUi.caption, fontWeight: '600', paddingBottom: 8 },
  controls: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' },
  continue: { flexGrow: 1, minWidth: 112 },
  reviewGroup: { gap: 8, borderTopWidth: 1, paddingVertical: 8 },
  reviewTitle: { ...workspaceUi.body, fontWeight: '700', fontSize: 16 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  reviewRow: { flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  fieldName: { maxWidth: '42%' },
  answer: { ...workspaceUi.body, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
});
