import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import SalesPlaybookScreen from '../../../src/screens/sales/SalesPlaybookScreen';
import MeetingPlaybook from '../../../src/screens/sales/playbook/MeetingPlaybook';

export default function SalesPlaybookRoute() {
  const router = useRouter();
  const { chapter, view } = useLocalSearchParams<{ chapter?: string; view?: string }>();

  if (chapter || view === 'guide') {
    return <SalesPlaybookScreen onOpenMeetings={() => router.replace('/sales/playbook')} />;
  }

  return <MeetingPlaybook onOpenGuide={() => router.replace({ pathname: '/sales/playbook', params: { view: 'guide' } })} />;
}
