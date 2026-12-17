import React from 'react';
import { View } from 'react-native';
import type { NextStep } from '../../services/salesWorkspace';
import type { School } from '../../services/territoryService';
import { Choice, Copy, formatTime, indiaTime } from '../territory/territoryUi';
import { Form, When, ui } from './workspaceUi';

export type StepInput = NextStep & { date?: string; time?: string };
type Current = School['opportunity'];

export function resolveStep(input: StepInput | undefined, current: Current): NextStep | undefined {
  const task_id = current?.task_id;
  if (!input) return;
  const { mode, title, reason, date, time } = input;
  if (mode === 'keep') {
    if (task_id && current.due_at && Date.parse(current.due_at) > Date.now()) return { mode, task_id };
    return;
  }
  if (!date || (mode === 'pause' ? (reason?.trim().length ?? 0) < 3 : (title?.trim().length ?? 0) < 2))
    return;
  try {
    const due_at = indiaTime(date, time ?? '10:00');
    if (Date.parse(due_at) > Date.now()) return { mode, task_id, due_at, title, reason };
  } catch {
    return;
  }
}

export function NextStepFields({
  current,
  value,
  onChange,
}: {
  current: Current;
  value?: StepInput;
  onChange: (value: StepInput) => void;
}) {
  const canKeep = !!(current?.task_id && current.due_at && Date.parse(current.due_at) > Date.now());
  const items: [NextStep['mode'], string][] = [
    ...(canKeep ? [['keep', 'Keep action'] as [NextStep['mode'], string]] : []),
    ['plan', 'Schedule'],
    ['pause', 'Pause deal'],
  ];
  const form = {
    fields: {
      title: value?.title || '',
      reason: value?.reason || '',
      date: value?.date || '',
      time: value?.time ?? '10:00',
    },
    set: (key: string, v: string) => onChange({ ...value, mode: value?.mode ?? 'plan', [key]: v }),
  };
  return (
    <View style={ui.group}>
      <Copy tone="strong">Confirm the next step</Copy>
      {!!current?.task_id && (
        <Copy>
          {current.title} · {formatTime(current.due_at)}
        </Copy>
      )}
      <Choice
        items={items}
        value={value?.mode ?? ''}
        onChange={(mode) => {
          if (mode) onChange({ mode });
        }}
      />
      {value && value.mode !== 'keep' && (
        <>
          {current?.task_id && <Copy tone="warning">This will cancel the current next action.</Copy>}
          <Form
            {...form}
            items={value.mode === 'pause' ? [['reason', 'Reason for pausing']] : [['title', 'Next action']]}
          />
          <Copy>{value.mode === 'pause' ? 'Resume on' : 'Follow up on'}</Copy>
          <When {...form} />
          {!resolveStep(value, current) && <Copy>Enter a description and a future date and time.</Copy>}
        </>
      )}
    </View>
  );
}
