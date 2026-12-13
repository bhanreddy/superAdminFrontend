# SchoolIMS feature and route inventory

269 app routes, 1502 HTTP method and path pairs, 142 public features.

Core covers daily records and controls. Premium adds family access, operations and teaching tools. Elite adds advanced assessments, analysis and visitor workflows. Each tier includes the previous tier. Setup requires confirmation of the school rollout, device or integration.

| Minimum plan | New features | Including earlier plans |
|---|---:|---:|
| Core | 47 | 47 |
| Premium | 60 | 107 |
| Elite | 35 | 142 |

## How to read this inventory

The [app index](app-routes.csv) maps each Expo file to one or more workflows. The [API index](api-routes.csv) assigns each Express method and mounted path to its primary workflow and source line. Join them on Feature ID. The mapping describes business scope. Shared APIs may serve multiple screens, and some screens use Supabase or device storage directly.

The scan includes redirects, dynamic paths, aliases and conditional mounts. It excludes 9 Expo layouts and generated copies. Internal entries have a related tier for classification only. Sample, incomplete and internal entries are excluded from the public totals. The practice prototype is non-production. Curriculum authoring requires platform permission.

This is source coverage with targeted tests. It does not certify live availability or every user journey. SchoolIMS uses separate internal plan IDs, role permissions, school overrides and release switches. The commercial catalogue never writes those settings.

## Controls with focused tests

| Minimum | Behaviour covered | Evidence under SchoolIMS |
|---|---|---|
| Core | **Saved accounts and portal switching**. Switch schools or roles on a shared device. Saved accounts are rechecked for inactive, locked or mismatched profiles. | SchoolIMS-Backend/tests/accountSwitchValidation.test.js<br>SchoolIMS-Frontend/src/services/authService.switchAccount.test.ts |
| Core | **Fingerprint lock on return**. On supported devices, opted-in accounts require a fresh scan after the app returns from the background. | SchoolIMS-Frontend/src/hooks/useAppFingerprintLock.test.tsx |
| Core | **Activity and change history**. Review recorded actions and filter audit entries. Sensitive request and response bodies are omitted from the audit trail. | SchoolIMS-Backend/tests/auditRedaction.test.js |
| Core | **Attendance drafts during outages**. Keep an attendance draft on the device and retry pending changes when connectivity returns. | SchoolIMS-Frontend/src/services/attendanceOfflineQueue.test.ts |
| Core | **Attendance notifications without duplicates**. Families receive new marks and corrections for the current day. Unchanged retries and backdated entries stay silent. | SchoolIMS-Backend/tests/studentAttendanceNotifications.test.js |
| Core | **Device and campus checks**. On supported devices, validate staff attendance using device registration and location rules. Stale or inaccurate locations can be rejected. | SchoolIMS-Backend/tests/staffAttendanceV2.test.js |
| Core | **After-hours fee collection lock**. Accounts staff can still sign in and read records. The school fee counter is restricted to weekdays, by default 8 am to 5 pm IST. Administrators can grant temporary or standing access outside school hours and on weekends. | SchoolIMS-Backend/tests/feeCollectionAccess.test.js<br>SchoolIMS-Frontend/src/components/accounts/FeeCollectionAccessGate.test.tsx |
| Core | **Duplicate payment protection**. Reject a repeated payment reference within the same school. A failed combined collection rolls back before a retry. | SchoolIMS-Backend/tests/feeCollectionAtomicity.test.js<br>SchoolIMS-Backend/tests/feeCrossTenantDeduplication.test.js |
| Premium | **Separate payroll distribution control**. Administrators can pause salary distribution for Accounts users with payroll permission, independently of fee collection hours. | SchoolIMS-Backend/tests/payrollDistributionAccess.test.js |
| Core | **Marks revision history**. Keep a change record with an edited mark. If the revision fails, the mark change is rolled back. | SchoolIMS-Backend/tests/marksRevisionTransaction.test.js |
| Elite | **OMR scanning and review**. Scan sheets, review exceptions and finalise results. The server checks the exam code and calculates marks from the key. | SchoolIMS-Backend/tests/omrSecurity.test.js |
| Elite | **Offline OMR capture**. Retain a captured answer sheet with its own scan identifier while it waits for processing. | SchoolIMS-Frontend/src/services/omrOfflineQueue.test.ts |
| Premium | **Offline diary drafts**. Keep pending diary uploads with the correct teacher, including when someone changes portals mid-upload. | SchoolIMS-Frontend/src/services/diaryOfflineQueue.test.ts |
| Premium | **Enrolment-aware diary access**. Family diary requests check the child’s active enrolment before returning a class entry. | SchoolIMS-Backend/tests/diaryReaderAccess.test.js |
| Premium | **Driver SOS alerts**. A repeated alert for the same vehicle reuses its active or acknowledged incident within the school. | SchoolIMS-Backend/tests/transportSafety.test.js |
| Premium | **Trip incident monitoring**. Review driver alerts, sustained speeding incidents and cases where a student boarded the bus but was marked absent in class. | SchoolIMS-Backend/tests/transportSafety.test.js |
| Elite | **Authorised student pickup**. Manage approved guardians, create a pickup pass and verify the release at the gate. | SchoolIMS-Backend/tests/visitorManagement.test.js |
| Elite | **Offline observation drafts**. Keep pending observations on the device and update a saved draft without duplicating it. | SchoolIMS-Frontend/src/services/anecdoteOfflineQueue.test.ts |

The fee policy in SchoolIMS-Backend/services/feeCollectionAccessService.js defaults to Monday through Friday from 08:00 inclusive until 17:00 exclusive in Asia/Kolkata. School settings can change the times and zone. It checks Accounts and accountant roles on single, combined, transaction and previous-year school fee collection. It permits active temporary grants and standing overrides. A failed check closes collection. Login and reading records remain separate.

The separate transport fee handler in routes/transportFeeRoutes.js does not attach that hours check. The payroll pause covers processing and marking salaries paid in routes/payrollRoutes.js for Accounts users with payroll.process, excluding admin and principal roles. No claim is made about all money movements. SOS reuse depends on active or acknowledged status, with no fixed 60-second limit.

## Items excluded from plan promises

- **Navigation and service checks** (Core, Internal). Fallback page, web viewer, version checks, advertising explanation and service health endpoints. /+not-found, /Screen/webView, /why-ads
- **Create an administrator from Accounts** (Core, Incomplete). The form returns to the previous screen without saving. /accounts/addAdmin
- **Transfer certificate layout check** (Core, Internal). Internal A4 preview populated with fixed test data. /tc-qa
- **Gateway credentials and status** (Premium, Internal). The administrative API accepts credentials where enabled. This alone does not provide online family checkout.
- **Online family checkout** (Premium, Incomplete). The student Pay Now action displays an unavailable message. School subscription payments are separate. /(tabs)/fees
- **Student practice prototype** (Elite, Internal). Fixture-based lesson, practice and mastery sessions are limited to the non-production learning prototype.
- **Platform curriculum authoring** (Elite, Internal). Workforce-only book, question, media and publication tools support the curriculum rollout. They are outside school plan access.
- **Assign a complaint to a colleague** (Core, Incomplete). The administrator assignment action still shows a coming-soon notice. /admin/complaints
- **Insurance information** (Premium, Sample). The page displays fixed policy information. It does not verify coverage or submit claims. /Screen/insurance
- **External exam applications** (Premium, Incomplete). Exam names are listed but the link action is unfinished. /Screen/examLinks
- **Weekend test preview** (Premium, Sample). A timed sample question uses temporary data. It does not run a school assessment. /Screen/weekendTest
- **Parent meeting progress comparison** (Elite, Sample). The meeting view fetches student data but can substitute sample records for selected IDs on error. Verify the source before use. /admin/student-progress-tracker
- **Registry-only options** (Elite, Internal). Custom reports, automation and predictive enrolment have registry entries. A standalone school workflow was not confirmed for these switches.

## Access and school setup

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Core | **Sign-in and account recovery**. Sign in, recover a password, change it and return to the right portal. | /welcome<br>/<br>/login<br>/forgot-password<br>/change-password | login |
| Core | **Saved accounts and portal switching**. Switch schools or roles on a shared device. Saved accounts are rechecked for inactive, locked or mismatched profiles. | /login<br>/Screen/settings<br>/staff/settings<br>/accounts/settings | switch |
| Core | **Fingerprint lock on return**. On supported devices, opted-in accounts require a fresh scan after the app returns from the background. | /staff/settings<br>/library/account-settings | fingerprint |
| Core | **QR sign-in cards**. Generate, replace or export sign-in codes for students and eligible staff. Users can scan a card to sign in. | /qr-login<br>/admin/student-login-qr<br>/admin/role-login-qr<br>/accounts/student-login-qr<br>/accounts/role-login-qr<br>/library/student-login-qr<br>/library/role-login-qr | qr |
| Core | **Role-based dashboards**. Give administrators, teachers and Accounts staff their own daily summaries, shortcuts and pending work. | /admin<br>/admin/dashboard<br>/staff/dashboard<br>/accounts<br>/accounts/dashboard | dash |
| Core | **School identity and preferences**. Manage school details, principal signature, ranking preferences and the options shown to staff. | /admin/settings | settings |
| Core | **Staff permissions and Accounts access**. Assign roles, manage who can open Accounts and control which staff records the team can create. | /admin/add-accounts-staff<br>/admin/add-accounts-staff/create<br>/accounts/manage-users<br>/admin/settings | roles |
| Core | **Account settings and profile photos**. Manage personal details, profile images, language, theme and device preferences where supported. | /staff/profile<br>/staff/settings<br>/accounts/settings | accounts |
| Core | **Guided app tours**. Explore portal tools in English or Telugu with on-screen instructions and guided walkthroughs. | /staff/dashboard<br>/accounts/dashboard<br>/admin/dashboard<br>/(tabs)/home | tour |
| Core | **School subscription records**. Review subscription status, check a school payment and download its receipt. | /admin/subscription | subscription |
| Core | **Notification inbox and updates**. Read alerts, mark messages as read and open the related task from a notification. | /notifications<br>/admin/inbox<br>/admin/notifications<br>/staff/updates<br>/accounts/updates<br>/updates | alerts |
| Core | **School helpdesk**. Open a support ticket, follow replies and track its status with the school administrator. | /admin/helpdesk<br>/Screen/helpdesk | support |
| Core | **Access requests and availability**. Check module availability and handle permission, maintenance or missing-profile states. | /Screen/access<br>/no-profile<br>/unauthorized | gateway |
| Core | **Activity and change history**. Review recorded actions and filter audit entries. Sensitive request and response bodies are omitted from the audit trail. | /admin/audit-explorer | audit |

## Students and employees

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Core | **Student records and family links**. Add students, manage enrolments, update photos and link parent contacts to a student record. | /admin/students<br>/admin/addStudent<br>/accounts/addStudent<br>/accounts/manage-users<br>/staff/manage-students<br>/staff/student-details | students |
| Core | **Pending enrolments**. Find students without a class and assign the academic year, class and section. | /accounts/pending-enrollments | enrol |
| Core | **Bulk student updates**. Download a template, preview changes, check row errors and commit validated records. | /admin/bulk-student-update | bulk |
| Core | **Student document tracking**. Check missing documents, review compliance and send individual or batch reminders. | /admin/students | documents |
| Core | **Staff directory and onboarding**. Create and edit staff records, review class assignments and manage portal access. | /admin/manage-staff<br>/admin/addStaff<br>/admin/staff-form<br>/accounts/addStaff<br>/accounts/manage-users | staff |
| Core | **Classes, sections and subjects**. Set up academic years, order classes and map subjects and sections to the right groups. | /admin/academics | classes |
| Core | **Roll numbers**. Review and update the class list and recalculate student roll numbers. | /staff/roll-numbers | rolls |
| Core | **Academic year rollover**. Preview the next year, check promotions and update the active school year. | /admin/academic-year-upgrade | year |
| Core | **UDISE+ readiness**. Identify missing student information, review readiness by class and export school records. | /admin/udise-readiness | udise |
| Core | **Certificates and verification**. Prepare transfer and bonafide certificates, issue serial numbers and verify issued records. | /admin/certificate-generator<br>/accounts/certificate-generator<br>/verify-certificate | certificates |
| Premium | **Student portfolios**. Review a learner’s school records from teacher and administrator views and share available reports. | /admin/student-portfolio<br>/staff/student-portfolio | portfolio |

## Attendance and scheduling

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Core | **Class attendance and corrections**. Mark attendance by class and session, review saved records and correct a student’s status. | /staff/dashboard<br>/staff/manage-students | attendance |
| Core | **Attendance drafts during outages**. Keep an attendance draft on the device and retry pending changes when connectivity returns. | /staff/manage-students | offlineAttendance |
| Core | **Attendance notifications without duplicates**. Families receive new marks and corrections for the current day. Unchanged retries and backdated entries stay silent. | /staff/dashboard<br>/admin/notifications | attendanceAlerts |
| Core | **Attendance calendar rules**. Configure working days and holidays for attendance and review day status and final reports. | /admin/attendance-calendar-settings | attendanceCalendar |
| Core | **Staff attendance register**. Mark present, absent or half-day, correct records and review staff attendance history. | /admin/attendance<br>/staff/attendance<br>/my-attendance | staffAttendance |
| Core | **Device and campus checks**. On supported devices, validate staff attendance using device registration and location rules. Stale or inaccurate locations can be rejected. | /my-attendance<br>/admin/attendance | biometrics |
| Core · Setup | **Staff profile and receipt recovery**. Complete missing staff codes and joining dates without replacing accounts. Recover an attendance receipt after an interrupted submission. | /admin/attendance-profiles<br>/my-attendance | attendanceProfiles |
| Core | **Leave requests and decisions**. Submit leave dates and reasons, review pending requests and communicate decisions to staff. | /staff/leaves<br>/accounts/leaves<br>/admin/leaves | leave |
| Core | **Class and teacher timetables**. Set periods, assign teacher slots and review the day or week by class and teacher. | /admin/timetable<br>/staff/timetable | timetable |
| Core | **Academic calendar**. Plan terms, holidays and recurring dates, check conflicts and share calendar entries with staff. | /admin/calendar<br>/staff/calendar<br>/accounts/calendar | calendar |
| Premium | **Substitute teachers**. Check availability, review suggested replacements and assign or cancel cover for a period. | /admin/substitutions<br>/staff/timetable | substitution |
| Elite | **Attendance risk and follow-up**. Find students with attendance concerns and track the interventions recorded for them. | /admin/attendance-risk | attendanceRisk |

## Fees and financial controls

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Core | **Fee structures and visibility**. Define fee types and schedules by class, set collection mode and control which charges are visible. | /admin/fees/set-class-fee<br>/admin/fees/visibility | feeSetup |
| Core | **Student fee ledger**. Search students, view amounts billed, paid and outstanding, and inspect fee details by student. | /accounts/fees<br>/accounts/fees/details | ledger |
| Core | **Counter collections and receipts**. Record a single payment or combine fee components on one receipt. Find and reprint past receipts. | /accounts/fees/collect<br>/accounts/fees/collect-multi<br>/accounts/receipts | collect |
| Core | **After-hours fee collection lock**. Accounts staff can still sign in and read records. The school fee counter is restricted to weekdays, by default 8 am to 5 pm IST. Administrators can grant temporary or standing access outside school hours and on weekends. | /accounts/fees/collect<br>/accounts/fees/collect-multi<br>/accounts/defaulters<br>/admin/access-requests | hours |
| Core | **Duplicate payment protection**. Reject a repeated payment reference within the same school. A failed combined collection rolls back before a retry. | /accounts/fees/collect<br>/accounts/fees/collect-multi | retry |
| Core | **Daily collection register**. Check today’s collections and filter receipts by collector or payment mode. | /accounts/fees/today-collection<br>/accounts/receipts | daily |
| Core | **Fee corrections and approvals**. Review partial payments, fee adjustments, waivers and requests to remove a payment before execution. | /admin/fee-approvals<br>/admin/fees/adjustments<br>/admin/approvals | corrections |
| Premium | **Finance and collection reports**. Review totals, compare outstanding balances and choose columns for receipt and pending-fee exports. | /admin/finance | finance |
| Premium | **Printable due slips**. Customise slip templates, preview student balances and export batches or individual notices. | /accounts/fees/fee-due-slips | dueSlips |
| Premium | **Fee recovery and reminder rules**. Group overdue balances by age, schedule reminders, inspect send history and track arrears from earlier years. | /accounts/defaulters<br>/admin/fee-reminders | recovery |
| Premium | **School UPI settings**. Manage the school payment address and display name for collection at the counter. | /admin/upi-settings | upi |
| Premium | **Fine requests, waivers and disputes**. Submit a fine, review the request, collect payment or resolve a dispute and report outstanding fines. | /staff/fine-request<br>/accounts/fines<br>/accounts/fines/[id] | fines |
| Premium | **Expenses and invoices**. Record single or bulk expenses, review their status and look up invoices. | /accounts/expenses<br>/admin/expenses<br>/accounts/invoices | expenses |
| Premium | **Financial policy rules**. Update amount limits, percentages and switches, then inspect the financial audit history. | /admin/policy | policies |
| Premium | **Payroll and payslips**. Prepare a salary period, check attendance and leave, approve adjustments and record salary payments. Staff can view released payslips. | /admin/payroll<br>/accounts/payroll<br>/staff/payslip | payroll |
| Premium | **Separate payroll distribution control**. Administrators can pause salary distribution for Accounts users with payroll permission, independently of fee collection hours. | /admin/payroll<br>/accounts/payroll | payrollBlock |

## Exams and report cards

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Core | **Exams and mark entry**. Set up exams and subjects, enter marks or absences and check missing results before publishing. | /admin/exams<br>/accounts/exams<br>/staff/results | exams |
| Core | **Marks revision history**. Keep a change record with an edited mark. If the revision fails, the mark change is rolled back. | /staff/results<br>/admin/exams | revisions |
| Core | **Marks registers**. Choose an exam, preview the register, print marks or export the school results. | /accounts/marks | marksExport |
| Premium | **Exam timetables and seating**. Schedule papers, allocate rooms and seats, move students and publish exam duties. | /admin/exams<br>/accounts/exams<br>/staff/timetable | seating |
| Premium | **Hall tickets**. Preview and prepare hall tickets in batches and track completion for an exam. | /admin/exams<br>/accounts/exams | tickets |
| Premium | **Progress cards**. Review student calculations, prepare report cards and export class results for distribution. | /admin/progress-report-generator<br>/staff/progress-card-assistant | cards |
| Premium | **Teacher marks analysis**. Review an assigned class, compare exam performance and inspect individual scores. | /staff/marks-analysis | marksAnalysis |
| Elite | **Exam Intelligence**. Compare students and sections, follow performance over time, save views and assign follow-up actions. | /admin/exam-analytics | examInsights |
| Elite | **OMR sheets and answer keys**. Select a sheet template, print coded response sheets and publish the answer key. | /admin/omr<br>/admin/omr/print<br>/admin/omr/answer-key<br>/accounts/omr-print<br>/accounts/omr-answer-key<br>/staff/omr-answer-key | omrSetup |
| Elite | **OMR scanning and review**. Scan sheets, review exceptions and finalise results. The server checks the exam code and calculates marks from the key. | /staff/omr-scanner<br>/staff/omr-review<br>/admin/omr | omr |
| Elite | **Offline OMR capture**. Retain a captured answer sheet with its own scan identifier while it waits for processing. | /staff/omr-scanner | offlineScan |
| Elite | **PaperForge question papers**. Generate an exam paper, review the questions and export the student copy and teacher key. | /admin/question-papers | papers |
| Elite · Setup | **Reusable PaperForge templates**. Choose a question bank, set marks and question types, submit templates for review and print papers with figures. | /staff/paper-templates<br>/admin/question-papers | templates |

## Curriculum and learning

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Premium | **Syllabus and topic completion**. Organise chapters and topics, record teaching progress and check coverage by teacher. | /admin/syllabus<br>/staff/academic-today | syllabus |
| Premium · Setup | **Academic plans and lesson delivery**. Plan teaching days, submit and approve lesson schedules and record what was taught each day. | /admin/academic-planner<br>/admin/academic-planner/plans<br>/staff/academic-today<br>/staff/academics | planning |
| Premium · Setup | **Curriculum mapping and versions**. Map the board, subjects and chapters to classes. Preview imports and manage curriculum revisions and assignments. | /admin/academic-planner/curriculum<br>/staff/academics | curriculum |
| Premium | **Learning materials and videos**. Teachers publish course files and videos. Students open resources and resume supported videos. | /staff/lms-upload<br>/Screen/lms | materials |
| Elite · Setup | **Pacing risks and recovery plans**. Identify delayed topics, review schedule changes after holidays and approve a recovery plan. | /admin/academic-planner/risks<br>/admin/academic-planner/plans<br>/staff/academics | risks |
| Elite · Setup | **Curriculum command centre**. Compare coverage, pace, teacher progress and mastery across classes. Review exceptions and recommendations. | /admin/curriculum-command-center | command |
| Elite · Setup | **Question bank selection**. Search assigned chapters, select question revisions, inspect conflicts and publish a selection to an assessment. | /learning/question-bank | questionBank |
| Elite · Setup | **Assessment delivery**. Manage assessment papers, published snapshots, attempts and submissions for assigned work. | /learning/assessment/[id]<br>/staff/academics | assessment |
| Elite · Setup | **Mastery and remediation**. Review competency progress, assign follow-up work and reassess learning gaps. | /staff/academics<br>/admin/curriculum-command-center | mastery |
| Elite · Setup | **Learning media by QR code**. Scan a learning code and open authorised media with a school account on a supported device. | /learning/scan<br>/q/[token] | media |
| Elite · Setup | **MAXX Fluency**. Practise reading aloud, save passages and review sessions. Microphone use requires consent. | /Screen/fluency | fluency |

## Families and communication

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Core | **Notices and circulars**. Publish school announcements and read updates addressed to the right school community. | /admin/notices<br>/staff/notices<br>/Screen/announcements | notices |
| Core | **Targeted notifications**. Choose class audiences, configure categories, inspect delivery batches and retry failed broadcasts. | /admin/notifications | broadcast |
| Core | **Complaints and responses**. Submit an issue, review its priority and track replies and status with school staff. | /Screen/complaints<br>/staff/complaints<br>/admin/complaints | complaints |
| Premium | **Student and parent portal**. Open a child’s dashboard, check their profile and school updates, and switch between linked accounts. | /(tabs)/home<br>/Screen/profile<br>/Screen/settings | home |
| Premium | **Family attendance history**. See session history and the current attendance snapshot for the selected student. | /Screen/attendance<br>/(tabs)/home | familyAttendance |
| Premium | **Family timetable and calendar**. View class periods, exam dates and upcoming school days from one account. | /(tabs)/timetable<br>/Screen/timetable<br>/Screen/calendar | familyCalendar |
| Premium | **Family fee statements**. Check dues, concessions, fine details and past payments. Download receipts and adjustment records. | /(tabs)/fees<br>/Screen/fees | familyFees |
| Premium | **Published student results**. View released exams and open a subject-by-subject result breakdown. | /(tabs)/results<br>/result-details | results |
| Premium | **Smart Diary**. Teachers share classwork, homework and attachments. Administrators can review entries by date and class. | /staff/diary<br>/admin/diary/history<br>/admin/diary/viewer<br>/Screen/diary | diary |
| Premium | **Offline diary drafts**. Keep pending diary uploads with the correct teacher, including when someone changes portals mid-upload. | /staff/diary | diaryQueue |
| Premium | **Enrolment-aware diary access**. Family diary requests check the child’s active enrolment before returning a class entry. | /Screen/diary | diaryScope |
| Premium | **English and Telugu reading support**. Use supported translations and listen to diary entries, announcements and complaints with a compatible device voice. | /Screen/diary<br>/Screen/announcements<br>/Screen/complaints<br>/Screen/settings | language |
| Premium | **Direct and group messages**. Find eligible recipients, send messages to a person or group and track unread conversations. | /admin/messages<br>/staff/messages<br>/Screen/messages | messages |
| Premium | **School stories and photo gallery**. Share school stories with families, track views and manage images for the school website. | /admin/school-stories<br>/staff/school-stories<br>/admin/website-gallery | stories |
| Premium | **Home banners and celebrations**. Arrange school slides and manage the celebrations that appear on the home screen. | /admin/hero-slides | hero |
| Premium | **Targeted in-app updates**. Create an update, estimate its audience, test it and pause or resume delivery. Review reads and acknowledgements. | /admin/popup-editor<br>/admin/popup-manager<br>/admin/popup-analytics<br>/updates | popups |
| Elite · Setup | **Assisted diary preparation**. Extract text from classroom material, transcribe notes and review the draft before publishing. | /staff/diary | diaryAssist |
| Elite · Setup | **AI doubt assistance**. Ask a study question and review a class-appropriate explanation when the school enables AI support. | /Screen/aiChat | chat |

## Content and enrichment

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Premium | **School Daily**. Browse school content, open an article and save items to revisit. | /Screen/schoolDaily<br>/Screen/contentDetail | dailyContent |
| Premium | **Content review and publishing**. Prepare articles and media, review translations, schedule publication and restore earlier versions. | /admin/content<br>/admin/content/editor<br>/admin/content/versions | content |
| Premium | **Career guidance**. Browse career development programmes and open the material for a selected programme. | /Screen/dcgd<br>/Screen/dcgdProgram | career |
| Premium | **Money Science**. Open financial literacy lessons and read the associated learning material. | /Screen/moneyScience | money |
| Premium | **Life values**. Explore short readings on values and everyday decisions. | /Screen/lifeValues | values |
| Premium | **Science projects**. Browse project ideas and follow links to supporting resources. | /Screen/scienceProjects | science |

## Admissions and enrolment

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Premium | **Admission enquiries**. Collect family contact details and admission enquiries, and check for duplicates. | /admission/enquiry | enquiry |
| Premium | **Applicant portal**. Applicants can sign in, submit an application, upload documents, exchange messages and check the decision. | /admission/login<br>/admission/dashboard | applicant |
| Premium | **Admissions pipeline**. Review enquiries, verify documents, schedule interviews and move applications through decisions, waitlists and enrolment. | /admin/admissions<br>/admin/admissions/[id]<br>/staff/admissions<br>/staff/admission-detail | admission |
| Premium | **Admission workflow settings**. Set capacity, admission numbers, required documents, workflow stages and response times. | /admin/admissions/workflow-config | admissionConfig |
| Elite | **Admissions analysis**. Compare application stages and monitor conversion from enquiry to enrolment. | /admin/admissions/analytics | admissionStats |

## Library and hostel

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Premium · Setup | **Library desk and catalogue**. Manage book titles, individual copies, borrower records, loan rules and library account preferences. | /library<br>/library/dashboard<br>/library/catalog<br>/library/settings<br>/library/account-settings | library |
| Premium · Setup | **Loans and reservations**. Issue, renew and return books, manage reservations, collect charges and review circulation reports. | /library/loans<br>/library/reservations<br>/library/reports | loans |
| Premium · Setup | **Library staff tools**. Review school complaints, submit leave requests and access authorised login-card tools from the library desk. | /library/complaints<br>/library/leaves<br>/library/student-login-qr<br>/library/role-login-qr | librarian |
| Premium | **Hostel rooms and allocations**. Manage blocks, room capacity and fees, assign students and review room requests with families. | /admin/hostel<br>/accounts/hostel<br>/Screen/hostel | hostel |

## Transport

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Premium | **Routes, buses and rosters**. Create routes and ordered stops, assign buses and drivers, and place students on the correct route. | /admin/transport<br>/admin/routeDetail | fleet |
| Premium | **Transport data import**. Download a template, preview a batch, commit assignments and export rows that need correction. | /admin/transport-import | import |
| Premium | **Route calibration**. Review stop locations and update or reset the route calibration used for tracking. | /admin/route-calibration<br>/admin/routeDetail | calibration |
| Premium | **Driver trip controls**. Review the assigned vehicle, start a trip, update stops and close the trip. Drivers can also open their profile and updates. | /driver/dashboard<br>/driver/trip<br>/driver/profile<br>/driver/updates<br>/driver/calendar<br>/driver/payslip | trips |
| Premium | **Bus attendance**. View each stop’s roster, record boarding and review the trip attendance summary. | /driver/students<br>/driver/bus-attendance | boarding |
| Premium | **Live bus tracking**. Monitor active routes from the office and let families check their assigned bus and approaching-stop updates. Live location requires a connected driver device. | /admin/live-bus-tracking<br>/Screen/busTracker | tracking |
| Premium | **Transport fees**. Review route charges, student transport balances and payments in Accounts. | /accounts/transport-fees | transportFees |
| Premium · Setup | **Driver SOS alerts**. A repeated alert for the same vehicle reuses its active or acknowledged incident within the school. | /driver/trip<br>/admin/live-bus-tracking | sos |
| Premium · Setup | **Trip incident monitoring**. Review driver alerts, sustained speeding incidents and cases where a student boarded the bus but was marked absent in class. | /driver/trip<br>/admin/live-bus-tracking | safety |

## Events

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Premium | **Event planning and registration**. Create an event from a template, review approvals, publish it and manage registrations and waiting lists. | /admin/events<br>/admin/events/create<br>/admin/events/[id]<br>/staff/events | events |
| Premium | **Family consent and event passes**. Check eligibility, register for an event, respond to consent requests and open an issued pass. | /Screen/events<br>/Screen/eventDetails | consent |
| Premium | **Event check-in**. Scan and validate event passes, mark attendance and identify missing participants. | /admin/events/[id]/scanner<br>/gatekeeper/event-verify | checkin |
| Premium | **Event collections and budgets**. Review event budgets, expenses and vendors. Track payments, waivers and refunds. | /accounts/event-collections<br>/admin/events/[id] | eventMoney |
| Elite | **Event teams and logistics**. Assign teams, tasks and volunteers, prepare a transport manifest and track event incidents. | /admin/events/[id]<br>/staff/events | coordination |
| Elite | **Competitions and certificates**. Record scores, finalise results, check house standings and issue verifiable event certificates. | /admin/events/[id]<br>/verify-certificate | competition |
| Elite | **Event reporting and closure**. Review feedback, check the closure list and generate an event report. | /admin/events/[id]/report | eventReport |

## Visitors and pickup

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Elite | **Gate management**. Set up gates, assign gatekeepers and configure visitor policies for each category. | /admin/visitors<br>/admin/visitors/gates<br>/admin/visitors/policies<br>/admin/visitors/settings<br>/gatekeeper/dashboard<br>/gatekeeper/calendar | visitors |
| Elite | **Visit requests and passes**. Request an appointment, approve or reject a visit, and share the resulting visitor pass with the gate. | /Screen/visitSchool<br>/Screen/visitorPass<br>/admin/visitors/approvals<br>/gatekeeper/expected | visits |
| Elite | **Visitor check-in and exit**. Register a walk-in, scan a pass, verify the record and check visitors in or out. | /gatekeeper/walkin<br>/gatekeeper/scanner<br>/gatekeeper/verify | gate |
| Elite | **Live visitor register**. See who is on campus, search earlier visits and review entry and exit history. | /admin/visitors/history<br>/admin/visitors/live<br>/gatekeeper/inside<br>/gatekeeper/search | inside |
| Elite | **Authorised student pickup**. Manage approved guardians, create a pickup pass and verify the release at the gate. | /Screen/authorizedGuardians<br>/Screen/studentPickup<br>/gatekeeper/pickup | pickup |
| Elite | **Contractors and deliveries**. Log deliveries and collection, record material movements and maintain contractor and vehicle registers. | /gatekeeper/contractors<br>/gatekeeper/deliveries<br>/gatekeeper/materials<br>/gatekeeper/vehicles | deliveries |
| Elite | **Visitor incidents and watchlist**. Record gate incidents and review flagged visitors with authorised administrators. | /gatekeeper/incidents<br>/admin/visitors/incidents<br>/admin/visitors/watchlist | incidents |
| Elite | **Emergency visitor register**. Activate an emergency, reconcile the visitor register and record resolution with the gate team. | /admin/visitors/emergency<br>/gatekeeper/emergency | emergency |

## Analysis and follow-up

| Minimum | Feature and scope | App routes | Feature ID |
|---|---|---|---|
| Premium | **App adoption**. Track school app adoption and review which groups still need onboarding. | /admin/app-adoption | adoption |
| Elite | **School performance reports**. Compare collection trends, attendance, academic results and staff metrics by period and drill into a selected metric. | /admin/reports<br>/admin/analytics/[metric] | reports |
| Elite | **Risk reviews and meeting notes**. Review risk indicators, explore a heatmap and prepare student-specific talking points. | /admin/smart-insights | insights |
| Elite | **School and class insights**. Review learning signals by school, class and student and record the outcome of an intervention. | /admin/school-intelligence<br>/admin/class-intelligence<br>/staff/student-intelligence | intelligence |
| Elite · Setup | **Teacher observations**. Record observations, attach supporting evidence, classify learning or behaviour and schedule follow-ups. | /staff/anecdotes | anecdote |
| Elite · Setup | **Offline observation drafts**. Keep pending observations on the device and update a saved draft without duplicating it. | /staff/anecdotes | observationQueue |
| Elite | **Family progress timeline**. Share approved progress updates and insights marked for family viewing. | /Screen/studentProgress | progress |
| Elite · Setup | **SchoolIMS Copilot**. Ask questions about authorised school records, revisit conversations and give feedback. Voice options depend on language and device setup. | /admin/copilot | copilot |

## Refresh

From SuperAdminFrontend in the shared workspace, run `node scripts/schoolims-catalog/build.mjs` to regenerate the indexes and both app catalogues. Add `--check` for a read-only coverage and consistency check. Edit features.mjs for scope and apiFeatures.mjs for endpoint grouping. Review new route declaration patterns in routes.mjs. Test references identify focused checks, which must be run separately.
