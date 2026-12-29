import {PRIVATE_CSS,THEME_JS} from '../../packages/ui/private-shell.mjs';

export const HTML = `<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Tools · Varun Goel</title><link rel="stylesheet" href="/tools/app.css"><script defer src="/tools/app.js"></script></head>
<body><a class="skip" href="#tools">Skip to tools</a>
<header class="header"><a class="home" href="/">← Portfolio</a><div class="header-right"><a class="quiet" href="/analytics">Analytics</a><button type="button" id="theme" class="quiet" aria-label="Switch theme">Dark</button></div></header>
<main id="tools"><p class="eyebrow">Private workspace</p><h1>Tools</h1><p class="muted intro-copy">Your research and personal applications, in one place.</p>
<section class="tool-group" aria-labelledby="research"><h2 id="research">Real estate</h2>
<ul class="tool-list">
<li><a class="tool" href="/dubai/realEstate/txns"><span><strong>Dubai Research Desk</strong><small>Registered property sales, rentals and investment analysis.</small></span><span class="arrow" aria-hidden="true">↗</span></a></li>
<li><a class="tool" href="/abudhabi/realEstate/txns"><span><strong>Abu Dhabi Research Desk</strong><small>Registered sales, price trends and deal evaluation.</small></span><span class="arrow" aria-hidden="true">↗</span></a></li>
</ul></section>
</main></body></html>`;

export const CSS = String.raw`${PRIVATE_CSS}
.eyebrow{font-size:12px;color:var(--secondary);font-weight:600;margin-bottom:6px}.intro-copy{margin-top:8px}.tool-group{margin-top:clamp(28px,5vw,56px);max-width:850px}.tool-group h2{margin-bottom:14px}.tool-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}.tool-list li{border-bottom:1px solid var(--line)}.tool{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:22px 12px;border-radius:var(--radius);min-height:76px;text-decoration:none}.tool:hover,.tool:active{background:var(--hover);text-decoration:none}.tool strong{display:block;font-size:16px;font-weight:650;letter-spacing:-.02em}.tool small{display:block;color:var(--secondary);font-size:13px;margin-top:4px;overflow-wrap:anywhere}.arrow{color:var(--secondary);font-size:20px;flex:none}.tool:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}.header-right .quiet{display:inline-flex;align-items:center;min-height:var(--control);padding:8px 10px}.header-right a:hover{background:var(--hover);border-radius:var(--radius);text-decoration:none}@media(prefers-reduced-motion:no-preference){.tool,button{transition:background-color 120ms ease}}@media(max-width:360px){.header{gap:4px}.header-right{gap:2px}.header-right .quiet{padding-inline:6px}.tool{padding-inline:8px}}
`;
export const JS=THEME_JS;
