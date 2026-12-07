import { salesDecks, words, type SchoolSlide, type Localized, type SalesTrackId } from '../school-pitch/decks';
export { words } from '../school-pitch/decks';
export type { SchoolSlide, SalesTrackId, PlaybookLanguage, WorkflowVariant } from '../school-pitch/decks';

type TalkTrack = { label: string; copy: Localized };
type MeetingStep = { time: string; title: string; detail: string };

export type SchoolSalesTrack = {
  label: string;
  context: string;
  headline: string;
  intro: string;
  duration: string;
  outcome: string;
  checks: string[];
  agenda: MeetingStep[];
  scripts: TalkTrack[];
  followUp: string;
  slides: SchoolSlide[];
};

export const audienceQuestion = words(
  'How do you handle fee records and attendance today? Do you use registers, Excel or an ERP?',
  'నమస్కారం సార్ / మేడమ్. మీ స్కూల్లో ఫీజుల లెక్కలు, హాజరు ఇప్పుడు ఎలా చూసుకుంటున్నారు? రిజిస్టర్‌లోనా, ఎక్సెల్‌లోనా, లేక ఏదైనా సాఫ్ట్‌వేర్ వాడుతున్నారా?',
);

export const schoolSalesTracks: Record<SalesTrackId, SchoolSalesTrack> = {
  first: {
    label: 'New to ERP',
    context: 'Registers, Excel or a billing-only tool',
    headline: 'Show the principal what needs attention.',
    intro: 'Pick one daily management question and let the office user prove how they would keep the answer current.',
    duration: '15-minute demo',
    outcome: 'Leave with one routine the principal can check and the office can repeat, a named staff user and a one-class review date.',
    checks: [
      'Confirm the appointment, school location, preferred language, usual device and school connection.',
      'Invite the owner or principal and the office user. Identify who approves the purchase and who verifies the records.',
      'Ask which collections, attendance or pending-work answer the principal still gets by calling staff. Choose one recent example.',
      'Rehearse the chosen feature on the school’s usual connection. Bring an approved demo admin and parent phone, seeded records and the deck’s offline audio samples.',
      'Confirm who can practise in Telugu or English, a training contact, an approved plan and one class for a pilot.',
    ],
    agenda: [
      { time: '3 min', title: 'Watch the current task', detail: 'Ask the principal which number needs a call today. Ask the office user to show how they find it.' },
      { time: '7 min', title: 'Run the same task', detail: 'Start with Copilot or Fee Recovery. Let the school choose a second chapter such as audible parent alerts, live transport, Exam Intelligence or PaperForge.' },
      { time: '3 min', title: 'Hand over the device', detail: 'Have the staff user repeat the task on their usual device, in the language they want. Record the steps that still need help.' },
      { time: '2 min', title: 'Agree the pilot and review', detail: 'Choose one class, one user and one workflow. Propose seven working days if support is available, then book a review with the approver.' },
    ],
    scripts: [
      { label: 'Appointment opener', copy: words(
        'Could we take one routine office task and try it together in SchoolIMS? In 15 minutes we can record a fee payment, find the receipt and check what’s still due. Could the person who handles fees join us?',
        'సార్ / మేడమ్, మీ ఆఫీసులో రోజూ చేసే ఒక పని తీసుకుందాం. ఫీజు నమోదు చేసి, రసీదు ఇచ్చి, ఇంకా ఎంత రావాలో SchoolIMSలో 15 నిమిషాల్లో చూద్దాం. ఆ పని చేసే సిబ్బంది కూడా ఉంటే, వాళ్లతో ఒకసారి చేయించి చూద్దాం.',
      ) },
      { label: 'Ask for the next step', copy: words(
        'Could we start with one class? Who should try the task from your office, and can we meet on [day] to review how it went?',
        'ఒక క్లాస్‌తో మొదలుపెడదాం సార్. మీ ఆఫీసులో ఈ పని ఎవరు చేస్తారు? వాళ్లతో ఒకసారి చేయించి, [రోజు] మళ్లీ కలిసి ఎలా ఉందో చూసుకుందామా?',
      ) },
    ],
    followUp: 'Write down the one-class scope, named staff user, baseline and success check. Confirm access before the school provides any real records. At review, use the same sample inputs and let the staff user show the result independently.',
    slides: salesDecks.first,
  },
  existing: {
    label: 'Already using ERP',
    context: 'A school evaluating a possible switch',
    headline: 'Compare the work the principal still chases.',
    intro: 'Use a real management follow-up, compare the same task on the school’s device and show what a changeover requires.',
    duration: 'Workflow comparison',
    outcome: 'Leave with an observed result and, where useful, an export assessment date.',
    checks: [
      'Confirm the appointment, school location, preferred language, usual device and school connection.',
      'Ask the principal for a recent call to the office about collections, attendance or a pending request. Note the manual step.',
      'Confirm the renewal month, any notice date, changeover window and approver.',
      'Ask what must move, what can stay archived and which exports the school can authorize.',
      'Rehearse identical inputs with seeded accounts. Check the parent phone’s alerts, Telugu voice, bus stop order or question-bank inventory when those features are chosen.',
    ],
    agenda: [
      { time: '3 min', title: 'Find a recent example', detail: 'Confirm the recurring gap, who does the work and what a better outcome would look like.' },
      { time: '7 min', title: 'Compare the same task', detail: 'Let the same office user run the same approved sample in both tools. Ask the principal to find the answer afterward.' },
      { time: '3 min', title: 'Record the observed difference', detail: 'Compare the steps, repeat entry, time or usefulness of the report you observed. Ask if the difference matters.' },
      { time: '2 min', title: 'Agree a useful next move', detail: 'If the result warrants evaluation, schedule an authorized export assessment and work back from the confirmed decision date.' },
    ],
    scripts: [
      { label: 'Discovery opener', copy: words(
        'Is there a task your office still has to finish by hand? Could you show us a recent example? We can try the same task in SchoolIMS and discuss what a change would involve.',
        'సార్ / మేడమ్, మీరు వాడుతున్న సాఫ్ట్‌వేర్‌లో మీ ఆఫీసు ఇంకా చేతితో చేయాల్సిన పని ఏదైనా ఉందా? ఇటీవల జరిగిన ఒక ఉదాహరణ చెప్పగలరా? అదే పని SchoolIMSలో ఎలా అవుతుందో చూద్దాం. మార్పు అవసరమైతే ఎంత పని పడుతుందో ముందే మాట్లాడుకుందాం.',
      ) },
      { label: 'Ask for an export assessment', copy: words(
        'If this result would help your office, could we review an approved sample of what the current system can export? Then we can confirm the scope, timing and cost of a switch.',
        'ఈ పని మీ ఆఫీసుకు ఉపయోగపడుతుందని అనిపిస్తే, పాత సాఫ్ట్‌వేర్ నుంచి ఏ రికార్డులు తీసుకోగలమో ఒకసారి చూద్దాం. నమూనా చూసిన తర్వాత మార్పుకు ఎంత సమయం, ఎంత ఖర్చు అవుతుందో చెప్తాం.',
      ) },
      { label: 'Reconnect before renewal', copy: words(
        'Last time we discussed [problem] and you mentioned a [month] renewal. How is that task going now? Would it be useful to review it together this week?',
        'నమస్కారం సార్ / మేడమ్. గతసారి [సమస్య] గురించి మాట్లాడుకున్నాం. మీ సాఫ్ట్‌వేర్ రెన్యువల్ [నెల]లో ఉందని చెప్పారు. ఆ పని ఇప్పుడు ఎలా అవుతోంది? వీలైతే ఈ వారం ఒకసారి కలిసి చూద్దామా?',
      ) },
    ],
    followUp: 'If the gap is real and renewal is close, book the comparison and export assessment. For a newly installed ERP, schedule a comparison when a serious gap warrants it or agree when to reconnect. If renewal is distant, confirm urgency or agree when to reconnect. If the current process fits, record that outcome. Scope and quote migration after implementation reviews an authorized sample.',
    slides: salesDecks.existing,
  },
};

export const outreachScripts: TalkTrack[] = [
  { label: 'Warm introduction', copy: words(
    'Hello, I’m [name] from NexSyrus in Maddur. [Referrer] suggested I speak with you. Could we spend 15 minutes on how your office handles fees or attendance and try one example in SchoolIMS?',
    'నమస్కారం సార్ / మేడమ్. నేను [పేరు], మద్దూరులోని NexSyrus నుంచి. [పరిచయం చేసిన వ్యక్తి] గారు మీతో మాట్లాడమన్నారు. మీ ఆఫీసులో ఫీజు లేదా హాజరు పని ఎలా చేస్తారో తెలుసుకుని, SchoolIMSలో ఒక ఉదాహరణ చూపించడానికి 15 నిమిషాలు ఎప్పుడు వీలవుతుంది?',
  ) },
  { label: 'Find the approver and office user', copy: words(
    'Who would make the decision on this? Could the person who records fees or attendance join us so we can try their actual task?',
    'ఈ విషయం గురించి నిర్ణయం ఎవరు తీసుకుంటారు సార్? ఫీజు లేదా హాజరు నమోదు చేసే వాళ్లు కూడా వస్తే, వాళ్లు చేసే పనినే చేసి చూద్దాం.',
  ) },
  { label: 'Confirm the appointment', copy: words(
    'Hello, this is [name] from NexSyrus. As agreed, I’ll visit [school] on [date] at [time] to spend 15 minutes on [workflow]. It would help to have the staff member who does the task with us. My number is [number].',
    'నమస్కారం సార్ / మేడమ్. నేను [పేరు], NexSyrus నుంచి. మాట్లాడుకున్నట్టుగా [తేదీ], [సమయం]కి [స్కూల్]కి వస్తాను. [పని] SchoolIMSలో ఎలా చేయాలో 15 నిమిషాలు చూద్దాం. ఆ పని చేసే సిబ్బంది కూడా ఉంటే బాగుంటుంది. నా నంబర్ [నంబర్].',
  ) },
  { label: 'Follow up after the demo', copy: words(
    'Thank you for your time today. We tried [workflow]. We discussed [trial or sample export review] as the next step. Can we reconnect on [day] at [time]?',
    'ఈరోజు సమయం ఇచ్చినందుకు ధన్యవాదాలు సార్ / మేడమ్. మనం [చూపించిన పని] చూశాం. తర్వాత [సిబ్బందితో ట్రయల్ / నమూనా ఎక్స్‌పోర్ట్ పరిశీలన] చేద్దాం అనుకున్నాం. [రోజు], [సమయం]కి మరోసారి మాట్లాడదామా?',
  ) },
  { label: 'Ask for a decision date', copy: words(
    'If the workflow fits your office, what needs to be clearer in the quote? Once we’ve resolved that, when could you make a decision?',
    'సార్ / మేడమ్, మనం చూసిన పని మీ ఆఫీసుకు సరిపోతే, ఈ కోట్‌లో ఇంకా ఏ విషయం స్పష్టంగా చెప్పాలి? అది తేలిన తర్వాత ఎప్పుడు నిర్ణయం తీసుకోగలరు?',
  ) },
  { label: 'Ask for a reference after rollout', copy: words(
    'How is the new workflow going? If you’re comfortable with it, would you be willing to share your experience with a nearby school owner who asks about SchoolIMS?',
    'మనం మొదలుపెట్టిన పని ఇప్పుడు మీ ఆఫీసులో ఎలా నడుస్తోంది సార్? మీకు సరే అనిపిస్తే, SchoolIMS గురించి అడిగే దగ్గరలోని ఒక స్కూల్ యజమానితో మీ అనుభవం పంచుకుంటారా?',
  ) },
];

export const objections: { track?: SalesTrackId; question: string; response: Localized; action: string }[] = [
  { question: '“Our staff won’t learn it.”', response: words('Could the person who does this every day try one task now? We can see where they need help.', 'రోజూ చేసే ఒక పని వాళ్లతో ఇప్పుడే చేయిద్దాం సార్. ఎక్కడ ఇబ్బంది వస్తుందో చూద్దాం.'), action: 'Let the staff user try the task and agree the training scope.' },
  { track: 'first', question: '“Registers or Excel work for us.”', response: words('That’s good to hear. Which record takes the longest to find when someone asks for it?', 'అది మీకు బాగా పనిచేస్తుంటే మంచిదే సార్. ఏ లెక్క కోసం ఎక్కువసేపు వెతకాల్సి వస్తోంది?'), action: 'If they name a problem, demonstrate that task and confirm the result.' },
  { track: 'existing', question: '“We already paid for an ERP.”', response: words('When do you renew? If there’s a task you’d like to improve by then, we can review it together.', 'రెన్యువల్ ఎప్పుడు సార్? అప్పటికి ఏ పని మెరుగవ్వాలో ఒకసారి చూసుకుందాం.'), action: 'Record the renewal window and book a review if useful.' },
  { track: 'existing', question: '“What happens to old records?”', response: words('Which records do you need to bring over? We can look at an approved sample export and confirm what can move.', 'ఏ రికార్డులు తీసుకురావాలో ముందు మీరు చెప్పండి. పాత సాఫ్ట్‌వేర్ నుంచి వచ్చిన నమూనా చూసి ఏవి తీసుకురాగలమో చెప్తాం.'), action: 'Have implementation assess the export and confirm scope.' },
  { question: '“The internet is unreliable.”', response: words('Could we try it on the device and connection your office normally uses?', 'మీ ఆఫీసులో వాడే ఫోన్ లేదా కంప్యూటర్‌లో ఒకసారి ప్రయత్నిద్దాం సార్. అక్కడ ఎలా పనిచేస్తుందో చూద్దాం.'), action: 'Test on the school’s usual connection and confirm supported behavior.' },
  { question: '“Our staff prefer Telugu.”', response: words('Let’s rehearse one task in Telugu with the person who does it every day.', 'రోజూ ఆ పని చేసే సిబ్బందితో తెలుగులో ఒకసారి చేసి చూద్దాం.'), action: 'Check the actual screen and training language during the same demonstration.' },
  { question: '“Some families do not have a smartphone.”', response: words('How do those families receive school notices today? Let’s agree which families can use the app and keep a way to reach the others.', 'స్మార్ట్‌ఫోన్ లేని కుటుంబాలకు ఇప్పుడు సమాచారం ఎలా అందుతుంది? యాప్ వాడగల కుటుంబాలను చూసి, మిగిలిన వారికీ సమాచారం అందే పద్ధతి ఉంచుదాం.'), action: 'Agree an adoption and communication plan with the school before enrolling a class.' },
  { question: '“The price is high.”', response: words('I can send a one-page quote covering your workflows, training, support and total cost. When can we review it together?', 'మీకు కావాల్సిన పనులు, శిక్షణ, సపోర్ట్ కలిపి మొత్తం ఖర్చు ఒక పేజీలో పంపుతాను సార్. ఎప్పుడు కలిసి చూసుకుందాం?'), action: 'Send the approved quote and agree on a decision date.' },
];

export const nextActionGuide = [
  { title: 'Pilot and implementation handoff', body: 'Record the agreed workflow, named staff operator and reviewer, baseline, success check and review date. Capture approved scope, quote, training contact, target date and blockers for implementation to confirm. Include the usual device and connection, preferred training language and any family onboarding needs. Ask the school approver to sign off after the office user verifies the result.' },
  { title: 'Follow-up cadence', body: 'Confirm on the agreed day. With permission, send a WhatsApp recap within one working day of the demo. Follow up on the agreed date. If the school gave no date, follow up once after three to five working days and park the lead if there is no reply.' },
  { title: 'Approved one-page quote', body: 'Include the school and contact, agreed workflows, subscription term and fee, setup or migration charges, applicable taxes, support, training, payment terms and a planned start subject to approval. For a switch, list the first-year total and renewal terms separately.' },
  { title: 'CRM evidence and next action', body: 'Use the current Lead ID and assigned rep. Record the segment, recent problem, approver, staff user, timeline, export readiness if relevant, and one dated action with an owner. Advance the stage when you reach a relevant contact, book a meeting, record a demo result, send an approved proposal, or document a decision or callback.' },
  { title: 'Team review', body: 'In week one, rehearse both openers and qualify nearby leads. In week two, demo with the office user present. In week three, support pilots and assess exports. In week four, review results and send approved proposals or agree callbacks. Each Friday, review conversion, blockers and route spend by segment. Trial 15 targeted outreach attempts and three held demos per rep per week for two weeks, then recalibrate.' },
];

export const switchReview = {
  title: 'Changeover checks',
  body: 'Agree which records move and which stay archived. Use an approved transfer channel. Have implementation check identifiers, gaps, duplicates and available history. Trial the import, reconcile balances, receipts and totals with the school, then agree on a quiet cutover window, final export, day-one verification and fallback.',
};
