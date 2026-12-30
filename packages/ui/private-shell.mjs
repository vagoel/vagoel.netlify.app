import {ICON_THEME_CSS, ICON_THEME_JS} from './private-motion.mjs';
// Shared private-workspace palette, typography, spacing and controls. Public 3D portfolio keeps its own visual identity.
export const PRIVATE_CSS = String.raw`
:root{color-scheme:light;--base:#f8f8f6;--ink:#222725;--secondary:#656d67;--line:#e0e3df;--surface:#eeefeb;--hover:#e7eae5;--focus:#456a58;--green:#527b67;--blue:#8a9fb2;--warn:#94712f;--bad:#9c4b47;--radius:10px;--control:40px;--gap:14px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
:root[data-theme=dark]{color-scheme:dark;--base:#131722;--ink:#e1e5ed;--secondary:#a5afbf;--line:#303746;--surface:#242a37;--hover:#2d3647;--focus:#a1b9ff;--green:#88ac99;--blue:#90ace4;--warn:#dbc28a;--bad:#e2a29b}
*{box-sizing:border-box}body{margin:0;background:var(--base);color:var(--ink);font-size:14px;line-height:1.5}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}button{font:inherit;color:inherit;min-height:var(--control);background:transparent;border:0;border-radius:var(--radius);cursor:pointer;padding:8px 12px}button:hover:not(:disabled){background:var(--hover)}button:disabled{opacity:.5;cursor:wait}button:active:not(:disabled){background:var(--surface)}.skip{position:absolute;top:0;left:0;transform:translateY(-110%);padding:12px;background:var(--base);z-index:5}.skip:focus{transform:none}.header{display:flex;justify-content:space-between;align-items:center;gap:12px;max-width:1280px;margin:auto;padding:18px clamp(16px,4vw,48px)}.home{font-weight:600}.header-right{display:flex;align-items:center;gap:10px}.private,.muted{color:var(--secondary);font-size:13px}.private{white-space:nowrap}.quiet{font-weight:600;white-space:nowrap}main{max-width:1280px;margin:auto;padding:clamp(18px,4vw,50px) clamp(16px,4vw,48px) 40px}.intro{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:var(--gap)}h1,h2,p{margin:0}h1{letter-spacing:-.045em;line-height:1.15;font-size:clamp(28px,4vw,44px);font-weight:680}h2{font-size:17px;font-weight:650;letter-spacing:-.025em}


/* Native single-selects keep keyboard/native option semantics while sharing
   a consistent, theme-aware chevron. Reserve 12px + 16px + 8px label gap. */
:root{--select-chevron:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23656d67' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")}
:root[data-theme=dark]{--select-chevron:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a5afbf' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")}
select:not([multiple]):is(:not([size]),[size="1"]){appearance:none;background-color:var(--surface);background-image:var(--select-chevron);background-repeat:no-repeat;background-position:right 12px center;background-size:16px 16px;padding-inline-end:36px;cursor:pointer}
select:not([multiple]):is(:not([size]),[size="1"]):dir(rtl){background-position:left 12px center}
select:not([multiple]):is(:not([size]),[size="1"]):hover:not(:disabled){background-color:var(--hover)}
select:not([multiple]):is(:not([size]),[size="1"]):focus-visible{background-color:var(--keyboard-focus-surface)}
select:not([multiple]):is(:not([size]),[size="1"]):disabled{cursor:default}
/* Single focus treatment: color/surface, never a second ring or changed box geometry. */
:root{--keyboard-focus-surface:#cdddc4;--keyboard-focus-check:brightness(.72)}
:root[data-theme=dark]{--keyboard-focus-surface:#3d5177;--keyboard-focus-check:brightness(1.4)}
:where(button,a,input,textarea,select,summary,[tabindex]):focus-visible{outline:none}
button:focus-visible:not(:is(.card-open,.primary,.new-item)),summary:focus-visible{background:var(--keyboard-focus-surface)!important;color:var(--ink)}
a:focus-visible{text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:2px;color:var(--focus)}
button:is(.primary,.new-item):focus-visible{filter:brightness(.78)}
:where(input:not([type=checkbox]):not([type=radio]),textarea,select):focus-visible{background-color:var(--keyboard-focus-surface)}
label:has(> :is(input[type=checkbox],input[type=radio]):focus-visible){background:var(--keyboard-focus-surface);border-radius:var(--radius)}
:is(input[type=checkbox],input[type=radio]):focus-visible{accent-color:var(--focus);filter:var(--keyboard-focus-check)}

@media(forced-colors:active){
 select:not([multiple]):is(:not([size]),[size="1"]){appearance:auto;background-image:none;padding-inline-end:12px;forced-color-adjust:auto}
 :where(button,a,input,textarea,select,summary,[tabindex]):focus-visible,button:focus-visible:not(:is(.card-open,.primary,.new-item)),summary:focus-visible{forced-color-adjust:none;background:Highlight!important;color:HighlightText!important;outline:none!important}
}
.private-lock{color:var(--secondary);display:grid;place-items:center;min-width:24px;height:32px;flex:none}.private-lock svg{width:19px;height:19px;display:block}
`+ICON_THEME_CSS;
// A single control and runtime for every private portfolio tool.
const themeButton=(id,extra='')=>'<button type="button" id="'+id+'"'+extra+' data-theme-toggle aria-label="Switch to dark mode" title="Switch to dark mode"></button>';
export const PRIVATE_THEME_BUTTON=themeButton('theme');
export const PRIVATE_MOBILE_THEME_BUTTON=themeButton('detail-theme',' class="mobile-theme"');
export const PRIVATE_THEME_JS=ICON_THEME_JS;
export const PRIVATE_LOCK_ICON='<span class="private-lock" role="img" aria-label="Private workspace" title="Private workspace"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg></span>';
