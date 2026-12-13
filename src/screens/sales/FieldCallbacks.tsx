import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Drawer } from '../../components/ui/Drawer';
import { Copy, formatTime, indiaTime } from '../territory/territoryUi';
import { salesApi, salesError, type Callback, type Fields } from '../../services/salesWorkspace';
import { SalesPanel } from './salesUi';
import { SalesButton as Button, Line, When, ui } from './workspaceUi';

export function FieldCallbacks({ close, refresh }: { close: () => void; refresh: () => void }) {
  const [rows, update] = useState<Callback[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [offset, page] = useState(0),
    [selected, pick] = useState(''),
    [fields, set] = useState<Fields>({});
  const [decision, choose] = useState('');
  const load = useCallback(async () => {
    try {
      wait(true);
      fail('');
      const data = await salesApi.callbacks(offset);
      if (!data.length && offset > 0) page(offset - 25);
      update(data);
    } catch (err) {
      fail(salesError(err));
    } finally {
      wait(false);
    }
  }, [offset]);
  useEffect(() => {
    void load();
  }, [load]);
  const act = async (row: Callback) => {
    try {
      wait(true);
      fail('');
      await salesApi.callback(
        row,
        decision,
        decision === 'RESCHEDULE' ? indiaTime(fields.date, fields.time || '10:00') : undefined
      );
      pick('');
      choose('');
      set({});
      await load();
      refresh();
    } catch (err) {
      fail(salesError(err));
    } finally {
      wait(false);
    }
  };
  return (
    <Drawer visible title="Field follow-ups" width={600} onClose={close}>
      <SalesPanel
        title="Visits without a linked task"
        description="Link a follow-up when one matching deal is available. Linked work appears under Next actions in the deal."
      >
        {!rows.length && !busy && !error && <Copy>No outstanding field follow-ups.</Copy>}
        {rows.map((row) => (
          <Line key={row.id}>
            <Copy tone="strong">{row.name}</Copy>
            <Copy>
              {row.action} · {formatTime(row.due_at)}
            </Copy>
            <View style={ui.row}>
              {[
                ...(row.candidate ? [['LINK', 'Link to deal']] : []),
                ['RESCHEDULE', 'Reschedule'],
                ['DONE', 'Complete'],
                ['CANCELLED', 'Cancel'],
              ].map(([key, title]) => (
                <Button
                  key={key}
                  variant="outline"
                  disabled={busy}
                  title={title}
                  onPress={() => {
                    pick(row.id);
                    choose(key);
                    set({});
                    fail('');
                  }}
                />
              ))}
            </View>
            {row.id === selected && (
              <>
                {decision === 'RESCHEDULE' && (
                  <When fields={fields} set={(k, v) => set((o) => ({ ...o, [k]: v }))} />
                )}
                <Button
                  title={
                    {
                      LINK: 'Confirm link',
                      RESCHEDULE: 'Save new date',
                      DONE: 'Mark complete',
                      CANCELLED: 'Confirm cancellation',
                    }[decision] || 'Confirm'
                  }
                  loading={busy}
                  onPress={() => act(row)}
                />
                {!!error && <Copy tone="error">{error}</Copy>}
              </>
            )}
          </Line>
        ))}
        {!selected && !!error && <Copy tone="error">{error}</Copy>}
        <View style={ui.row}>
          {offset > 0 && <Button title="Previous" disabled={busy} onPress={() => page(offset - 25)} />}
          {rows[0]?.total > offset + rows.length && (
            <Button title="Next" disabled={busy} onPress={() => page(offset + 25)} />
          )}
          <Button
            title="Refresh"
            variant="ghost"
            loading={busy}
            onPress={() => {
              pick('');
              void load();
            }}
          />
        </View>
      </SalesPanel>
    </Drawer>
  );
}
