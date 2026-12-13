import { brandColors, liquidGlossColors, salesColors } from '../../constants/experienceColors';

const editable = `:is(
  input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="button"], [type="submit"],
    [type="reset"], [type="image"], [type="range"], [type="color"], [type="file"]),
  textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"]
)`;
const controls = `:where(
  button, a[href], label:has(input[type="checkbox"], input[type="radio"]), input:not([type="hidden"]),
  select, ${editable}, [data-field-frame], [role="button"], [role="tab"], [role="link"], [role="checkbox"],
  [role="radio"], [role="menuitem"], [role="option"], [role="switch"], [role="treeitem"],
  [tabindex="0"]:not([role="dialog"], [role="grid"])
)`;
const targets = `:where(:is(${controls}, tbody tr, [data-liquid-row], [data-liquid-surface]):not(${editable}, [data-liquid-backdrop], .workspace-id-grip))`;
const scope = ':where([data-liquid-gloss])';
const enabled = ':not(:disabled, [aria-disabled="true"], [readonly])';

function palette(mode: 'light' | 'dark') {
  const { sweep, shine, rim, shadow } = liquidGlossColors[mode];
  return `[data-liquid-gloss="${mode}"] {
    --liquid-sweep-color: ${sweep};
    --liquid-shine: ${shine};
    --liquid-rim: ${rim};
    --liquid-shadow: ${shadow};
    --liquid-blend: ${mode === 'light' ? 'multiply' : 'lighten'};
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
    ${scope} ${targets} {
      --liquid-width: 0%;
      --liquid-color: var(--liquid-sweep-color);
      background-image: linear-gradient(var(--liquid-color), var(--liquid-color));
      background-repeat: no-repeat;
      background-position: left center;
      background-size: var(--liquid-width) 100%;
      background-blend-mode: var(--liquid-blend);
      transition: background-size 460ms cubic-bezier(.22,1,.36,1), border-color 190ms ease, box-shadow 190ms ease !important;
    }
    ${scope} [data-field-frame] { background-clip: padding-box; }
    /* The dashboard already signals hover and focus on the control itself. */
    #executive-dashboard ${targets} {
      --liquid-sweep-color: transparent;
      transition: opacity 90ms ease !important;
    }
    #executive-dashboard [data-liquid-fill] { --liquid-color: transparent; }
    ${scope} [data-finance-tab] { --liquid-sweep-color: transparent; }
    ${scope} :is([data-liquid-surface], [data-liquid-fill]) {
      background-image: linear-gradient(var(--liquid-color), var(--liquid-color)),
        linear-gradient(158deg, var(--liquid-shine), transparent 48%);
      background-size: var(--liquid-width) 100%, 100% 100%;
      background-blend-mode: var(--liquid-blend), normal;
      box-shadow: inset 0 1px 0 var(--liquid-rim), 0 3px 12px var(--liquid-shadow);
    }
    ${scope} [data-liquid-chrome] {
      background-image: linear-gradient(156deg, var(--liquid-shine), transparent 72%);
      box-shadow: inset 0 1px 0 var(--liquid-rim);
    }
    ${scope} [data-liquid-chrome="accent"] { --liquid-shine: ${salesColors.heroGlint}; }
    ${scope} [data-liquid-fill] {
      --liquid-blend: normal;
      --liquid-shine: ${salesColors.heroGlint};
      --liquid-color: ${brandColors.redDark};
    }
    ${scope} [data-liquid-fill="strong"] { --liquid-color: ${salesColors.actionHover}; }
    ${scope} [data-liquid-fill="danger"] { --liquid-color: #95263B; }
    .workspace-profile :is(.workspace-profile-trigger, .workspace-id-close) { --liquid-color: var(--id-inset); }
    .workspace-profile .workspace-id-grip:focus-visible { outline-offset: 4px; }
    @media (hover: hover) and (pointer: fine) {
      ${scope} ${targets}${enabled}:not([data-field-frame]):hover,
      ${scope} [data-field-frame]:hover:has(> ${editable}${enabled}) { --liquid-width: 100%; }
      ${scope} :is(tbody tr, [data-liquid-row], [data-liquid-surface]):not([role="button"]):has(${controls}:hover) {
        --liquid-width: 0%;
      }
    }
    ${scope} ${targets}${enabled}:focus-visible { --liquid-width: 100%; }
    ${scope} [data-field-frame]:has(> ${editable}${enabled}:focus-visible) { --liquid-width: 100%; }
    @media (prefers-reduced-motion: reduce) {
      ${scope} ${targets} { transition: none !important; }
    }
    @media (forced-colors: active) {
      ${scope} :is(${targets}, [data-liquid-chrome]) { background-image: none !important; box-shadow: none !important; }
    }
  `;
  document.head.appendChild(style);
}
