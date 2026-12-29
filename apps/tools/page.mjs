import {PRIVATE_CSS,THEME_JS} from '../../packages/ui/private-shell.mjs';
const esc=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function renderPage(tools,owner){
 const groups=new Map();
 for(const tool of tools){
  if(!groups.has(tool.category))groups.set(tool.category,[]);
  groups.get(tool.category).push(tool);
 }
 const content=[...groups].map(([category,entries],i)=>`<section class="tool-group" aria-labelledby="group-${i}" data-tool-group><h2 id="group-${i}">${esc(category)}</h2><ul class="tool-list">${entries.map(tool=>`<li data-tool data-visibility="${esc(tool.visibility)}" data-search="${esc([tool.name,tool.description,tool.category,tool.keywords].join(' '))}"><a class="tool" href="${esc(tool.href)}"><span class="tool-copy"><strong>${esc(tool.name)}</strong><small>${esc(tool.description)}</small></span><span class="tool-meta">${owner?`<span class="visibility">${tool.visibility==='private'?'Private':'Public'}</span>`:''}<span class="arrow" aria-hidden="true">↗</span></span></a></li>`).join('')}</ul></section>`).join('');
 const count=tools.length;
 return `<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${owner?'<meta name="robots" content="noindex,nofollow">':''}<title>Tools · Varun Goel</title><link rel="stylesheet" href="/tools/app.css"><script defer src="/tools/app.js"></script></head>
<body><a class="skip" href="#tools">Skip to tools</a>
<header class="header"><a class="home" href="/">← Portfolio</a><div class="header-right">${owner?'<a class="quiet" href="/analytics">Analytics</a>':'<a class="quiet" href="/tools/sign-in">Owner sign-in</a>'}<button type="button" id="theme" class="quiet" aria-label="Switch theme">Dark</button></div></header>
<main id="tools"><p class="eyebrow">${owner?'Your workspace':'Varun Goel'}</p><h1>Tools</h1><p class="muted intro-copy">${owner?'Search your public and private tools in one place.':'Explore the public tools built for this site.'}</p>
<div class="catalog-controls"><label class="sr-only" for="tool-search">Search tools</label><div class="search-field"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input id="tool-search" type="search" placeholder="Search tools, keywords or categories" autocomplete="off"><button type="button" id="clear-search" aria-label="Clear search" disabled>×</button><kbd aria-hidden="true">⌘ K</kbd></div>${owner?'<div class="filter" role="group" aria-label="Tool visibility"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="public" aria-pressed="false">Public</button><button type="button" data-filter="private" aria-pressed="false">Private</button></div>':''}</div>
<p id="tool-count" class="muted" role="status" aria-live="polite">${count} ${count===1?'tool':'tools'}</p><div id="catalog">${content}</div>
<p id="empty" class="empty"${count?' hidden':''}>${count?'No matching tools.':owner?'No tools available.':'No public tools published yet.'}</p>
</main></body></html>`;
}

export const CSS = String.raw`${PRIVATE_CSS}
[hidden]{display:none!important}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.eyebrow{font-size:12px;color:var(--secondary);font-weight:600;margin-bottom:6px}.intro-copy{margin-top:8px}.catalog-controls{display:flex;align-items:center;flex-wrap:wrap;gap:12px;max-width:850px;margin-top:clamp(24px,4vw,40px)}.search-field{display:flex;flex:1 1 290px;min-width:0;align-items:center;gap:8px;background:var(--surface);border-radius:var(--radius);padding:6px 10px;color:var(--secondary);min-height:48px}.search-field:focus-within{background:var(--hover)}.search-field:has(input:focus-visible){outline:2px solid var(--focus);outline-offset:2px}.search-field svg{flex:none}.search-field input{background:transparent;border:0;color:var(--ink);font:inherit;min-width:0;flex:1;outline:none;padding:8px 0}.search-field input::-webkit-search-cancel-button{display:none}.search-field input::placeholder{color:var(--secondary)}.search-field button{font-size:22px;line-height:1;min-height:36px;width:36px;flex:none;padding:0}.search-field button:disabled{visibility:hidden}.search-field kbd{font:inherit;font-size:12px;white-space:nowrap}.filter{display:flex;gap:2px;padding:3px;background:var(--surface);border-radius:var(--radius)}.filter button{min-height:38px;padding:7px 12px;font-weight:600}.filter button[aria-pressed=true]{background:var(--base)}#tool-count{margin-top:10px;min-height:24px}.tool-group{margin-top:clamp(22px,3vw,38px);max-width:850px}.tool-group h2{margin-bottom:14px}.tool-list{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}.tool-list li{border-bottom:1px solid var(--line)}.tool{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:22px 12px;border-radius:var(--radius);min-height:76px;text-decoration:none}.tool:hover,.tool:active{background:var(--hover);text-decoration:none}.tool-copy{min-width:0}.tool strong{display:block;font-size:16px;font-weight:650;letter-spacing:-.02em}.tool small{display:block;color:var(--secondary);font-size:13px;margin-top:4px;overflow-wrap:anywhere}.tool-meta{display:flex;gap:12px;align-items:center;flex:none}.visibility{font-size:12px;color:var(--secondary)}.arrow{color:var(--secondary);font-size:20px;flex:none}.tool:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}.header-right .quiet{display:inline-flex;align-items:center;min-height:var(--control);padding:8px 10px}.header-right a:hover{background:var(--hover);border-radius:var(--radius);text-decoration:none}.empty{max-width:850px;color:var(--secondary);padding:20px 0}@media(prefers-reduced-motion:no-preference){.tool,button{transition:background-color 120ms ease}}@media(max-width:480px){.search-field{flex-basis:100%}.search-field kbd{display:none}.tool-meta{gap:7px}}@media(max-width:360px){.header{gap:4px}.header-right{gap:2px}.header-right .quiet{padding-inline:6px}.tool{padding-inline:8px}}
`;
export const JS=THEME_JS+String.raw`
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
