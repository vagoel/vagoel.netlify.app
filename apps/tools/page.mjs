import {PRIVATE_CSS,PRIVATE_THEME_BUTTON,PRIVATE_THEME_JS} from '../../packages/ui/private-shell.mjs';
import {CARD_CSS} from '../../packages/ui/private-cards.mjs';
const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function renderPage(tools,owner,workspace=owner){
 const artwork={
  'dubai-research':['teal','<path d="M5 43h54M11 43V33h9v10M24 43V27h6V17h5V8h3v9h3v10h5v16M51 43V35h6v8"/><path d="M7 24l10-6 7 3M49 16l6-5 5 4" opacity=".45"/>'],
  'adrec-research':['amber','<path d="M5 43h54M10 43V18h11v25M25 43V11h13v32M42 43V23h12v20M14 23h3m-3 6h3m-3 6h3m15-18h3m-3 6h3m-3 6h3m-3 6h3m17-7h4m-4 6h4"/><path d="M7 49c9-3 19-3 28 0s17 3 24 0" opacity=".5"/>'],
  'my-notes':['lilac','<rect x="13" y="7" width="38" height="48" rx="8"/><path d="M22 21h20M22 29h20M22 37h13"/>'],
  'career-desk':['blue','<rect x="8" y="18" width="48" height="36" rx="7"/><path d="M22 18V11h20v7M8 34h48M28 31h8v7h-8z"/>'],
  'tech-stack-builder':['blue','<path d="m32 7 25 13-25 13L7 20 32 7ZM7 30l25 13 25-13M7 40l25 13 25-13"/>']
 };
 const glyph=tool=>{const [tone,paths]=artwork[tool.id]??['teal','<rect x="12" y="12" width="40" height="40" rx="10"/><path d="M32 22v20M22 32h20"/>'];return {tone,svg:`<span class="card-glyph"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg></span>`}};
 const content=`<ul class="tool-list">${tools.map(tool=>{const {tone,svg}=glyph(tool);return `<li data-tool class="soft-card" data-tone="${tone}" data-visibility="${esc(tool.visibility)}" data-search="${esc([tool.name,tool.description,tool.category,tool.keywords].join(' '))}"><a class="tool" href="${esc(tool.href)}">${svg}<span class="tool-copy"><strong>${esc(tool.name)}</strong><small>${esc(tool.description)}</small><span class="tool-meta"><span class="category-label">${esc(tool.category)}</span>${workspace?`<span class="visibility">${tool.visibility==='private'?'<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="3.5" y="7" width="9" height="7" rx="2"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg> Private':'Public'}</span>`:''}</span></span><span class="card-arrow" aria-hidden="true">↗</span></a></li>`}).join('')}</ul>`;
 const count=tools.length;
 return `<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${workspace?'<meta name="robots" content="noindex,nofollow">':''}<title>Tools · Varun Goel</title><link rel="stylesheet" href="/tools/app.css"><script defer src="/tools/app.js"></script></head>
<body><a class="skip" href="#tools">Skip to tools</a>
<header class="header"><a class="home" href="/">← Portfolio</a><div class="header-right">${owner?'<a class="quiet" href="/analytics">Analytics</a>':workspace?'':'<a class="quiet" href="/tools/sign-in">Owner sign-in</a>'}${PRIVATE_THEME_BUTTON}</div></header>
<main id="tools"><p class="eyebrow">${workspace?'Your workspace':'Varun Goel'}</p><h1>Tools</h1><p class="muted intro-copy">${workspace?'Search your public and private tools in one place.':'Explore the public tools built for this site.'}</p>
<div class="catalog-controls"><label class="sr-only" for="tool-search">Search tools</label><div class="search-field"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input id="tool-search" type="search" placeholder="Search tools, keywords or categories" autocomplete="off"><button type="button" id="clear-search" aria-label="Clear search" disabled>×</button><kbd aria-hidden="true">⌘ K</kbd></div>${workspace?'<div class="filter" role="group" aria-label="Tool visibility"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="public" aria-pressed="false">Public</button><button type="button" data-filter="private" aria-pressed="false">Private</button></div>':''}</div>
<p id="tool-count" class="muted" role="status" aria-live="polite">${count} ${count===1?'tool':'tools'}</p><div id="catalog">${content}</div>
<p id="empty" class="empty"${count?' hidden':''}>${count?'No matching tools.':workspace?'No tools available.':'No public tools published yet.'}</p>
</main></body></html>`;
}

export const CSS = String.raw`${PRIVATE_CSS}${CARD_CSS}
[hidden]{display:none!important}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.eyebrow{font-size:12px;color:var(--secondary);font-weight:600;margin-bottom:6px}.intro-copy{margin-top:8px}.catalog-controls{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-top:clamp(24px,4vw,40px)}.search-field{display:flex;flex:1 1 290px;min-width:0;align-items:center;gap:8px;background:var(--surface);border-radius:var(--radius);padding:6px 10px;color:var(--secondary);min-height:48px}.search-field:focus-within{background:var(--hover)}.search-field:has(input:focus-visible){background:var(--keyboard-focus-surface)}.search-field input:focus-visible{background:transparent;outline:none}.search-field svg{flex:none}.search-field input{background:transparent;border:0;color:var(--ink);font:inherit;min-width:0;flex:1;outline:none;padding:8px 0}.search-field input::-webkit-search-cancel-button{display:none}.search-field input::placeholder{color:var(--secondary)}.search-field button{font-size:22px;line-height:1;min-height:36px;width:36px;flex:none;padding:0}.search-field button:disabled{visibility:hidden}.search-field kbd{font:inherit;font-size:12px;white-space:nowrap}.filter{display:flex;gap:2px;padding:3px;background:var(--surface);border-radius:var(--radius)}.filter button{min-height:38px;padding:7px 12px;font-weight:600}.filter button[aria-pressed=true]{background:var(--base)}#tool-count{margin-top:10px;min-height:24px}.tool-list{list-style:none;margin:24px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--card-gap)}.tool{display:grid;grid-template-columns:68px minmax(0,1fr) 24px;align-items:start;gap:clamp(12px,2vw,24px);padding:26px;min-height:172px;height:100%;border-radius:var(--card-radius);text-decoration:none}.tool:hover,.tool:active{text-decoration:none}.tool .card-glyph{width:60px;height:60px;align-self:center}.tool-copy{min-width:0}.tool strong{display:block;font-size:clamp(18px,2vw,23px);font-weight:650;letter-spacing:-.025em;line-height:1.3}.tool small{display:block;color:var(--secondary);font-size:14px;line-height:1.5;margin-top:8px;overflow-wrap:anywhere}.tool-meta{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:18px;font-size:12px;color:var(--secondary)}.visibility{display:inline-flex;gap:4px;align-items:center}.category-label{font-size:12px}.card-arrow{color:var(--secondary);font-size:22px;line-height:1;justify-self:end}@media(max-width:760px){.tool-list{grid-template-columns:minmax(0,1fr)}.tool{padding:20px;min-height:144px;grid-template-columns:52px minmax(0,1fr) 20px}.tool .card-glyph{width:46px;height:46px}}.header-right .quiet{display:inline-flex;align-items:center;min-height:var(--control);padding:8px 10px}.header-right a:hover{background:var(--hover);border-radius:var(--radius);text-decoration:none}.empty{max-width:850px;color:var(--secondary);padding:20px 0}@media(prefers-reduced-motion:no-preference){.tool,button{transition:background-color 120ms ease}}@media(max-width:480px){.search-field{flex-basis:100%}.search-field kbd{display:none}.tool-meta{gap:7px}}@media(max-width:360px){.header{gap:4px}.header-right{gap:2px}.header-right .quiet{padding-inline:6px}.tool{padding-inline:8px}}
`;
export const JS=PRIVATE_THEME_JS+String.raw`
const search=document.getElementById('tool-search'),clear=document.getElementById('clear-search'),count=document.getElementById('tool-count'),empty=document.getElementById('empty'),initialEmpty=empty.textContent;
const controls=[...document.querySelectorAll('[data-filter]')],entries=[...document.querySelectorAll('[data-tool]')],groups=[...document.querySelectorAll('[data-tool-group]')];
let filter='all';
const normalize=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const matches=(query,text)=>query.split(' ').every(term=>text.includes(term));
function render(){
 const query=normalize(search.value);
 let n=0;
 for(const entry of entries){
  const allowed=filter==='all'||entry.dataset.visibility===filter;
  const match=allowed&&(!query||matches(query,normalize(entry.dataset.search)));
  entry.hidden=!match;if(match)n++;
 }
 for(const group of groups)group.hidden=![...group.querySelectorAll('[data-tool]')].some(entry=>!entry.hidden);
 clear.disabled=!search.value;count.textContent=n+' '+(n===1?'tool':'tools');
 empty.hidden=n>0;empty.textContent=query||filter!=='all'?'No matching tools.':initialEmpty;
}
search.addEventListener('input',render);
clear.addEventListener('click',()=>{search.value='';render();search.focus()});
for(const button of controls)button.addEventListener('click',()=>{filter=button.dataset.filter;for(const control of controls)control.setAttribute('aria-pressed',String(control===button));render()});
document.addEventListener('keydown',event=>{
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();search.focus()}
 if(event.key==='Escape'&&document.activeElement===search){search.value='';render()}
});
render();
`;
