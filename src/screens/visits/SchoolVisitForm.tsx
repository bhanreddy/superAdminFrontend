import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FieldSteps } from '../field/fieldUi';
import { Button } from '../../components/ui/Button';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { salesStyles, useSalesLayout } from '../sales/salesUi';
import { Choice, Copy, Section, formatDay, formatTime, indiaDate, territoryStyles } from '../territory/territoryUi';
import { VisitDatePicker, visitDateOffset } from './VisitDatePicker';

import { NextStepFields, resolveStep, type StepInput } from '../sales/NextStep';
import type { NextStep } from '../../services/salesWorkspace';
import type { School } from '../../services/territoryService';

export interface SchoolVisitAnswers {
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
  ['NONE', 'No next action'], ['CALL', 'Call'], ['DEMO', 'Book a demo'], ['PROPOSAL', 'Send a proposal'],
  ['PILOT', 'Arrange a pilot'], ['REVISIT', 'Revisit'],
] as const;

export const locationReasons = [
  ['GPS unavailable', 'GPS unavailable'], ['GPS accuracy too low', 'GPS accuracy too low'],
  ['Meeting off campus', 'Meeting off campus'], ['Wrong campus pin', 'Wrong campus pin'],
] as const;

type Options = ReadonlyArray<readonly [string, string]>;
export type VisitContact = { id: string; full_name?: string; role_title?: string };

function Single({ label, items, value, onChange }: {
  label: string; items: Options; value?: string; onChange: (value: string) => void;
}) {
  return <View style={styles.group}>
    <Copy tone="strong">{label}</Copy>
    <Choice items={items} value={value ?? ''} onChange={onChange} />
  </View>;
}

function Multiple({ label, items, values = [], onChange, max = items.length }: {
  label: string; items: Options; values?: string[]; onChange: (values: string[]) => void; max?: number;
}) {
  const { palette } = useSalesLayout();
  return <View style={styles.group}>
    <Copy tone="strong">{label}</Copy>
    <View style={territoryStyles.row}>
      {items.map(([key, title]) => {
        const checked = values.includes(key);
        const disabled = !checked && values.length >= max;
        return <MotionPressable key={key} accessibilityRole="checkbox" accessibilityState={{ checked, disabled }} disabled={disabled}
          onPress={() => onChange(checked ? values.filter((value) => value !== key) : [...values, key])}
          hoverColor={checked ? undefined : palette.inset}
          style={({ focused }) => [salesStyles.tab, {maxWidth:'100%',
            backgroundColor: checked ? palette.inset : palette.surface,
            borderColor: checked || focused ? palette.action : palette.line,
            opacity: disabled ? 0.5 : 1,
          }]}>
          <Text style={[salesStyles.tabLabel, { flexShrink:1, color: checked ? palette.action : palette.ink }]}>{title}</Text>
        </MotionPressable>;
      })}
    </View>
  </View>;
}

export function visitOutcomeLabel(form?: SchoolVisitAnswers | null) {
  return visitOutcomes.find(([key]) => key === form?.outcome)?.[1];
}

export function SchoolVisitSummary({ form, contacts = [], contactName }: {
  form: SchoolVisitAnswers; contacts?: VisitContact[]; contactName?: string;
}) {
  const label = (options: Options, code?: string) => options.find(([value]) => value === code)?.[1];
  const contact = (id?: string) => contacts.find((person) => person.id === id)?.full_name;
  const selections = (options: Options, codes?: string[]) => codes?.map((code) => label(options, code)).filter(Boolean).join(', ');
  const who = contactName || contact(form.met_contact_id) || label(contactRoles, form.met_role);
  const approver = form.approval === 'MET_APPROVER' ? 'Met the approver' : form.approval === 'NOT_MET'
    ? contact(form.approver_contact_id) || label(contactRoles, form.approver_role) || 'Approver was not met'
    : form.approval === 'UNKNOWN' ? 'Unknown' : null;
  const erp = form.erp === 'YES' ? label(vendors, form.vendor) || 'Yes' : form.erp === 'NO' ? 'No' : form.erp ? 'Unknown' : null;
  const dealStep = form.next_step;
  const fields = [
    ['Outcome', visitOutcomeLabel(form)], ['Reason', label(noMeetingReasons, form.reason) || label(blockers, form.reason)],
    ['Person met', who], ['Purchase approval', approver], ['Main needs', selections(needs, form.needs)],
    ['Brochure interests', selections(features, form.brochure_interests)], ['Current ERP', erp],
    ['ERP improvement', label(improvements, form.improvement)],
    ['Decision timing', label(timings, form.timing)], ['Next action', form.next_action !== 'NONE' ? label(actions, form.next_action) : null],
    ['Follow-up date', form.followup_date && formatDay(form.followup_date)],
    ['Next visit date', form.next_visit_date && formatDay(form.next_visit_date)],
    ['Deal action', dealStep && (dealStep.mode === 'keep' ? 'Keep current action' :
      [dealStep.mode === 'pause' ? 'Pause · ' + dealStep.reason : dealStep.title, formatTime(dealStep.due_at)].filter(Boolean).join(' · '))],
  ];
  return <View style={styles.group}>{fields.filter(([, value]) => !!value).map(([key, value]) =>
    <Copy key={key}><Text style={styles.label}>{key} · </Text>{value}</Copy>)}</View>;
}

export function SchoolVisitForm({ value, opportunity, createsDeal, onChange, contacts, principal, canSchedule, busy, error, onSave, location, onStepChange }: {
  location?: { content: React.ReactNode; summary: string; ready: boolean };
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
  const [step, setStep] = useState(location ? 0 : 1);
  const go = (index: number) => {
    setStep(index);
    onStepChange?.();
  };
  const [showDetails, setShowDetails] = useState(Boolean(value.erp || value.approval || value.timing));
  const today = indiaDate();
  const latest = visitDateOffset(90, today);
  const patch = (update: Partial<SchoolVisitAnswers>) => onChange({ ...value, ...update });
  const met = value.outcome && value.outcome !== 'NO_MEETING';
  const action = value.next_action || 'NONE';
  const availableActions = canSchedule ? actions : actions.filter(([key]) => key !== 'REVISIT');
  const linked = process.env.EXPO_PUBLIC_SALES_WORKSPACE !== 'false' && (opportunity || createsDeal);
  const nextActions = value.next_visit_date ? availableActions.map(([key, label]) =>
    [key, key === 'NONE' ? 'No other follow-up' : label] as const) : availableActions.map(([key,label]) =>
    [key,key === 'NONE' && linked ? 'Manage deal action' : label] as const);
  const followup = action !== 'NONE' && action !== 'REVISIT';
  const confirm = linked && !followup && !value.next_visit_date;
  const meetingIssue = !value.outcome ? 'Choose what happened at the school.' :
    ['NO_MEETING', 'DECLINED'].includes(value.outcome) && !value.reason ? 'Choose a reason to continue.' : '';
  const nextIssue = followup && (!value.followup_date || value.followup_date < today || value.followup_date > latest)
    ? 'Choose a follow-up date within 90 days.' :
    (action === 'REVISIT' && !value.next_visit_date) || (value.next_visit_date && (value.next_visit_date <= today || value.next_visit_date > latest))
      ? 'Choose a return date in the next 90 days.' :
    confirm && !(value.next_step && resolveStep(value.step_input, opportunity)) ? 'Confirm a next step for this opportunity.' : '';
  const locationIssue = location && !location.ready;
  const issue = locationIssue || (step >= 1 && meetingIssue) || (step >= 2 && nextIssue);
  const titles = ['Visit location', 'Meeting details', 'Follow-up plan', 'Review visit'];
  const changeOutcome = (outcome: string) => {
    if (outcome === value.outcome) return;
    if (outcome === 'NO_MEETING') {
      const {next_action, next_visit_date, followup_date, next_step, step_input} = value;
      onChange({outcome, next_action, next_visit_date, followup_date, next_step, step_input});
    } else patch({outcome, reason: undefined});
  };
  const people = [...contacts.map((person) => [person.id,
    [person.full_name, person.role_title].filter(Boolean).join(' · ')] as const),
    ['ROLE', 'Choose by role'] as const];
  const namedRoles = contactRoles.map(([key, label]) => [key, key === 'PRINCIPAL' && principal ? `Principal · ${principal}` : label] as const);
  const reasons = value.outcome === 'NO_MEETING' ? noMeetingReasons : blockers;

  return <Section title={titles[step]}>
    <FieldSteps labels={['Location','Meeting','Follow-up','Review']} current={step}/>
    {step === 0 && location?.content}
    {step === 1 && <>
      <Single label="What happened?" items={visitOutcomes} value={value.outcome} onChange={changeOutcome} />
      {!!value.outcome && (value.outcome === 'NO_MEETING' || value.outcome === 'DECLINED') &&
        <Single label="Reason" items={reasons} value={value.reason} onChange={(reason) => patch({ reason })} />}
      {!!met && <>
        {!!contacts.length && <Single label="Who did you meet?" items={people}
          value={value.met_contact_id || (value.met_role ? 'ROLE' : undefined)}
          onChange={(id) => patch({ met_contact_id: id === 'ROLE' ? undefined : id, met_role: id === 'ROLE' ? 'UNKNOWN' : undefined })} />}
        {!value.met_contact_id && <Single label={contacts.length ? 'Role of person met' : 'Who did you meet?'} items={namedRoles}
          value={value.met_role} onChange={(met_role) => patch({ met_role })} />}
        <Multiple label={`Main needs · ${value.needs?.length || 0} of 2 selected`} items={needs} values={value.needs} max={2} onChange={(needs) => patch({ needs })} />
        <Multiple label="Features of interest" items={features} values={value.brochure_interests}
          onChange={(brochure_interests) => patch({ brochure_interests })} />
        <Button title={showDetails ? 'Hide purchase and ERP details' : 'Purchase and ERP details'} size="sm" variant="outline"
          accessibilityState={{ expanded: showDetails }} onPress={() => setShowDetails(!showDetails)} />
        {showDetails && <>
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
        </>}
      </>}
    </>}
    {step === 2 && <>
      <Copy tone="strong">What happens next?</Copy>
      {linked && createsDeal && <Copy>This visit will open a school opportunity.</Copy>}
      <Choice items={nextActions} value={action}
        onChange={(next_action) => {
          if (next_action !== action) patch({ next_action, next_step: undefined, step_input: undefined,
            followup_date: ['NONE','REVISIT'].includes(next_action) ? undefined : value.followup_date,
            next_visit_date: action === 'REVISIT' ? undefined : value.next_visit_date });
        }} />
      {followup && <>
        <Copy tone="strong">Follow-up date</Copy>
        <Choice items={[[today,'Today'],[visitDateOffset(1,today),'Tomorrow'],[visitDateOffset(7,today),'In a week']]}
          value={value.followup_date || ''} onChange={followup_date=>patch({followup_date})}/>
        <VisitDatePicker label="Choose follow-up date" value={value.followup_date} earliest={today} latest={latest}
          onChange={(followup_date) => patch({ followup_date: followup_date || undefined })}/>
      </>}
      {canSchedule && <>
        <Copy tone="strong">{action === 'REVISIT' ? 'Return visit' : 'Return visit (optional)'}</Copy>
        <VisitDatePicker label="Choose next visit date" value={value.next_visit_date} earliest={visitDateOffset(1, today)} latest={latest}
          onChange={(next_visit_date) => patch({ next_visit_date: next_visit_date || undefined, next_step: undefined, step_input: undefined })} />
        {!!value.next_visit_date && <Copy>Schedules a visit with a reminder at 8:00 AM India time.</Copy>}
      </>}
      {confirm && <NextStepFields current={opportunity} value={value.step_input}
        onChange={(step_input) => patch({ step_input, next_step: resolveStep(step_input, opportunity) })} />}
    </>}
    {step === 3 && <>
      {location && <Copy tone="strong">{location.summary}</Copy>}
      <SchoolVisitSummary form={value} contacts={contacts}/>
      {!followup && !value.next_visit_date && !confirm && <Copy>No new follow-up scheduled.</Copy>}
      {linked && createsDeal && <Copy>This visit will open a school opportunity.</Copy>}
    </>}
    {typeof issue === 'string' && !!issue && <Copy>{issue}</Copy>}
    {!!error && <Copy tone="error">{error}</Copy>}
    <View style={territoryStyles.row}>
      {step > (location ? 0 : 1) && <Button title="Back" variant="outline" disabled={busy} onPress={()=>go(step-1)}/>}
      {step < 3 ? <Button title={step === 2 ? 'Review visit' : 'Continue'} style={styles.continue}
        disabled={busy || !!issue} onPress={()=>go(step+1)}/> :
        <Button title="Save visit" style={styles.continue} onPress={onSave} disabled={!!issue} loading={busy} />}
    </View>
  </Section>;
}

const styles = StyleSheet.create({
  group: { gap: 9 },
  continue: {flexGrow:1, minWidth:112},
  label: { fontWeight: '700' },
});
