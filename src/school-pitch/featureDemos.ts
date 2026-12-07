import { words as w, type FeatureId, type Localized } from './decks';

type Detail = [label: Localized, value: Localized];
type Picture =
  | 'parent.jpg'
  | 'parent-language.jpg'
  | 'bus-map.jpg'
  | 'exam-chart.jpg'
  | 'exam-history.jpg';
export type SampleAudio =
  | 'voice_alert.wav'
  | 'attendance_absent_alert.wav'
  | 'busconfirmation.wav'
  | 'sample-telugu-diary.mp3'
  | 'sample-telugu-notice.mp3'
  | 'sample-telugu-complaint.mp3';
export type DemoStep = {
  label: Localized;
  title: Localized;
  text: Localized;
  details?: Detail[];
  picture?: Picture;
  audio?: SampleAudio;
  audioLabel?: Localized;
  paper?: 'maths' | 'science' | 'key';
};
const detail = (label: Localized, en: string, te = en): Detail => [
  label,
  w(en, te),
];
const listen = w('Listen to sample in Telugu', 'తెలుగు నమూనా వినండి');

export const featureDemos: Record<
  FeatureId,
  { steps: DemoStep[]; image?: Picture }
> = {
  copilot: {
    steps: [
      {
        label: w('Fee collections', 'ఫీజు వసూళ్లు'),
        title: w(
          'How much did we collect in fees this month?',
          'ఈ నెల ఫీజులు ఎంత వసూలయ్యాయి?'
        ),
        text: w(
          '₹4,82,500 in posted collections this month.',
          'ఈ నెల నమోదైన ఫీజు వసూళ్లు ₹4,82,500.'
        ),
        details: [
          detail(
            w('Source', 'మూలం'),
            'Posted fee collections · month to date',
            'ఈ నెల ఇప్పటివరకు నమోదైన వసూళ్లు'
          ),
        ],
      },
      {
        label: w('Unfinished attendance', 'పూర్తి కాని హాజరు'),
        title: w(
          'Which classes have incomplete attendance today?',
          'ఈరోజు హాజరు నమోదు అసంపూర్తిగా ఉన్న తరగతులు'
        ),
        text: w(
          'Two class registers need attention.',
          'రెండు తరగతుల హాజరు నమోదు పూర్తి కాలేదు.'
        ),
        details: [
          detail(
            w('Class VI-B', '6వ తరగతి B'),
            '27 of 30 marked',
            '30 మందిలో 27 నమోదు'
          ),
          detail(
            w('Class VII-A', '7వ తరగతి A'),
            'Register not started',
            'నమోదు ప్రారంభం కాలేదు'
          ),
        ],
      },
    ],
  },
  voice: {
    image: 'parent.jpg',
    steps: [
      {
        label: w('Holiday notice', 'సెలవు నోటీసు'),
        title: w('School closed tomorrow', 'రేపు స్కూల్‌కు సెలవు'),
        text: w(
          'Admin Notice. School is closed tomorrow due to heavy rain.',
          'అడ్మిన్ నోటీసు. భారీ వర్షం వల్ల రేపు స్కూల్‌కు సెలవు.'
        ),
        audio: 'voice_alert.wav',
        audioLabel: w('Admin Notice preset', 'అడ్మిన్ నోటీసు శబ్దం'),
      },
      {
        label: w('Absence alert', 'గైర్హాజరు అలర్ట్'),
        title: w('Attendance alert', 'హాజరు అలర్ట్'),
        text: w(
          'A sample student was marked absent today. Open attendance to review.',
          'నమూనా విద్యార్థి ఈరోజు గైర్హాజరుగా నమోదయ్యారు. హాజరు తెరిచి చూడండి.'
        ),
        audio: 'attendance_absent_alert.wav',
        audioLabel: w('Absence preset', 'గైర్హాజరు శబ్దం'),
      },
    ],
  },
  parent: {
    image: 'parent-language.jpg',
    steps: [
      {
        label: w('Diary', 'డైరీ'),
        title: w('డైరీ', 'డైరీ'),
        text: w(
          'గణితం పుస్తకంలో పదో పేజీలో మొదటి మూడు లెక్కలు చేయండి.',
          'గణితం పుస్తకంలో పదో పేజీలో మొదటి మూడు లెక్కలు చేయండి.'
        ),
        audio: 'sample-telugu-diary.mp3',
        audioLabel: listen,
      },
      {
        label: w('Announcements', 'ప్రకటనలు'),
        title: w('ప్రకటనలు', 'ప్రకటనలు'),
        text: w(
          'రేపు పాఠశాలకు సెలవు. సోమవారం తరగతులు యథావిధిగా జరుగుతాయి.',
          'రేపు పాఠశాలకు సెలవు. సోమవారం తరగతులు యథావిధిగా జరుగుతాయి.'
        ),
        audio: 'sample-telugu-notice.mp3',
        audioLabel: listen,
      },
      {
        label: w('Complaints', 'ఫిర్యాదులు'),
        title: w('ఫిర్యాదు సమాధానం', 'ఫిర్యాదు సమాధానం'),
        text: w(
          'మీ ఫిర్యాదు అందింది. పాఠశాల కార్యాలయం రేపు మిమ్మల్ని సంప్రదిస్తుంది.',
          'మీ ఫిర్యాదు అందింది. పాఠశాల కార్యాలయం రేపు మిమ్మల్ని సంప్రదిస్తుంది.'
        ),
        audio: 'sample-telugu-complaint.mp3',
        audioLabel: listen,
      },
    ],
  },
  recovery: {
    steps: [
      {
        label: w('30+ days overdue', '30 రోజులకు పైగా బకాయి'),
        title: w('Overdue accounts', 'గడువు దాటిన ఖాతాలు'),
        text: w(
          'Review open balances by age. Start with the accounts that have been waiting longest.',
          'బకాయి ఉన్న రోజుల ప్రకారం ఖాతాలు చూడండి. ఎక్కువ ఆలస్యమైన ఖాతాలతో మొదలుపెట్టండి.'
        ),
        details: [
          detail(
            w('Account A · 43 days late', 'ఖాతా A · 43 రోజులు ఆలస్యం'),
            '₹2,400'
          ),
          detail(
            w('Account B · 34 days late', 'ఖాతా B · 34 రోజులు ఆలస్యం'),
            '₹1,800'
          ),
        ],
      },
      {
        label: w('Reminder schedule', 'గుర్తుచూపుల షెడ్యూల్'),
        title: w(
          'Automated Fee Recovery rules',
          'ఆటోమేటిక్ ఫీజు వసూలు నియమాలు'
        ),
        text: w(
          'Review the cadence, then turn automation on for the school’s agreed schedule.',
          'గుర్తుచూపుల సమయాలు చూసి, స్కూల్ అంగీకరించిన షెడ్యూల్ కోసం ఆటోమేషన్ ప్రారంభించండి.'
        ),
        details: [
          detail(
            w('Before due', 'గడువుకు ముందు'),
            '3 days before',
            '3 రోజుల ముందు'
          ),
          detail(w('Due date', 'గడువు రోజు'), 'On the due date', 'గడువు రోజున'),
          detail(
            w('After due', 'గడువు తర్వాత'),
            '3, 7, 15 and 30 days overdue',
            '3, 7, 15, 30 రోజుల ఆలస్యం'
          ),
        ],
      },
    ],
  },
  bus: {
    image: 'bus-map.jpg',
    steps: [
      {
        label: w('Office live map', 'ఆఫీసు లైవ్ మ్యాప్'),
        title: w('Route 01 · on the road', 'రూట్ 01 · ప్రయాణంలో'),
        text: w(
          'The office can see the active trip and the order of the stops.',
          'నడుస్తున్న ప్రయాణం, స్టాప్‌ల క్రమం ఆఫీసు చూడగలదు.'
        ),
      },
      {
        label: w('Previous stop reached', 'ముందు స్టాప్‌కు చేరింది'),
        title: w('Your bus is one stop away', 'మీ బస్సు ఒక స్టాప్ దూరంలో ఉంది'),
        text: w(
          'Stop 2 is reached. Families at stop 3 get the approaching alert.',
          'బస్సు 2వ స్టాప్‌కు చేరింది. 3వ స్టాప్‌లోని కుటుంబాలకు అలర్ట్ వస్తుంది.'
        ),
        audio: 'busconfirmation.wav',
        audioLabel: w('One-stop-away preset', 'ఒక స్టాప్ ముందు అలర్ట్ శబ్దం'),
      },
    ],
  },
  exams: {
    image: 'exam-chart.jpg',
    steps: [
      {
        label: w('Compare sections', 'సెక్షన్లు పోల్చండి'),
        title: w('Class VII · same maths paper', '7వ తరగతి · ఒకే గణితం పరీక్ష'),
        text: w(
          'Compare both sections on the same assessment and check how many students were included.',
          'ఒకే పరీక్షలో రెండు సెక్షన్లను పోల్చి, ఎంతమంది విద్యార్థుల ఫలితాలు ఉన్నాయో చూడండి.'
        ),
        details: [
          detail(
            w('VII-A · 28 results', 'VII-A · 28 ఫలితాలు'),
            '74% mean',
            '74% సగటు'
          ),
          detail(
            w('VII-B · 27 results', 'VII-B · 27 ఫలితాలు'),
            '62% mean',
            '62% సగటు'
          ),
        ],
      },
      {
        label: w('Student history', 'విద్యార్థి చరిత్ర'),
        title: w(
          'Sample learner · recent maths results',
          'నమూనా విద్యార్థి · గణితం ఫలితాలు'
        ),
        text: w(
          'Open the learner’s results before deciding what they need to practise.',
          'ఏ అంశంలో సాధన కావాలో నిర్ణయించే ముందు విద్యార్థి ఫలితాలు చూడండి.'
        ),
        picture: 'exam-history.jpg',
        details: [
          detail(
            w('Last two assessments', 'చివరి రెండు పరీక్షలు'),
            '61% → 48%'
          ),
        ],
      },
      {
        label: w('Teacher follow-up', 'టీచర్ ద్వారా తదుపరి పని'),
        title: w('Assign a fractions follow-up', 'భిన్నాలపై సాధన ఇవ్వండి'),
        text: w(
          'Assign a short fractions review to the class teacher and compare the next compatible result.',
          'భిన్నాలపై చిన్న సమీక్షను క్లాస్ టీచర్‌కు ఇచ్చి, తదుపరి సరిపోలే పరీక్ష ఫలితాన్ని చూడండి.'
        ),
        details: [
          detail(w('Owner', 'బాధ్యత'), 'Class teacher', 'క్లాస్ టీచర్'),
          detail(
            w('Review', 'సమీక్ష'),
            'Next compatible maths exam',
            'తదుపరి సరిపోలే గణితం పరీక్ష'
          ),
        ],
      },
    ],
  },
  paper: {
    steps: [
      {
        label: w('20-mark maths test', '20 మార్కుల గణితం పరీక్ష'),
        title: w(
          'Maths unit test · 20 marks',
          'గణితం యూనిట్ పరీక్ష · 20 మార్కులు'
        ),
        text: w(
          'Fractions and decimals · short answers and worked problems',
          'భిన్నాలు, దశాంశాలు · చిన్న సమాధానాలు, లెక్కలు'
        ),
        paper: 'maths',
      },
      {
        label: w('Science with a diagram', 'చిత్రంతో సైన్స్ పరీక్ష'),
        title: w(
          'Science paper · simple circuits',
          'సైన్స్ పరీక్ష · సాధారణ సర్క్యూట్లు'
        ),
        text: w(
          'Student copy · one figure-based question',
          'విద్యార్థి పత్రం · చిత్రంతో ఒక ప్రశ్న'
        ),
        paper: 'science',
      },
      {
        label: w('Teacher marking key', 'టీచర్ మూల్యాంకన కీ'),
        title: w('Teacher copy · marking key', 'టీచర్ పత్రం · మూల్యాంకన కీ'),
        text: w(
          'Science · expected answer and marks',
          'సైన్స్ · సరైన సమాధానం, మార్కులు'
        ),
        paper: 'key',
      },
    ],
  },
};

export const paperQuestions = {
  maths: [
    w(
      '1–4. Simplify 6/8, convert 0.35 to a fraction, compare 2/3 and 3/4, and write 7/10 as a decimal. [4 × 2 = 8]',
      '1–4. 6/8 సరళీకరించండి, 0.35ను భిన్నంగా రాయండి, 2/3 మరియు 3/4 పోల్చండి, 7/10ను దశాంశంగా రాయండి. [4 × 2 = 8]'
    ),
    w(
      '5. Find 3/4 + 5/8. Show the common denominator. [6]',
      '5. 3/4 + 5/8 కనుగొనండి. ఉమ్మడి హారాన్ని చూపండి. [6]'
    ),
    w(
      '6. A ribbon is 2.50 m long. Cut 0.75 m and 0.85 m. Find the remaining length and show your steps. [6]',
      '6. 2.50 మీ. రిబ్బన్‌లో 0.75 మీ., 0.85 మీ. కత్తిరించారు. మిగిలిన పొడవును దశలతో కనుగొనండి. [6]'
    ),
  ],
  science: [
    w(
      '1. Will the bulb light in the circuit shown? Explain what changes when the switch closes. [4]',
      '1. చిత్రంలో బల్బు వెలుగుతుందా? స్విచ్ మూస్తే ఏం మారుతుందో వివరించండి. [4]'
    ),
  ],
  key: [
    w(
      '1. The bulb stays off (1). The open switch breaks the circuit (1). Closing it completes the circuit (1), allowing current to flow through the bulb (1).',
      '1. బల్బు వెలగదు (1). తెరిచి ఉన్న స్విచ్ సర్క్యూట్‌ను తెంచుతుంది (1). స్విచ్ మూస్తే సర్క్యూట్ పూర్తవుతుంది (1), బల్బు గుండా విద్యుత్ ప్రవహిస్తుంది (1).'
    ),
  ],
};
