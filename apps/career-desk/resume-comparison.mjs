import {compareResumeText} from './resume-diff.mjs';
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const button=(label,fn,cls='')=>{const b=node('button',cls,label);b.type='button';b.onclick=fn;return b};
function cell(value,side,changed){
 if(!value){const empty=node('div','diff-cell diff-empty');empty.setAttribute('aria-hidden','true');return empty}
 const change=changed?(side==='before'?'removed':'added'):'unchanged';
 const cell=node('div','diff-cell diff-'+side+' diff-'+change);
 const label=side==='before'?'Original':'Tailored',sign=changed?(side==='before'?'−':'+'):'';
 const gutter=node('span','diff-gutter',String(value.line));gutter.setAttribute('aria-hidden','true');
 cell.setAttribute('role','group');cell.setAttribute('aria-label',label+' paragraph '+value.line+' '+change);
 const body=node('div','diff-cell-body'),meta=node('span','diff-cell-label',label+' · '+value.line+(sign?' · '+(side==='before'?'Removed':'Added'):''));
 const prefix=node('span','diff-sign',sign);prefix.setAttribute('aria-hidden','true');
 const content=node('span','diff-content');
 if(changed){for(const part of value.parts){const e=node(part.changed?'mark':'span','',part.text);content.append(e)}}else content.textContent=value.text;
 body.append(meta,content);cell.append(gutter,prefix,body);return cell;
}
export function buildComparison({original,tailored,baseName,sourceLabel,tailoredLabel,onClose}){
 const result=compareResumeText(original,tailored),panel=node('section','resume-comparison');
 const title=node('h3','diff-panel-title','Resume changes'),description=node('p','muted diff-source',sourceLabel);
 title.tabIndex=-1;const heading=node('div','diff-inline-heading');const close=button('×',onClose,'icon-action diff-inline-close');close.setAttribute('aria-label','Hide resume comparison');close.title='Hide comparison';heading.append(title,close);panel.append(heading,description);
 const bar=node('div','diff-toolbar'),stats=node('div','diff-stats');
 stats.append(node('span','diff-stat diff-added','+ '+result.added+' added'),node('span','diff-stat diff-removed','− '+result.removed+' removed'),node('span','diff-stat',result.changes+' '+(result.changes===1?'change':'changes')));
 const toggle=node('label','inline-check diff-toggle'),check=node('input');check.type='checkbox';check.checked=true;check.setAttribute('aria-label','Show changes only');toggle.append(check,'Show changes only');bar.append(stats,toggle);panel.append(bar);
 const headings=node('div','diff-headings'),left=node('div','diff-column'),right=node('div','diff-column');
 left.append(node('strong','','Original CV'),node('span','muted',baseName));right.append(node('strong','','Tailored resume'),node('span','muted',tailoredLabel));headings.append(left,right);panel.append(headings);
 const grid=node('div','diff-grid');panel.append(grid);
 const note=node('p','muted diff-note','Text comparison only. Use Preview to inspect the final page layout. Review changes before applying.');panel.append(note);
 function render(){
  grid.replaceChildren();let change=0;
  if(!result.changes){grid.append(node('p','diff-no-change','No text changes found.'));if(check.checked)return}
  for(const g of result.groups){
   const group=node('section','diff-group');
   if(g.kind==='equal'){
    const details=node('details','diff-unchanged');details.open=!check.checked;
    const summary=node('summary','',g.rows.length+' unchanged '+(g.rows.length===1?'paragraph':'paragraphs'));details.append(summary);
    for(const row of g.rows){const item=node('div','diff-row');item.append(cell(row.before,'before',false),cell(row.after,'after',false));details.append(item)}
    group.append(details);
   }else{
    change++;group.setAttribute('aria-label','Change '+change);
    const heading=node('h4','diff-hunk','Change '+change+' of '+result.changes);group.append(heading);
    for(const row of g.rows){const item=node('div','diff-row');item.append(cell(row.before,'before',true),cell(row.after,'after',true));group.append(item)}
   }
   grid.append(group);
  }
 }
 check.onchange=render;render();return {panel,title};
}
