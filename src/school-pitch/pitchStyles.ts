// Scoped to the native HTML dialog so the website and Expo shell keep their own styles.
export const pitchStyles = `
.sp-dialog {
  --paper: #fffcf5;
  --ink: #192b46;
  --red: #a12630;
  --gold: #f2cb82;
  position: fixed;
  inset: 0;
  margin: 0;
  padding: 0;
  border: 0;
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  color: #fff;
  background: #161e2b;
  font-family: Inter, system-ui, sans-serif;
  color-scheme: dark;
}
.sp-dialog[open] {
  display: flex;
  flex-direction: column;
}
.sp-dialog::backdrop {
  background: #161e2b;
}
.sp-dialog * {
  box-sizing: border-box;
}
.sp-dialog button,
.sp-dialog a {
  font: inherit;
  cursor: pointer;
}
.sp-dialog :focus-visible {
  outline: 3px solid #dd9c44;
  outline-offset: 3px;
}
.sp-dialog button:disabled {
  opacity: 0.35;
  cursor: default;
}
.sp-bar,
.sp-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 5px clamp(12px, 3vw, 50px);
  min-height: 54px;
  background: #161e2b;
}
.sp-bar strong {
  font-size: 19px;
  letter-spacing: -0.6px;
}
.sp-tools {
  display: flex;
  align-items: center;
  gap: 4px;
}
.sp-dialog button {
  --liquid-color: #ffffff18;
  border: 0;
  color: inherit;
  background: transparent;
  padding: 8px 12px;
  border-radius: 6px;
  min-height: 44px;
}
.sp-foot {
  min-height: 56px;
  position: relative;
}
.sp-foot .sp-next {
  --liquid-color: var(--liquid-sweep-color);
  background: var(--paper);
  color: var(--ink);
  font-weight: 700;
}
.sp-progress {
  display: flex;
  gap: 3px;
}
.sp-progress i {
  width: 11px;
  height: 3px;
  background: #536071;
}
.sp-progress i.on {
  background: var(--gold);
}
.sp-well {
  flex: 1;
  min-height: 0;
  display: grid;
  place-items: center;
  overflow: auto;
}
.sp-stage {
  container-type: inline-size;
  position: relative;
  isolation: isolate;
  color: var(--ink);
  background: var(--paper);
  width: min(100%, calc((100dvh - 114px) * 16 / 9), 1760px);
  aspect-ratio: 16/9;
  overflow: hidden;
}
.sp-slide {
  height: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  gap: 5%;
  padding: 5.5%;
  --accent: #a12630;
  --tint: #f1e2d4;
}
.sp-slide.existing {
  --accent: #284964;
  --tint: #dce7ec;
}
.sp-slide.cover,
.sp-slide.close {
  background: #822630;
  color: var(--paper);
}
.sp-slide.existing.cover,
.sp-slide.existing.close {
  background: #192b46;
}
.sp-slide.impact {
  background: #eee9dd;
}
.sp-slide.value {
  background: #e7ede9;
}
.sp-copy {
  min-width: 0;
}
.sp-eyebrow {
  font-size: max(12px, 1.05cqw);
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--accent);
  margin: 0 0 1.7cqw;
}
.cover .sp-eyebrow,
.close .sp-eyebrow {
  color: var(--gold);
}
.sp-title {
  font-family: Georgia, serif;
  font-size: 4.25cqw;
  line-height: 1.05;
  letter-spacing: -0.045em;
  font-weight: 500;
  margin: 0;
  text-wrap: balance;
}
.sp-body {
  font-size: 1.46cqw;
  line-height: 1.52;
  margin: 1.8cqw 0 0;
  max-width: 39em;
}
.sp-slide[lang="te"] .sp-title {
  line-height: 1.38;
  font-size: 3.45cqw;
  letter-spacing: 0;
}
.sp-slide[lang="te"] .sp-body {
  line-height: 1.65;
}
.sp-art {
  min-width: 0;
  color: var(--ink);
  font-size: 1.5cqw;
}
.sp-art figure,
.sp-art ul,
.sp-art ol,
.sp-art dl {
  margin: 0;
}
.sp-art figcaption {
  font-size: 1.16cqw;
  font-weight: 650;
}
.sp-product {
  background: #f2e8d5;
  border-radius: 1.4cqw;
  padding: 1.8cqw;
  display: flex;
  align-items: center;
  gap: 2.4cqw;
  justify-content: center;
}
.sp-device {
  width: 48%;
  border: 6px solid #192333;
  border-radius: 2cqw;
  background: white;
  overflow: hidden;
  box-shadow: 0 14px 28px #16223427;
}
.sp-device img,
.sp-diary img,
.sp-invite img {
  display: block;
  width: 100%;
  height: auto;
}
.sp-product figcaption {
  max-width: 8em;
}
.sp-file-stack {
  padding: 1cqw 3cqw;
}
.sp-file {
  position: relative;
  background: #fff;
  border: 1px solid #d5cebd;
  padding: 1.45cqw 1.9cqw;
  box-shadow: 0 8px 20px #192b4610;
  transform: rotate(calc((var(--order) - 1) * 2deg));
  margin-left: calc(var(--order) * 1cqw);
  font-family: Georgia, serif;
  font-size: 2cqw;
}
.sp-file i {
  display: block;
  width: 75%;
  height: 1px;
  background: #ded7c9;
  margin-top: 0.7cqw;
}
.sp-file i:last-child {
  width: 50%;
}
.sp-art ol,
.sp-art ul {
  list-style: none;
  padding: 0;
}
.sp-sequence li,
.sp-plan li,
.sp-quote li {
  padding: 1.55cqw 0;
  border-bottom: 1px solid #192b463d;
  font-weight: 600;
}
.sp-sequence li {
  font-family: Georgia, serif;
  font-size: 2.3cqw;
}
.sp-sequence li + li:before {
  content: "↳";
  color: var(--accent);
  margin-right: 1cqw;
}
.sp-plan {
  counter-reset: phase;
}
.sp-plan li {
  counter-increment: phase;
}
.sp-plan li:before {
  content: counter(phase, decimal-leading-zero);
  color: var(--accent);
  margin-right: 1.2cqw;
  font-variant-numeric: tabular-nums;
}
.sp-flow,
.sp-ledger,
.sp-diary,
.sp-quote,
.sp-invite {
  border-radius: 1.1cqw;
  overflow: hidden;
  border: 1px solid #192b4626;
  background: #fff;
}
.sp-model {
  position: relative;
  background: var(--tint);
  aspect-ratio: 1.9;
  display: grid;
  place-items: center;
  font-size: 4cqw;
}
.first .sp-model {
  background: #e3ede5 url('/school-pitch/first-workflow.jpg') center / cover;
}
.existing .sp-model {
  background: #f3e8dc url('/school-pitch/existing-workflow.jpg') center / cover;
}
.sp-flow ol {
  display: flex;
}
.sp-flow li {
  flex: 1;
  padding: 1cqw;
  font-size: 1.13cqw;
  font-weight: 700;
}
.sp-ledger,
.sp-quote {
  padding: 2cqw;
  box-shadow: 0 10px 35px #192b4610;
}
.sp-ledger header,
.sp-quote h2 {
  font-size: 1.65cqw;
  font-weight: 700;
  margin: 0 0 1cqw;
}
.sp-ledger dl > div {
  display: flex;
  justify-content: space-between;
  padding: 1.1cqw 0.5cqw;
  border-top: 1px solid #d4d9d9;
}
.sp-ledger dd {
  margin: 0;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
}
.sp-result {
  background: #edf2ed;
}
.sp-ledger button,
.sp-invite a {
  background: var(--ink);
  color: white;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 1cqw;
  padding: 0.9cqw 1.4cqw;
  font-weight: 650;
}
.sp-ledger button {
  --liquid-color: #314965;
}
.sp-confirm {
  color: #275c43;
  font-size: 1.25cqw;
}
.sp-diary figcaption,
.sp-invite {
  padding: 1.3cqw;
}
.sp-diary audio {
  width: 100%;
  height: 42px;
  margin-top: 0.7cqw;
  color-scheme: light;
}
.sp-diary ul {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.sp-quote a,
.sp-invite a {
  font-size: 1.25cqw;
}
.sp-quote a {
  color: var(--accent);
  display: inline-block;
  margin-top: 1.5cqw;
}
.sp-invite a {
  text-decoration: none;
  border-radius: 6px;
}
.sp-invite img {
  border-radius: 5px;
}
.sp-menu {
  position: absolute;
  z-index: 3;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  width: min(92vw, 430px);
  max-height: 60dvh;
  overflow: auto;
  padding: 8px;
  background: #243448;
  border: 1px solid #657080;
  border-radius: 10px;
  box-shadow: 0 10px 26px #0004;
}
.sp-menu button {
  display: block;
  text-align: left;
  width: 100%;
}
.sp-menu button[aria-current="true"] {
  background: #43576e;
}
.sp-page {
  display: flex;
  align-items: center;
  gap: 8px;
  font-variant-numeric: tabular-nums;
}
@keyframes sp-in {
  from {
    opacity: 0.25;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.sp-cover-fees {
  padding: 2.5cqw 1.4cqw;
  background: #eee1ce;
  border-top: 5px solid var(--gold);
  border-radius: 0.6cqw;
  box-shadow: 0 18px 40px #50151a33;
}
.sp-cover-fees figcaption {
  margin-bottom: 1.45cqw;
}
.sp-cover-fees img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 0.55cqw;
}
.sp-motion .sp-file span {
  display: block;
  animation-delay: calc(0.1s + var(--order) * 0.09s);
}
.sp-motion .sp-result dd {
  animation: sp-in 0.34s both;
}
@media (min-width: 921px) and (min-height: 541px) {
  .sp-slide.impact,
  .sp-slide.adopt {
    grid-template-columns: 1fr;
    align-content: center;
    gap: 4cqw;
  }
  .impact .sp-copy,
  .adopt .sp-copy {
    display: grid;
    grid-template-columns: 1.18fr 1fr;
    column-gap: 7%;
    align-items: start;
  }
  .impact .sp-eyebrow,
  .adopt .sp-eyebrow {
    grid-column: 1/-1;
  }
  .impact .sp-body,
  .adopt .sp-body {
    margin: 0.3cqw 0;
  }
  .sp-sequence,
  .sp-plan {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2.5cqw;
  }
  .sp-sequence li,
  .sp-plan li {
    border-top: 2px solid var(--accent);
    border-bottom: none;
    padding: 1.6cqw 0;
    font-size: 1.95cqw;
  }
  .sp-plan li:before {
    display: block;
    font-family: Georgia, serif;
    font-weight: 400;
    font-size: 2.65cqw;
    line-height: 1;
    margin-bottom: 1cqw;
  }
  .workflow .sp-copy,
  .parent .sp-copy {
    grid-column: 2;
    grid-row: 1;
  }
  .workflow .sp-art,
  .parent .sp-art {
    grid-column: 1;
    grid-row: 1;
  }
}
@media (max-width: 920px), (max-height: 540px) {
  .sp-stage {
    display: flex;
    flex-direction: column;
    container-type: normal;
    width: 100%;
    aspect-ratio: auto;
    min-height: 100%;
    overflow: visible;
  }
  .sp-well {
    display: block;
  }
  .sp-slide {
    flex: 1;
    height: auto;
    min-height: 100%;
    grid-template-columns: 1fr;
    align-content: center;
    gap: 24px;
    padding: 26px 20px;
  }
  .sp-title {
    font-size: clamp(34px, 7vw, 46px);
  }
  .sp-slide[lang="te"] .sp-title {
    font-size: 30px;
  }
  .sp-body,
  .sp-slide[lang="te"] .sp-body {
    font-size: 17px;
    line-height: 1.5;
    margin-top: 14px;
  }
  .sp-eyebrow {
    font-size: 12px;
    margin-bottom: 10px;
  }
  .sp-art {
    font-size: 16px;
    max-width: 520px;
    width: 100%;
    margin: auto;
  }
  .sp-art figcaption,
  .sp-flow li,
  .sp-quote a,
  .sp-invite a,
  .sp-confirm {
    font-size: 14px;
  }
  .sp-product {
    padding: 16px;
    gap: 20px;
  }
  .sp-device {
    width: 100px;
    border-radius: 16px;
  }
  .sp-file,
  .sp-sequence li,
  .sp-ledger header,
  .sp-quote h2 {
    font-size: 20px;
  }
  .sp-file,
  .sp-sequence li,
  .sp-plan li,
  .sp-quote li,
  .sp-ledger dl > div {
    padding: 12px;
  }
  .sp-ledger,
  .sp-quote,
  .sp-diary figcaption,
  .sp-invite {
    padding: 16px;
  }
  .sp-quote a,
  .sp-invite a {
    padding: 10px;
  }
  .sp-dialog button {
    padding: 6px 9px;
  }
  .sp-progress {
    display: none;
  }
  .sp-flow li {
    padding: 10px;
  }
  .sp-model {
    font-size: 32px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sp-dialog * {
    animation: none !important;
    transition: none !important;
  }
}
`;
