import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ListChecks } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import type { VisitChecklistPage } from '../../types/visitChecklist';
import { useSalesLayout } from '../sales/salesUi';
import { ui } from '../sales/workspaceUi';
import { Choice, Copy } from '../territory/territoryUi';
import { RecordedChecklist, visitTimestamp } from './RecordedChecklist';
import { visitOutcomeLabel } from './SchoolVisitForm';

type Props = {
  rep: string;
  name: string;
  period?: string;
  total?: number;
  load: (rep: string, offset: number, period: string) => Promise<VisitChecklistPage>;
};

export function VisitChecklistHistory(props: Props) {
  const [open, setOpen] = useState(false);
  const { palette } = useSalesLayout();
  return <View style={ui.stack}>
    <Button title={open ? 'Hide checklists' : 'Visit checklists'} variant="outline"
      leftIcon={<ListChecks size={18} color={palette.action} />}
      accessibilityLabel={`Visit checklists for ${props.name}`} accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)} />
    {open && <History key={props.total} {...props} />}
  </View>;
}

function History({ rep, name, load, period = 'all' }: Props) {
  const [range, setRange] = useState(period);
  const [pages, setPages] = useState([0]);
  const [page, setPage] = useState<VisitChecklistPage>();
  const [error, setError] = useState(false);
  const [retry, refresh] = useState(0);
  const offset = pages[pages.length - 1];
  useEffect(() => {
    let active = true;
    setPage(undefined);
    setError(false);
    load(rep, offset, range).then(result => {
      if (active) setPage(result);
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, [load, rep, offset, range, retry]);
  const next = page?.next;
  return <>
    <Copy tone="strong">Visits by {name}</Copy>
    {period !== 'all' && <Choice items={[[period, period === 'week' ? 'This week' : 'This month'], ['all', 'All visits']]}
      value={range} onChange={value => { setRange(value); setPages([0]); }} />}
    {error ? <>
      <Copy tone="error">Could not load visit checklists.</Copy>
      <Button title="Retry checklists" variant="outline" onPress={() => refresh(n => n + 1)} />
    </> : !page ? <Copy>Loading visit checklists…</Copy> :
      !page.rows.length ? <Copy>No completed visits for this period.</Copy> :
        page.rows.map(row => <RecordedChecklist key={row.id} title={row.school_name} record={row} rep={rep}
          subtitle={[visitTimestamp(row.checkout_at), visitOutcomeLabel({ outcome: row.outcome || undefined }) ||
            row.visit_outcome?.toLowerCase().replace(/_/g, ' ')].filter(Boolean).join(' · ')} />)}
    {(pages.length > 1 || next != null) && <View style={ui.row}>
      {pages.length > 1 && <Button title="Newer visits" variant="outline" onPress={() => setPages(pages.slice(0, -1))} />}
      {next != null && <Button title="Older visits" variant="outline" onPress={() => setPages([...pages, next])} />}
    </View>}
  </>;
}
