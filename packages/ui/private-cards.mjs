// Shared lightweight card and hover tokens. No raster assets or layout-changing animation.
export const CARD_CSS=String.raw`
:root{--card-surface:color-mix(in srgb,var(--surface) 58%,var(--base));--card-hover:color-mix(in srgb,var(--hover) 72%,var(--base));--card-edge:color-mix(in srgb,var(--line) 65%,transparent);--card-radius:18px;--card-gap:clamp(12px,2vw,20px);--card-teal:#397b72;--card-amber:#9b6a36;--card-lilac:#76638f;--card-blue:#486f9b}
:root[data-theme=dark]{--card-teal:#8cc1b4;--card-amber:#e2b585;--card-lilac:#b6a9d6;--card-blue:#99b8ea}
.soft-card{--card-accent:var(--card-teal);background:var(--card-surface);border:1px solid var(--card-edge);border-radius:var(--card-radius);min-width:0;position:relative}
.soft-card[data-tone=amber]{--card-accent:var(--card-amber)}
.soft-card[data-tone=lilac]{--card-accent:var(--card-lilac)}
.soft-card[data-tone=blue]{--card-accent:var(--card-blue)}
.soft-card:has(:is(.card-open,.tool,input[type=checkbox]):focus-visible){background:var(--keyboard-focus-surface)}
.soft-card :is(.card-open,.tool):focus-visible{outline:none;color:var(--ink);text-decoration:none;background:transparent!important}
.card-glyph{color:var(--card-accent);display:grid;place-items:center;flex:none;pointer-events:none}
.card-glyph svg{display:block;width:100%;height:100%}
@media(hover:hover){.soft-card:hover{background:var(--card-hover);border-color:color-mix(in srgb,var(--card-accent) 35%,var(--card-edge))}.soft-card:hover .card-arrow{color:var(--card-accent);transform:translate(2px,-2px)}}
@media(prefers-reduced-motion:no-preference){.soft-card{transition:background-color 180ms ease,border-color 180ms ease}.card-arrow{transition:transform 180ms cubic-bezier(.22,.75,.25,1),color 180ms ease}}
@media(forced-colors:active){.soft-card:has(:is(.card-open,.tool,input[type=checkbox]):focus-visible){background:Highlight;forced-color-adjust:none;color:HighlightText}.soft-card :is(.card-open,.tool):focus-visible,.soft-card :is(.card-open,.tool):focus-visible *{color:HighlightText!important}}
@media(prefers-reduced-motion:reduce){.soft-card:hover .card-arrow{transform:none}}
`;
