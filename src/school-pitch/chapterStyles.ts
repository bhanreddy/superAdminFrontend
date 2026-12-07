export const chapterStyles = `
.sp-dialog {
  --frame: #101722;
  --line: #ffffff20;
  --gold: #efd195;
  background: var(--frame);
  overflow: hidden;
}
.sp-dialog .sp-bar, .sp-dialog .sp-foot {
  flex-shrink: 0;
  background: var(--frame);
  border-bottom: 1px solid var(--line);
}
.sp-dialog .sp-foot { border-bottom: 0; border-top: 1px solid var(--line); }
.sp-room { flex: 1; min-height: 0; position: relative; }
.sp-home-layer, .sp-slide-layer { position: absolute; inset: 0; overflow: auto; }
.sp-home-layer { z-index: 0; }
.sp-slide-layer { z-index: 1; background: var(--frame); }
.sp-offstage { visibility: hidden; pointer-events: none; }
.sp-wall {
  min-height: 100%;
  max-width: 1510px;
  margin-inline: auto;
  padding: clamp(20px, 3vw, 44px);
  display: grid;
  align-content: center;
  gap: clamp(18px, 2.6vh, 32px);
}
.sp-wall-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 32px; }
.sp-wall-head h1 {
  font: 400 clamp(30px, 4.2vw, 64px) / 1.06 Georgia, serif;
  letter-spacing: -.048em;
  text-wrap: balance;
  margin: 8px 0 0;
}
.sp-wall[lang=te] h1 { font-size: clamp(29px, 3.6vw, 54px); line-height: 1.32; letter-spacing: 0; }
.sp-wall-track { margin: 0; color: var(--gold); font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; }
.sp-wall-actions { flex-shrink: 0; display: grid; gap: 10px; justify-items: end; }
.sp-wall-actions > span, .sp-count { color: #b8c5d4; font-size: 13px; font-variant-numeric: tabular-nums; }
.sp-dialog .sp-wall-start {
  background: var(--gold); color: #222326; border: none;
  font-weight: 750; font-size: 14px; padding-inline: 16px;
}
.sp-wall-start span { margin-left: 7px; }
.sp-dialog .sp-wall-start:hover { background: #ffe5b4; }
.sp-chapters { display: grid; grid-template-columns: repeat(5, minmax(0,1fr)); gap: clamp(10px, 1.25vw, 18px);  }
.sp-dialog .sp-chapters > button {
  display: flex; flex-direction: column; padding: 0; border: 1px solid #344558; text-align: start;
  border-radius: 10px; overflow: hidden; background: #192537; height: 100%;
  transition: border-color 160ms ease, background-color 160ms ease;
}
.sp-dialog .sp-chapters > button:hover { border-color: #bd9e6e; }
.sp-dialog .sp-chapters > button[aria-current=true] { border-color: var(--gold); background: #253247; }
.sp-chapter-art {
  display: block; overflow: hidden; width: 100%; aspect-ratio: 1.92;
  background: #dbe3eb; border-bottom: 1px solid #344558;
}
.sp-chapter-art img { width: 100%; height: 100%; display: block; object-fit: contain; }
.sp-chapter-meta { display: flex; justify-content: space-between; width: 100%; padding: 9px 11px 3px; color: var(--gold); font: 650 11px/1 Inter,system-ui,sans-serif; }
.sp-chapter-title { display: block; padding: 4px 11px 12px; font-size: clamp(13px, 1.2vw, 18px); line-height: 1.22; font-weight: 650; }
.sp-wall[lang=te] .sp-chapter-title { line-height: 1.45; }
.sp-wall-intro .sp-wall-head { animation: sp-wall-rise .38s both; }
.sp-wall-intro .sp-chapters > button { animation: sp-wall-rise .42s cubic-bezier(.22,.7,.23,1) calc(50ms + var(--chapter) * 24ms) backwards; }
@keyframes sp-wall-rise { from { opacity: 0; transform: translateY(7px); } to { opacity: 1; transform: none; } }
.sp-flight {
  display: block; position: fixed; z-index: 3; pointer-events: none; visibility: hidden;
  transform-origin: center; will-change: transform, opacity; border-radius: 7px;
}
.sp-dialog[data-transition] .sp-room, .sp-dialog[data-transition] .sp-foot { pointer-events: none; }
/* Keep the programmatically focused slide heading readable in the Super Admin theme. */
.sp-dialog .sp-title:focus { outline: none !important; }
.sp-admin { padding: 2cqw; border: 1px solid #192b4626; background: #fff; border-radius: 14px; box-shadow: 0 12px 34px #192b4618; }
.sp-admin header { display: grid; gap: .5cqw; padding-bottom: 1.25cqw; border-bottom: 1px solid #dbe1e7; }
.sp-admin header strong { font-size: 1.7cqw; }
.sp-admin header span, .sp-admin small { color: #46566b; font-size: 1.03cqw; }
.sp-admin dl > div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 1cqw 0; border-bottom: 1px solid #dbe1e7; }
.sp-admin dt { font-size: 1.24cqw; font-weight: 650; }
.sp-admin dd { white-space: nowrap; margin: 0; font: 400 2.2cqw/1.15 Georgia,serif; }
.sp-admin .sp-request { font-size: 1.05cqw; color: #46566b; margin-bottom: 0; }
.sp-admin button { margin-top: .9cqw; background: #192b46; color: white; font-weight: 650; }
.sp-admin button:hover { background: #344964; }
.sp-adoption { display: grid; grid-template-columns: .85fr 1fr; gap: 2cqw; align-items: center; }
.sp-adoption img { display: block; width: 100%; height: auto; max-height: 22cqw; object-fit: cover; border-radius: 10px; }
.sp-slide.adopt .sp-adoption .sp-plan { display: block; }
.sp-slide.adopt .sp-adoption .sp-plan li { font-size: 1.5cqw; padding: .85cqw 0; }
.sp-slide.adopt .sp-adoption .sp-plan li::before { display: inline; font-size: 1.45cqw; }
@media (max-width: 760px) {
  .sp-wall-head { gap: 14px; align-items: start; flex-direction: column; }
  .sp-wall-actions { display:flex; flex-wrap: wrap-reverse; align-items: center; }
  .sp-chapters { grid-template-columns: repeat(2, minmax(0,1fr)); }
}
@media (max-width: 920px), (max-height: 540px) {
  .sp-admin { padding: 16px; }
  .sp-admin header { padding-bottom: 10px; }
  .sp-admin header strong { font-size: 20px; }
  .sp-admin header span, .sp-admin small, .sp-admin .sp-request { font-size: 13px; }
  .sp-admin dl > div { padding: 9px 0; }
  .sp-admin dt { font-size: 15px; }
  .sp-admin dd { font-size: 23px; }
  .sp-adoption { gap: 14px; }
  .sp-adoption img { max-height: 165px; }
  .sp-slide.adopt .sp-adoption .sp-plan li, .sp-slide.adopt .sp-adoption .sp-plan li::before { font-size: 14px; }
}

.sp-slide.feature { grid-template-columns: .77fr 1.23fr; gap: 4%; }
.sp-demo {
  border: 1px solid #d7dee6; border-radius: 14px; background: white; color: #182f49;
  box-shadow: 0 14px 38px #182f4918; overflow: hidden; font-size: max(13px, 1.12cqw);
}
.sp-demo-head {
  background: #182f49; color: #fff9eb; border-bottom: 2px solid #dfba80;
  display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline;
  column-gap: 12px; row-gap: 4px; padding: .8cqw 1.3cqw; font-weight: 680;
}
.sp-demo-head small { color: #f3d5a1; font-size: .85em; font-weight: 500; }
.sp-demo-controls { display: flex; flex-wrap: wrap; gap: .4cqw; padding: .75cqw 1.1cqw; background: #eff3f7; }
.sp-demo-controls button {
  font-size: 1em; font-weight: 650; min-height: 38px; color: #243b55; background: white; border: 1px solid #bccbda;
}
.sp-demo-controls button:hover { background: #dce7f2; }
.sp-demo-controls button[aria-pressed=true] { background: #203a56; border-color: #203a56; color: white; }
.sp-demo-frame { padding: 1cqw 1.35cqw 1.35cqw; }
.sp-demo-frame.has-picture { display: grid; align-items: center; gap: 1.1cqw; }
.sp-demo-voice .sp-demo-frame.has-picture, .sp-demo-parent .sp-demo-frame.has-picture {
  grid-template-columns: .62fr 1fr;
}
.sp-demo-image { position: relative; overflow: hidden; background: #edf2f7; border: 1px solid #cbd6e0; border-radius: 8px; }
.sp-demo-image img { display: block; width: 100%; height: auto; }
.sp-demo-voice .sp-demo-image img, .sp-demo-parent .sp-demo-image img { max-height: 26cqw; object-fit: cover; object-position: top; }
.sp-demo-exams .sp-demo-image img { max-height: 13cqw; object-fit: contain; }
.sp-demo-exams .sp-demo-image figcaption { padding: 3px 6px; font-size: 11px; color: #304a66; }
.sp-demo-bus .sp-demo-image figcaption { position: absolute; bottom: 0; right: 0; font-size: 10px; padding: 2px 5px; background: white; }
.sp-demo-image figcaption a { color: #1b405a; }
.sp-route-marker {
  position: absolute; left: 53.4%; top: 57.4%; width: 30px; height: 30px;
  transform: translate(-50%,-50%); border: 2px solid #2635b5; border-radius: 50%;
  box-shadow: 0 0 0 2px #fffffff0; pointer-events: none;
}
.sp-route-marker.sp-stop-reached { left: 56.8%; top: 60.5%; width: 24px; height: 24px; border-color: #076a54; }
.sp-motion .sp-route-marker.sp-stop-reached { animation: sp-reach .52s cubic-bezier(.2,.66,.3,1) both; }
@keyframes sp-reach {
  from { transform: translate(calc(-50% - 1.45cqw),calc(-50% - .64cqw)); opacity: .35; }
  to { transform: translate(-50%,-50%); opacity: 1; }
}
.sp-demo-reading { min-width: 0; }
.sp-demo-result h2 { margin: 0 0 .5cqw; font-size: 1.18em; line-height: 1.35; }
.sp-demo-result p, .sp-demo-prompt { margin: 0 0 .64cqw; line-height: 1.52; }
.sp-demo-result dl > div { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; border-top: 1px solid #d8e1e9; padding: .44cqw 0; }
.sp-demo-result dd { margin: 0; font-weight: 700; }
.sp-motion .sp-demo-result:not([data-step="0"]) { animation: sp-in .3s both; }
.sp-demo-audio { color: #243b55; font-size: .95em; font-weight: 650; }
.sp-demo-audio audio { display: block; width: 100%; height: 44px; min-width: 0; margin-top: 6px; }
.sp-paper { border: 1px solid #e3d7c9; border-top: 3px solid #b7966a; background: #fffcf5; padding: 9px 12px; }
.sp-paper p:last-child { margin-bottom: 0; }
.sp-paper img { width: 56%; height: auto; display: block; margin: 0 auto 7px; }
.sp-close-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.sp-close-actions a + a { color: #243b55; background: #e6edf3; }
@media (max-width: 920px), (max-height: 540px) {
  .sp-slide.feature { grid-template-columns: 1fr; gap: 18px; }
  .sp-demo { font-size: 14px; }
  .sp-demo-head { padding: 10px 13px; }
  .sp-demo-controls { gap: 6px; padding: 8px 10px; }
  .sp-demo-controls button { min-height: 44px; }
  .sp-demo-frame { padding: 11px; }
  .sp-demo-frame.has-picture { gap: 10px; }
  .sp-demo-voice .sp-demo-image img, .sp-demo-parent .sp-demo-image img { max-height: 200px; }
  .sp-demo-exams .sp-demo-image img { max-height: 150px; }
  .sp-demo-result p, .sp-demo-result h2 { margin-bottom: 8px; }
  .sp-demo-result dl > div { padding: 7px 0; }
}
`;
