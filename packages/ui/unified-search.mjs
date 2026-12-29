// Reusable single-input combobox: bounded suggestions, removable facets, keyboard navigation.
// Presentation receives data from the owning app; it makes no network calls.
export const UNIFIED_SEARCH_CSS=String.raw`
.unified-search{position:relative;flex:1 1 380px;min-width:0;isolation:isolate;z-index:5}
.unified-search .search{min-height:52px;padding:4px 12px;max-width:100%;gap:7px}
.unified-search .search input{flex:1 1 80px;min-width:48px;padding:7px 0;font-size:15px}
.unified-search .search:focus-within{background:var(--hover)}
.unified-search .search input:focus-visible{outline:none;background:transparent!important}
.unified-search .search:has(input:focus-visible){outline:none}.unified-search[data-keyboard=true] .search:focus-within{background:var(--keyboard-focus-surface)}
.search-chips{display:flex;gap:4px;align-items:center;min-width:0;flex:0 1 auto;max-width:45%}
.search-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 7px;min-height:36px;min-width:0;white-space:nowrap;background:color-mix(in srgb,var(--focus) 12%,var(--surface));color:var(--ink);font-size:12px;font-weight:600;border-radius:8px}
.search-chip:focus-visible{background:var(--keyboard-focus-surface)}
.search-chip:hover:not(:disabled){background:color-mix(in srgb,var(--focus) 20%,var(--surface))}
.search-chip-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;max-width:100px}
.search-chip-x{flex:none;font-size:15px;line-height:1;color:var(--secondary)}
.search-chip-count{flex:none;font-size:12px;padding:4px 6px;min-height:36px;color:var(--secondary)}
.unified-search .search #clear{flex:0 0 36px;width:36px;height:36px;min-height:36px;line-height:1;display:grid;place-items:center}
.unified-search .search #clear svg{width:17px;height:17px}
.unified-search .search kbd{flex:none;white-space:nowrap}
.search-popover{position:absolute;inset-inline:0;top:calc(100% + 6px);z-index:8;background:var(--base);border:1px solid var(--line);border-radius:14px;padding:8px;box-shadow:0 8px 22px color-mix(in srgb,#000 9%,transparent)}
.search-popover[data-placement=above]{top:auto;bottom:calc(100% + 6px)}
.search-group-heading{font-size:11px;letter-spacing:.05em;text-transform:uppercase;color:var(--secondary);font-weight:650;padding:5px 10px}
.search-group+.search-group{margin-top:8px;padding-top:6px;border-top:1px solid var(--line)}
.search-option{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:7px 10px;border-radius:8px;cursor:pointer;margin:2px 0;background:transparent;color:var(--ink);font-size:14px}
.search-option:hover,.search-option[data-active=true]{background:var(--hover)}
.search-option-title{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.search-option-meta{flex:none;font-size:12px;color:var(--secondary);white-space:nowrap}
.search-option mark{background:color-mix(in srgb,var(--focus) 15%,var(--surface));color:var(--ink);border-radius:3px}
.search-option[data-chosen=true] .search-option-meta{color:var(--focus)}
.search-empty,.search-popover-hint{font-size:12px;color:var(--secondary);padding:7px 10px}
.search-popover-hint{margin-top:3px;border-top:1px solid var(--line)}
.search-page-controls{display:flex;align-items:center;justify-content:space-between;gap:5px;color:var(--secondary);font-size:12px}
.search-page-controls button{min-height:36px;padding:4px 10px}
@media(prefers-reduced-motion:no-preference){.search-option,.search-chip{transition:background-color 120ms ease}.search-popover:not([hidden]){animation:search-appear 140ms ease-out}@keyframes search-appear{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:translateY(0)}}}
@media(max-width:640px){.unified-search{flex-basis:100%}.unified-search .search{min-height:56px;padding-inline:7px;gap:4px}.unified-search .search input{font-size:16px;min-width:46px}.search-chip{min-height:44px;padding-inline:5px}.search-chip-label{max-width:65px}.search-chip-count{min-height:44px;padding-inline:5px}.unified-search .search #clear{flex-basis:44px;width:44px;height:44px;min-height:44px}.unified-search .search kbd{display:none}.search-option{min-height:44px}.search-chips{max-width:48%}}
`;
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function addHighlighted(root,label,ranges=[]){
 const sorted=ranges.map(([a,b])=>[Math.max(0,a),Math.min(label.length-1,b)]).filter(([a,b])=>b>=a).sort((a,b)=>a[0]-b[0]);let pos=0;
 for(const [a,b] of sorted){if(b<pos)continue;const start=Math.max(a,pos);root.append(document.createTextNode(label.slice(pos,start)),make('mark','',label.slice(start,b+1)));pos=b+1}root.append(document.createTextNode(label.slice(pos)));
}
export class UnifiedSearch {
 constructor({root,input,chips,clear,popover,listbox,onInput,onTag,onRemove,onNote,onClear}){
  Object.assign(this,{root,input,chips,clear,popover,listbox,onInput,onTag,onRemove,onNote,onClear});
  this.state={selected:[],tags:[],notes:[],tagMode:false,pending:false};this.open=false;this.active=-1;this.selectedMode=false;this.page=0;this.options=[];this.chipKey='';
  input.addEventListener('focus',()=>this.show());input.addEventListener('click',()=>this.show());
  input.addEventListener('input',()=>{this.selectedMode=false;this.active=-1;this.show();this.onInput()});
  input.addEventListener('keydown',e=>this.keydown(e));
  clear.addEventListener('click',()=>{this.onClear();this.input.focus();this.close()});
  root.addEventListener('focusout',e=>{if(e.relatedTarget&&!root.contains(e.relatedTarget))this.close()});
  document.addEventListener('pointerdown',e=>{root.dataset.keyboard='false';if(!root.contains(e.target))this.close()});
  document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key==='ArrowDown'||e.key==='ArrowUp'||(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')root.dataset.keyboard='true'},true);
  const resize=()=>{this.renderChips();this.render()};window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
 }
 setState(state){this.state=state;this.clear.disabled=!this.input.value&&!state.selected.length;this.renderChips();this.render()}
 show(){if(!this.open){this.open=true;this.active=-1;this.render()}}
 close(){this.open=false;this.selectedMode=false;this.page=0;this.active=-1;this.render()}
 renderChips(){
  const selected=this.state.selected,visible=window.innerWidth<=640?1:2;
  const key=JSON.stringify([visible,selected]);if(key===this.chipKey)return;this.chipKey=key;
  const focused=document.activeElement?.dataset.removeTag;this.chips.replaceChildren();
  selected.slice(0,visible).forEach(({key,label})=>{const b=make('button','search-chip');b.type='button';b.dataset.removeTag=key;b.title='Remove #'+label;b.setAttribute('aria-label','Remove tag '+label);b.append(make('span','search-chip-label','#'+label),make('span','search-chip-x','×'));b.lastChild.setAttribute('aria-hidden','true');b.onclick=()=>{this.onRemove(key);this.input.focus()};this.chips.append(b)});
  if(selected.length>visible){const b=make('button','search-chip-count','+'+(selected.length-visible));b.type='button';b.setAttribute('aria-label','Show all '+selected.length+' selected tags');b.onclick=()=>{this.input.focus();this.selectedMode=true;this.page=0;this.open=true;this.active=-1;this.render()};this.chips.append(b)}
  this.chips.hidden=!selected.length;if(focused){const next=[...this.chips.children].find(el=>el.dataset.removeTag===focused);if(next)next.focus({preventScroll:true});else this.input.focus({preventScroll:true})}
 }
 bounds(){
  const r=this.root.getBoundingClientRect(),v=window.visualViewport,h=v?.height??window.innerHeight,top=v?.offsetTop??0,below=h+top-r.bottom,above=r.top-top;
  const place=below<320&&above>below?'above':'below';this.popover.dataset.placement=place;
  // Bounded option count, never a scrollable tag wall. Keep room for headings and hint.
  const space=place==='above'?above:below;this.compact=space<180;return Math.max(1,Math.min(window.innerWidth<=640?4:6,Math.floor((space-(this.compact?45:100))/48)));
 }
 render(){
  this.popover.hidden=!this.open;this.input.setAttribute('aria-expanded',String(this.open));this.input.removeAttribute('aria-activedescendant');this.listbox.replaceChildren();this.options=[];
  const hint=this.popover.querySelector('[data-search-hint]'),nav=this.popover.querySelector('[data-search-pages]');nav.hidden=true;hint.hidden=true;
  if(!this.open)return;
  const max=this.bounds(),state=this.state;
  let groups;
  if(this.selectedMode){
   const all=state.selected.map(s=>({type:'tag',key:s.key,label:s.label,selected:true,ranges:[],meta:'Remove'}));const size=Math.max(1,max);this.page=Math.max(0,Math.min(this.page,Math.ceil(all.length/size)-1));
   groups=[['Selected tags',all.slice(this.page*size,(this.page+1)*size)]];
   if(all.length>size){nav.hidden=false;const prev=nav.querySelector('[data-prev]'),next=nav.querySelector('[data-next]');prev.disabled=this.page===0;next.disabled=(this.page+1)*size>=all.length;nav.querySelector('span').textContent=(this.page+1)+' / '+Math.ceil(all.length/size);prev.onclick=()=>{this.page--;this.active=-1;this.render();this.input.focus()};next.onclick=()=>{this.page++;this.active=-1;this.render();this.input.focus()}}
  }else{
   const tags=state.tags,notes=state.notes,tagLimit=state.tagMode||!notes.length?max:Math.min(tags.length,Math.max(1,Math.floor(max/2))),shownTags=tags.slice(0,tagLimit),shownNotes=state.tagMode?[]:notes.slice(0,Math.min(3,max-shownTags.length));
   groups=[[state.facetHeading??'Tags',shownTags],[state.resultHeading??'Notes',shownNotes]];
  }
  for(const [label,items] of groups){if(!items.length)continue;const group=make('div','search-group');group.setAttribute('role','group');group.setAttribute('aria-label',label);const heading=make('div','search-group-heading',label);heading.setAttribute('aria-hidden','true');group.append(heading);
   for(const item of items){const index=this.options.length,option=make('div','search-option'),title=make('span','search-option-title');option.id=this.listbox.id+'-option-'+index;option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.dataset.chosen=String(!!item.selected);if(item.type==='tag'){title.append(document.createTextNode('#'));addHighlighted(title,item.label,item.ranges)}else addHighlighted(title,item.label,item.ranges);option.append(title,make('span','search-option-meta',item.selected?'✓ Selected':item.meta??''));option.setAttribute('aria-label',item.type==='tag'?(item.selected?'Remove tag ':'Filter by tag ')+item.label+(item.count!==undefined?', '+item.count+' '+(item.count===1?(state.singular??'note'):(state.plural??'notes')):''):'Open '+(state.singular??'note')+' '+item.label);option.addEventListener('pointerdown',e=>e.preventDefault());option.onclick=()=>this.choose(index);group.append(option);this.options.push({item,option})}this.listbox.append(group);
  }
  if(!this.options.length){const empty=make('div','search-empty',state.pending?'Searching…':state.tagMode?'No matching tags':'No suggestions');empty.setAttribute('role','status');this.listbox.append(empty)}
  hint.hidden=this.selectedMode||this.compact;hint.textContent=state.tagMode?(state.singular?'Select a filter':'Select a tag to filter notes'):'Type # to search '+(state.facetHint??'tags')+' only';
  this.active=Math.min(this.active,this.options.length-1);this.setActive(this.active);
 }
 setActive(index){this.active=index;this.options.forEach(({option},i)=>{option.dataset.active=String(i===index);option.setAttribute('aria-selected',String(i===index))});if(index>=0)this.input.setAttribute('aria-activedescendant',this.options[index].option.id);else this.input.removeAttribute('aria-activedescendant')}
 choose(index){const entry=this.options[index];if(!entry)return;const item=entry.item;if(item.type==='note'){this.close();this.onNote(item.key);return}this.onTag(item);this.selectedMode=false;this.active=-1;this.input.focus({preventScroll:true});this.close()}
 keydown(event){
  if(event.isComposing)return;
  if(event.key==='Escape'){if(this.open){event.preventDefault();event.stopPropagation();this.close()}return}
  if(event.key==='Tab'){this.close();return}
  if(event.key==='Backspace'&&!this.input.value&&this.state.selected.length){event.preventDefault();this.onRemove(this.state.selected.at(-1).key);return}
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();this.show();const count=this.options.length;if(count)this.setActive(event.key==='ArrowDown'?(this.active+1)%count:(this.active<=0?count-1:this.active-1));return}
  if(event.key==='Enter'&&this.open){event.preventDefault();const i=this.active>=0?this.active:this.state.tagMode?0:-1;if(i>=0)this.choose(i);else this.close()}
 }
}
