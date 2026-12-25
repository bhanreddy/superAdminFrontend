import { liquidGlossColors, salesColors } from '../../constants/experienceColors';

const scope = ':where([data-liquid-gloss])';
// React Native Web gives even handler-less Pressables a tab index. Only an
// action role (or a native action element) makes a card or row interactive.
const controls = `:where(
  button, a[href], summary, [role="button"], [role="link"], [role="tab"],
  [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"],
  [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="treeitem"]
)`;
const fields = 'input, textarea, select, [data-field-frame], [contenteditable]:not([contenteditable="false"])';
const nestedControl = `:is(${controls}, ${fields})`;
const target = `${scope} ${controls}:where(:not(
  ${fields}, [data-liquid-backdrop], .workspace-id-grip,
  :disabled, [disabled], [aria-disabled="true"], [aria-busy="true"], [readonly], [aria-readonly="true"]
))`;

function palette(mode: 'light' | 'dark') {
  const { shine, rim, shadow, hoverTint } = liquidGlossColors[mode];
  return `[data-liquid-gloss="${mode}"] {
    --liquid-sweep-color: ${hoverTint};
    --liquid-shine: ${shine};
    --liquid-rim: ${rim};
    --liquid-shadow: ${shadow};
  }`;
}

export function syncLiquidGloss(isDark: boolean) {
  document.documentElement.dataset.liquidGloss = isDark ? 'dark' : 'light';
  if (document.getElementById('nexsyrus-liquid-gloss')) return;
  const style = document.createElement('style');
  style.id = 'nexsyrus-liquid-gloss';
  style.textContent = `
    ${palette('light')}
    ${palette('dark')}
    ${scope} :is([data-liquid-surface], [data-liquid-fill]) {
      background-image: linear-gradient(158deg, var(--liquid-shine), transparent 48%);
      box-shadow: inset 0 1px 0 var(--liquid-rim), 0 3px 12px var(--liquid-shadow);
    }
    ${scope} [data-liquid-chrome] {
      background-image: linear-gradient(156deg, var(--liquid-shine), transparent 72%);
      box-shadow: inset 0 1px 0 var(--liquid-rim);
    }
    ${scope} :is([data-liquid-chrome="accent"], [data-liquid-fill]) { --liquid-shine: ${salesColors.heroGlint}; }
    .workspace-profile .workspace-id-grip:focus-visible { outline-offset: 4px; }

    @media (hover: hover) and (pointer: fine) and (forced-colors: none) {
      /* Keep the fill beneath the content without replacing the control's
         background, positioning, press transform or focus outline. */
      ${target} {
        position: relative;
        isolation: isolate;
        --liquid-color: var(--liquid-sweep-color);
      }
      /* Let nested controls keep their own focus outlines and popovers. */
      ${target}:where(:not(:has(${nestedControl}))) { overflow: clip; }
      /* Primary buttons may use the finance or workspace accent. */
      ${scope} [data-liquid-fill="brand"] { --liquid-color: rgb(0 0 0 / 20%); }
      ${scope} [data-liquid-fill="strong"] { --liquid-color: ${salesColors.actionHover}; }
      ${scope} [data-liquid-fill="danger"] { --liquid-color: #95263B; }
      ${target}::before {
        content: "";
        position: absolute;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        border-radius: inherit;
        background-color: var(--liquid-color);
        transform-origin: left center;
        transform: scaleX(0);
        transition: transform 180ms ease-out;
      }
      ${target}:hover::before {
        transform: scaleX(1);
        transition-duration: 280ms;
        transition-timing-function: cubic-bezier(.22, .7, .3, 1);
      }
      /* Only the innermost hovered control should fill. */
      ${target}:hover:has(${nestedControl}:hover)::before {
        transform: scaleX(0);
        transition: none;
      }
      @media (prefers-reduced-motion: reduce) {
        ${target}::before, ${target}:hover::before { transition: none; }
      }
    }
    @media (forced-colors: active) {
      ${scope} :is([data-liquid-surface], [data-liquid-fill], [data-liquid-chrome]) {
        background-image: none !important;
        box-shadow: none !important;
      }
    }
  `;
  document.head.appendChild(style);
}
