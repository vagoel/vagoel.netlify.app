import Fuse from 'fuse.js';
const OPTIONS={keys:[{name:'title',weight:.5},{name:'tags',weight:.15},{name:'description',weight:.18},{name:'content',weight:.13},{name:'links.url',weight:.04}],includeMatches:true,includeScore:true,ignoreLocation:true,threshold:.32,minMatchCharLength:2};
// Adjacent transposition is a common typo (Recat -> React), but Bitap scores
// it as two edits. Treat a single adjacent swap in a title word as one typo,
// rather than globally increasing the fuzzy threshold and allowing noisy hits.
function swapped(a,b){if(a.length!==b.length||a.length<4||a===b)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;return i<a.length-1&&a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)}
export class StackSearchIndex {
 constructor(items=[]){this.set(items)}
 set(items){this.items=items;this.index=new Fuse(items,OPTIONS)}
 search(raw){
  const query=raw.trim().toLowerCase(),results=this.index.search(raw).map(r=>({id:r.item.id,score:r.score,matches:r.matches?.map(m=>({key:m.key,indices:m.indices}))}));
  const found=new Map(results.map(r=>[r.id,r]));
  for(const item of this.items){
   const text=item.title.toLowerCase();let index=text.indexOf(query),end=index+query.length-1,score=index===0?0:.05;
   if(index<0&&!/\s/.test(query)){for(const word of text.matchAll(/[\p{L}\p{N}]+/gu)){if(swapped(word[0],query)){index=word.index;end=index+word[0].length-1;score=.12;break}}}
   if(index>=0){const hit={id:item.id,score,matches:[{key:'title',indices:[[index,end]]}]};found.set(item.id,hit)}
  }
  return [...found.values()].sort((a,b)=>a.score-b.score);
 }
}
