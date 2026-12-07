import {
  salesDecks,
  words,
  type FeatureId,
  type Localized,
  type SalesTrackId,
} from '../school-pitch/decks';

type Coaching = [
  purpose: string,
  opener: Localized,
  show: string,
  observe: string,
  transition: string
];
const w = words;
const guides: Record<FeatureId, Coaching> = {
  copilot: [
    'Show the principal how to answer an everyday question directly from school records.',
    w(
      'Which school number do you still have to ask the office for?',
      'ఏ స్కూల్ లెక్క కోసం మీరు ఇంకా ఆఫీసును అడగాల్సి వస్తోంది?'
    ),
    'In Principal’s Copilot with a demo principal account, ask “How much did we collect in fees this month?” and “Which classes have incomplete attendance today?” Open the source details and confirm the reporting dates.',
    'Can the principal find the answer and tell whether the registers are incomplete or unmarked?',
    'Ask which answers the office currently has to chase. Compare the same period and class scope for existing ERP schools.',
  ],
  voice: [
    'Let the owner hear two genuinely different notification presets.',
    w(
      'How do parents recognise something urgent on their phone?',
      'ఫోన్‌లో ముఖ్యమైన స్కూల్ సమాచారాన్ని తల్లిదండ్రులు ఎలా గుర్తిస్తారు?'
    ),
    'Use an approved demo school and a test parent phone. In Admin Notices, send a last-minute holiday message to the test audience. Separately mark a test student absent on a different demo school day. Leave the app in the background with push and alert sounds enabled and let the owner hear each preset. The deck can play both files if the live device is unavailable.',
    'Check that the phone’s volume and notification channels are enabled. The holiday example uses Admin Notices because a calendar holiday uses a different sound.',
    'Open the sample notice and show the difference between a notification sound and reading the message aloud.',
  ],
  parent: [
    'Show how a parent in a rural school can use Telugu and listen to an update.',
    w(
      'Would a parent prefer to read this or hear it in Telugu?',
      'తల్లిదండ్రులు దీన్ని తెలుగులో చదవాలనుకుంటారా, వినాలనుకుంటారా?'
    ),
    'Switch English to Telugu in the actual parent app. Open a seeded Diary entry, school Announcement and Complaint response. Tap Listen in all three. Check that a Telugu voice is installed on the phone before the visit. The deck has prerecorded samples.',
    'Can the parent find and play the content independently on the phone they normally use?',
    'Ask how the school handles families who share a phone or use another communication channel.',
  ],
  recovery: [
    'Give the accounts team a clear queue and show which reminders can run automatically.',
    w(
      'Which overdue payments take the most calls to follow up?',
      'ఏ బకాయిల కోసం ఎక్కువసార్లు ఫోన్ చేయాల్సి వస్తోంది?'
    ),
    'Open Fee Recovery. Use the overdue aging buckets, starting with 31–60 days, and inspect the older buckets if needed. Open the automation rules and show the pre-due reminder, due-date reminder and overdue stages. Review the configured cadence and preview enabling it only in the demo school.',
    'Can the accounts user identify which balances need follow-up and explain the stages to the principal?',
    'For an existing ERP, compare the manual steps and the reminders the school already sends.',
  ],
  bus: [
    'Show the office map and what a parent receives before the bus arrives.',
    w(
      'When do parents currently know to go to the stop?',
      'స్టాప్‌కు ఎప్పుడు వెళ్లాలో తల్లిదండ్రులకు ఇప్పుడు ఎలా తెలుస్తోంది?'
    ),
    'Start a demo driver trip on a configured route and open the office live map. Assign the test parent to stop 3. Reach or confirm stop 2 with the demo driver and watch the test parent phone for the one-stop-away alert. Test location updates, coordinates, and parent notification settings first.',
    'Does the office see the current stop and does only the next-stop test parent receive the demo alert?',
    'Ask the school who owns driver setup and parent onboarding on the first route.',
  ],
  exams: [
    'Move from a section-level difference to a specific learner and teacher action.',
    w(
      'When one section slips in maths, how do you decide who needs support?',
      'గణితంలో ఒక సెక్షన్ వెనుకబడితే ఎవరికి సహాయం కావాలో ఎలా నిర్ణయిస్తారు?'
    ),
    'In Exam Intelligence, compare two seeded sections that took the same maths paper. Open a demo learner’s results history and create a fractions follow-up assigned to the class teacher. Open a later compatible seeded exam to show how to review the next result.',
    'Can the principal identify the learner and named teacher, and explain what they will check after the next exam?',
    'For an existing ERP, compare how many separate reports or manual handoffs were needed.',
  ],
  paper: [
    'Show a printable student paper and the separate teacher key.',
    w(
      'How does your exam team prepare a unit paper and check the marks?',
      'మీ పరీక్ష బృందం యూనిట్ పేపర్ తయారు చేసి మార్కులను ఎలా సరిచూస్తుంది?'
    ),
    'In PaperForge, select fractions and decimals for a 20-mark maths unit test. Set the question types and verify the marks in preview. Switch to a science bank with an eligible circuit figure. Enable figure questions, generate, preview the diagram and open the separate teacher marking key. Check the question pool and figure in rehearsal.',
    'Does the teacher see the correct marks, a legible figure and a separate answer key? Agree who approves the paper before use.',
    'Choose one teacher and one upcoming test for the trial, or compare the same blueprint against the school’s current tool.',
  ],
};

const opening: Record<SalesTrackId, Coaching> = {
  first: [
    'Give the principal a starting view of the school day.',
    w(
      'What do you check first when you reach school?',
      'స్కూలుకు వచ్చాక మీరు మొదట ఏది చూస్తారు?'
    ),
    'Open the sample principal overview and point to attendance, collections and pending requests.',
    'Which answer do they currently have to ask the office for?',
    'Ask their question in Copilot.',
  ],
  existing: [
    'Pick a management answer worth comparing.',
    w(
      'Which answer do you still have to ask for by phone?',
      'ఏ సమాచారం కోసం మీరు ఇంకా ఫోన్ చేయాల్సి వస్తోంది?'
    ),
    'Open the sample overview. Ask for one recent management question to check in both systems.',
    'Who handles the request and where does it leave the current ERP?',
    'Use the same question, date range and sample scope in Copilot.',
  ],
};

const adoption: Record<SalesTrackId, Coaching> = {
  first: [
    'Check if one class can adopt the workflow independently.',
    w(
      'Which device and language would your staff prefer?',
      'మీ సిబ్బందికి ఏ పరికరం, ఏ భాష సౌకర్యంగా ఉంటాయి?'
    ),
    'Let the office user repeat one task on the school’s usual device and connection. Agree on training, one class, and a support contact.',
    'Note where staff need help and what the school will check at the pilot review.',
    'Book the walkthrough with the owner and the operator.',
  ],
  existing: [
    'Check staff confidence and the cost of a changeover.',
    w(
      'Can the same user repeat this on the school’s device?',
      'అదే సిబ్బంది స్కూల్ పరికరంలో మళ్లీ చేయగలరా?'
    ),
    'Compare the agreed workflow again. Check an authorized sample export, verify opening balances and agree on the changeover date, support contact and fallback.',
    'Which records or support gaps would block the move?',
    'Set a pre-renewal review date and include the approver.',
  ],
};

export function chapterCoaching(trackId: SalesTrackId) {
  return salesDecks[trackId].map((slide) => {
    const card: Coaching = slide.feature
      ? guides[slide.feature]
      : slide.visual === 'cover'
      ? opening[trackId]
      : slide.visual === 'adopt'
      ? adoption[trackId]
      : [
          'Agree how the school will make its decision.',
          w(
            'When can the principal and staff member try the same task together?',
            'ప్రధానోపాధ్యాయులు, సిబ్బంది కలిసి ఆ పని ఎప్పుడు ప్రయత్నించగలరు?'
          ),
          'Book the next meeting. Agree the test accounts and workflow, who will run it, how success will be measured and which published plan or written quote applies.',
          'Record the date, decision owner and next action in CRM.',
          'Send a short recap with permission.',
        ];
    const [purpose, opener, show, observe, transition] = card;
    return { slide, purpose, opener, show, observe, transition };
  });
}
