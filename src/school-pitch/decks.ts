// Buyer-facing copy. Visit coaching and CRM guidance stay in Super Admin.
export type SalesTrackId = 'first' | 'existing';
export type PlaybookLanguage = 'en' | 'te';
export type Localized = { en: string; te: string };
export const words = (en: string, te: string): Localized => ({ en, te });
export type WorkflowVariant = 'workflow' | 'comparison' | 'records' | 'review';
export type FeatureId =
  | 'voice'
  | 'parent'
  | 'copilot'
  | 'recovery'
  | 'bus'
  | 'exams'
  | 'paper';
export type Visual = 'cover' | 'adopt' | 'close' | 'feature';
export type SchoolSlide = {
  id: string;
  chapter: Localized;
  title: Localized;
  body: Localized;
  visual: Visual;
  feature?: FeatureId;
  steps: Localized[];
};

const w = words;
const features: {
  id: FeatureId;
  chapter: Localized;
  title: Localized;
  first: Localized;
  existing: Localized;
}[] = [
  {
    id: 'copilot',
    chapter: w('Principal’s Copilot', 'ప్రధానోపాధ్యాయుల కోపైలట్'),
    title: w('Ask your school a question', 'మీ స్కూల్ గురించి అడగండి'),
    first: w(
      'Ask in plain language and get an answer from your school records. Check this month’s fee collections or see which classes still need to finish attendance.',
      'సాధారణ మాటల్లో అడిగి మీ స్కూల్ రికార్డుల నుంచి సమాధానం పొందండి. ఈ నెల ఫీజు వసూళ్లు, హాజరు నమోదు పూర్తి కాని తరగతులు చూడండి.'
    ),
    existing: w(
      'Ask both systems the same questions about this month’s collections and unfinished attendance. Check the answer and its source before calling the office.',
      'ఈ నెల వసూళ్లు, పూర్తి కాని హాజరు గురించి రెండు వ్యవస్థల్లో ఒకే ప్రశ్నలు అడగండి. ఆఫీసుకు ఫోన్ చేసే ముందు సమాధానం, దాని మూలం చూడండి.'
    ),
  },
  {
    id: 'voice',
    chapter: w('Voice Notification System', 'వాయిస్ నోటిఫికేషన్ వ్యవస్థ'),
    title: w(
      'Voice notifications parents can hear',
      'తల్లిదండ్రులు వినగల వాయిస్ అలర్ట్‌లు'
    ),
    first: w(
      'Important school updates get a recognizable audio alert, so parents know when to check their phone. Listen to the separate presets for a last-minute holiday notice and an absence.',
      'ముఖ్యమైన స్కూల్ సమాచారానికి గుర్తుపట్టగల అలర్ట్ శబ్దం వస్తుంది. చివరి నిమిషంలో ఇచ్చే సెలవు నోటీసుకు, గైర్హాజరు సమాచారానికి వేర్వేరు శబ్దాలు వినండి.'
    ),
    existing: w(
      'Send a demo holiday message through Admin Notices, then trigger an absence for a test student. Compare the two preset sounds and how each alert opens on a parent phone.',
      'అడ్మిన్ నోటీసుల ద్వారా నమూనా సెలవు సమాచారం పంపి, తర్వాత పరీక్ష విద్యార్థికి గైర్హాజరు అలర్ట్ ఇవ్వండి. పేరెంట్ ఫోన్‌లో రెండు శబ్దాలు, అలర్ట్‌లు ఎలా తెరుచుకుంటాయో పోల్చండి.'
    ),
  },
  {
    id: 'parent',
    chapter: w('Telugu parent app', 'తెలుగు పేరెంట్ యాప్'),
    title: w('Read and listen in Telugu', 'తెలుగులో చదవండి, వినండి'),
    first: w(
      'Switch the parent app to Telugu. Open a diary entry, announcement or complaint and use the in-app Listen button to hear its text.',
      'పేరెంట్ యాప్‌ను తెలుగులోకి మార్చండి. డైరీ, ప్రకటన లేదా ఫిర్యాదు తెరిచి, యాప్‌లోని వినండి బటన్‌తో ఆ సమాచారాన్ని వినండి.'
    ),
    existing: w(
      'Give a parent the phone. Ask them to switch to Telugu, locate a diary entry, announcement and complaint, and play one aloud. Compare how much help they need today.',
      'తల్లిదండ్రులకు ఫోన్ ఇచ్చి తెలుగులోకి మార్చమని చెప్పండి. డైరీ, ప్రకటన, ఫిర్యాదు తెరిచి ఒకటి వినిపించమని అడగండి. ఇప్పుడు ఎంత సహాయం అవసరమో పోల్చండి.'
    ),
  },
  {
    id: 'recovery',
    chapter: w('Fee Recovery', 'ఫీజు బకాయిల వసూలు'),
    title: w(
      'Follow up on fees automatically',
      'ఫీజు గుర్తుచూపులు ఆటోమేటిక్‌గా పంపండి'
    ),
    first: w(
      'See who is over 30 days late, then review the reminder schedule. When enabled, SchoolIMS follows up before the due date, on the due date and after a missed payment.',
      '30 రోజులకు పైగా బకాయి ఉన్నవారిని చూడండి. ఆటోమేషన్ ఆన్ చేస్తే గడువుకు ముందు, గడువు రోజున, గడువు దాటిన తర్వాత SchoolIMS గుర్తుచేస్తుంది.'
    ),
    existing: w(
      'Compare which accounts need attention when fees are over 30 days late. Open the automated schedule and check what the accounts team still has to do by hand.',
      '30 రోజులకు పైగా బకాయి ఉన్న ఖాతాలను రెండు వ్యవస్థల్లో పోల్చండి. ఆటోమేటిక్ షెడ్యూల్ చూసి, అకౌంట్స్ సిబ్బంది ఇంకా ఏ పని చేతితో చేయాలో తెలుసుకోండి.'
    ),
  },
  {
    id: 'bus',
    chapter: w('Live Bus Tracking', 'లైవ్ బస్సు ట్రాకింగ్'),
    title: w(
      'See the bus. Get a one-stop-away alert.',
      'బస్సును చూడండి. ఒక స్టాప్ ముందే సమాచారం పొందండి.'
    ),
    first: w(
      'Track the bus on the office map. When it reaches the previous stop on an active route, parents at the next stop can get a heads-up to get ready.',
      'ఆఫీసు మ్యాప్‌లో బస్సును చూడండి. ప్రయాణంలో బస్సు ముందు స్టాప్‌కు చేరగానే, తదుపరి స్టాప్‌లోని తల్లిదండ్రులకు సిద్ధం కావడానికి సమాచారం వస్తుంది.'
    ),
    existing: w(
      'Watch one active route and the parent phone together. Compare the alert when the bus reaches the stop before the parent’s pickup point.',
      'లైవ్ రూట్, పేరెంట్ ఫోన్‌ను కలిసి చూడండి. తల్లిదండ్రుల పికప్ స్టాప్‌కు ముందు స్టాప్ వద్ద వచ్చే అలర్ట్‌ను పోల్చండి.'
    ),
  },
  {
    id: 'exams',
    chapter: w('Exam Intelligence', 'పరీక్షల విశ్లేషణ'),
    title: w(
      'See who needs help after an exam',
      'పరీక్ష తర్వాత ఎవరికి సహాయం కావాలో చూడండి'
    ),
    first: w(
      'Compare two sections that took the same maths paper. Open one student’s results history, assign a follow-up to the class teacher and review the next compatible exam.',
      'ఒకే గణితం పరీక్ష రాసిన రెండు సెక్షన్లను పోల్చండి. విద్యార్థి ఫలితాల చరిత్ర తెరిచి, క్లాస్ టీచర్‌కు సహాయక పని ఇవ్వండి. తదుపరి సరిపోలే పరీక్షలో ఫలితాన్ని చూడండి.'
    ),
    existing: w(
      'Compare two sections on the same maths paper. Check whether the current system also lets you open the learner’s history, assign a teacher and review the next result together.',
      'ఒకే గణితం పరీక్ష రాసిన రెండు సెక్షన్లను పోల్చండి. విద్యార్థి చరిత్ర, టీచర్‌కు ఇచ్చిన పని, తదుపరి ఫలితాన్ని ఇప్పటి వ్యవస్థలో కూడా కలిసి చూడగలరో పరీక్షించండి.'
    ),
  },
  {
    id: 'paper',
    chapter: w(
      'PaperForge Question Paper Builder',
      'PaperForge ప్రశ్నాపత్రం తయారీ'
    ),
    title: w(
      'Build the paper and the marking key',
      'ప్రశ్నాపత్రం, మూల్యాంకన కీ తయారు చేయండి'
    ),
    first: w(
      'Choose chapters, question types and marks. Build a 20-mark maths test, then preview a science paper with a diagram and open its separate teacher marking key.',
      'పాఠాలు, ప్రశ్న రకాలు, మార్కులు ఎంచుకోండి. 20 మార్కుల గణితం పరీక్ష తయారు చేయండి. చిత్రంతో సైన్స్ ప్రశ్నాపత్రం, విడిగా టీచర్ మూల్యాంకన కీ చూడండి.'
    ),
    existing: w(
      'Build the same 20-mark test you use today. Check the marks and question types, then preview a science diagram question and its teacher key before printing.',
      'ఇప్పుడు వాడే 20 మార్కుల పరీక్షను తయారు చేయండి. మార్కులు, ప్రశ్న రకాలు సరిచూసి, ముద్రించే ముందు సైన్స్ చిత్ర ప్రశ్న, టీచర్ కీ చూడండి.'
    ),
  },
];

function deck(track: SalesTrackId): SchoolSlide[] {
  const first = track === 'first';
  const frames: Omit<SchoolSlide, 'id'>[] = [
    {
      visual: 'cover',
      chapter: w('The principal’s view', 'ప్రధానోపాధ్యాయుల దృష్టి'),
      title: first
        ? w('Your school at a glance', 'స్కూల్ పరిస్థితి ఒక్క చూపులో')
        : w(
            'Is your ERP making your day easier?',
            'మీ ERP రోజువారీ పనిని సులభం చేస్తోందా?'
          ),
      body: first
        ? w(
            'Start the day with attendance, collections and pending requests in view. Choose one question the principal normally asks the office to answer.',
            'హాజరు, వసూళ్లు, పెండింగ్ పనులను చూసి రోజు మొదలుపెట్టండి. ప్రధానోపాధ్యాయులు ఆఫీసును రోజూ అడిగే ఒక ప్రశ్న ఎంచుకోండి.'
          )
        : w(
            'Pick a management question or school routine your current system still leaves to staff. Run the same example in SchoolIMS and compare what happens.',
            'ఇప్పటి సాఫ్ట్‌వేర్‌తో కూడా సిబ్బందే చేయాల్సిన ఒక పని ఎంచుకోండి. అదే ఉదాహరణను SchoolIMSలో చేసి ఫలితం పోల్చండి.'
          ),
      steps: [],
    },
    ...features.map(({ id, chapter, title, ...copy }) => ({
      visual: 'feature' as const,
      feature: id,
      chapter,
      title,
      body: copy[track],
      steps: [],
    })),
    {
      visual: 'adopt',
      chapter: w('Staff adoption', 'సిబ్బంది శిక్షణ'),
      title: first
        ? w('Start with one class', 'ఒక తరగతితో మొదలుపెట్టండి')
        : w('Move when your staff are ready', 'సిబ్బంది సిద్ధమైనప్పుడు మారండి'),
      body: first
        ? w(
            'Let staff try one familiar task on the device and connection they already use. Agree on Telugu or English training, a support contact and a date to review the pilot.',
            'సిబ్బంది రోజూ వాడే పరికరం, ఇంటర్నెట్‌తో తెలిసిన పని చేయించండి. తెలుగు లేదా ఇంగ్లీషులో శిక్షణ, సహాయానికి ఒక వ్యక్తి, పైలట్ సమీక్ష తేదీ నిర్ణయించండి.'
          )
        : w(
            'Compare the result on your school’s usual device. Practise in Telugu or English, check sample records before a move and agree who will support the first week.',
            'స్కూల్ పరికరంలో ఫలితాన్ని పోల్చండి. తెలుగు లేదా ఇంగ్లీషులో సాధన చేసి, మార్పు ముందు నమూనా రికార్డులు తనిఖీ చేయండి. మొదటి వారం సహాయం ఎవరు చేస్తారో నిర్ణయించండి.'
          ),
      steps: [
        w('Use the school’s own device', 'స్కూల్ పరికరమే వాడండి'),
        w('Let staff repeat the task', 'సిబ్బందే మళ్లీ చేయాలి'),
        first
          ? w('Review a one-class pilot', 'ఒక తరగతి పైలట్ సమీక్ష')
          : w(
              'Verify records and agree a fallback',
              'రికార్డులు చూసి ప్రత్యామ్నాయం నిర్ణయించండి'
            ),
      ],
    },
    {
      visual: 'close',
      chapter: w('Next step', 'తదుపరి అడుగు'),
      title: first
        ? w(
            'Try SchoolIMS with your own team',
            'మీ సిబ్బందితో SchoolIMS ప్రయత్నించండి'
          )
        : w(
            'Let the better workflow decide',
            'పనికి సరిపోయే పద్ధతిని ఎంచుకోండి'
          ),
      body: first
        ? w(
            'Invite the principal and one staff member to try the task they care about. Review the plan and agree how you’ll judge a one-class pilot.',
            'ప్రధానోపాధ్యాయులు, ఒక సిబ్బందితో అవసరమైన పని ప్రయత్నించండి. ప్లాన్ చూసి ఒక తరగతి పైలట్ విజయాన్ని ఎలా కొలవాలో నిర్ణయించండి.'
          )
        : w(
            'Bring the person who runs the task. Agree the same inputs, compare the results and check the annual cost and rollout scope before renewal.',
            'ఆ పని చేసే వ్యక్తితో రండి. ఒకే నమూనా వివరాలతో ఫలితాలు పోల్చి, రెన్యువల్ ముందు వార్షిక ఖర్చు, అమలు పరిధి చూడండి.'
          ),
      steps: [],
    },
  ];
  return frames.map((frame, index) => ({
    ...frame,
    id: `${track}-${index + 1}`,
  }));
}

export const trackHeadlines = {
  first: w(
    'Run the school with a clearer view.',
    'స్కూల్ పనులపై స్పష్టమైన అవగాహన'
  ),
  existing: w(
    'Make the school day easier to run.',
    'రోజువారీ స్కూల్ నిర్వహణ సులభం చేయండి'
  ),
};
export const trackNames = {
  first: w('Schools new to ERP', 'మొదటిసారి ERP వాడే స్కూళ్లు'),
  existing: w('Schools already using ERP', 'ఇప్పటికే ERP వాడే స్కూళ్లు'),
};
export const salesDecks = { first: deck('first'), existing: deck('existing') };

export const adminExamples = {
  present: w('Recorded attendance', 'నమోదైన హాజరు'),
  collected: w('Total collection', 'మొత్తం వసూళ్లు'),
  pending: w('Pending staff requests', 'సిబ్బంది పెండింగ్ అభ్యర్థనలు'),
  sample: w('SchoolIMS · sample school', 'SchoolIMS · నమూనా స్కూల్'),
};
