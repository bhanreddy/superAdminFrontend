# SchoolIMS school presentations

In Super Admin, open **Sales → Sales Playbook** and choose the school’s ERP experience. **Prepare for a visit → Chapter coaching** has a bilingual opener, the steps for a live demonstration, and what to verify in front of the school. **Present to a school** opens the buyer-facing chapter wall. The public product page links to `/presentations/first` and `/presentations/existing`.

## Run the presentation

Select **Start presentation** or choose any chapter. **Next** returns to the chapter wall, marks the chapter complete and recommends the next one. **Chapters** returns without recording completion. The final chapter returns to the completed wall. Progress belongs to the current session.

Right Arrow and Page Down advance or open the recommended chapter. Left Arrow and Page Up return to the wall and highlight the previous chapter. Home returns to the wall. R replays the chapter and resets its demo. Escape returns to the wall, then closes the presentation. Swipe horizontally over slide content on phones. The web preview opens into the matching live panel and returns to its card. The picture keeps its aspect ratio in both directions. When a card or panel is partly offscreen, the two views dissolve in place. The native player keeps the chapter wall in position under the slide. Reduced motion shows the same content immediately.

## What to show

| Chapter | In the presentation | In the approved live demo |
| --- | --- | --- |
| 1 · Principal overview | Sample attendance, collections and pending work | Start with one management question the school wants answered. |
| 2 · Principal’s Copilot | Two sample prompts, answers and sources | Ask for this month’s fee collections and unfinished attendance today. Confirm the dates and class scope. |
| 3 · Voice notifications | Actual Admin Notice and absence sound presets | Send holiday copy through Admin Notices to the test audience. Trigger an absence separately on a working day. Listen on a test parent phone. |
| 4 · Telugu parent app | Parent-app screen and prerecorded Telugu samples for Diary, Announcements and Complaints | Switch the parent app to Telugu. Open and play each item using the in-app Listen button. Verify a Telugu speech voice on the demo device. |
| 5 · Fee Recovery | Two 30+ day overdue accounts and example reminder cadence | Filter from the 31–60 day bucket onward. Open the automation rules and review pre-due, due-date and overdue stages. |
| 6 · Live bus tracking | Product map crop and the actual one-stop-away sound | Open the office map for an active demo route. Use a test parent at stop 3 and reach stop 2. Confirm the approaching-stop alert. |
| 7 · Exam Intelligence | Product chart crops and sample section comparison, learner history and teacher follow-up | Compare the same maths assessment, open one learner, assign a follow-up and review a later compatible exam. |
| 8 · PaperForge | A 20-mark maths preview, a science circuit question and a separate teacher marking key | Choose chapters, types and marks in an eligible question bank. Generate and inspect the student paper, figure and teacher key. |
| 9 · Staff adoption | Classroom photo and rural rollout steps | Practise on the school’s device and connection. Agree on training language, a pilot class or verified changeover and a named support contact. |
| 10 · Walkthrough | Fee screen crop, existing booking flow and published plans | Agree on a task to compare, a named operator and a review date. |

The presentation examples use local sample data and never call school APIs. Real sends, scheduled reminders, assignments and paper generation happen in the authorized demo environment during the meeting.

## Assets and shared source

The thumbnails are JPEG captures of the first demo state for each chapter in English and Telugu. The classroom card uses the slide’s actual classroom photo. Refresh the matching captures when a first demo state changes.

The parent and fee crops come from the SchoolIMS public demo assets. The bus map comes from the previously captured transport preview and includes OpenStreetMap attribution. The Exam Intelligence chart images are cropped from local product verification captures without school headings or student identifiers. The circuit is an original diagram for the sample question. Notification clips come from the SchoolIMS app’s bundled sounds. The three Telugu readings were recorded from the deck’s sample copy with the Geeta system voice.

Edit the buyer-facing source under `src/school-pitch` and assets under `public/school-pitch`. Run `node scripts/sync-school-pitch.mjs /path/to/nexsyrus/apps/SchoolIMS` to update the website checkout. Private visit scripts are in `src/content/schoolPitchCoaching.ts` and `src/content/schoolSalesPlaybook.ts`.
