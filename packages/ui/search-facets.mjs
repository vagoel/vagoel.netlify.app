import Fuse from 'fuse.js';
export const tagKey=value=>value.toLowerCase();
export function parseSearch(value){
 const raw=value.trimStart(),match=raw.match(/(?:^|\s)#([^#]*)$/);
 return match?{text:raw.slice(0,match.index).trim(),tagMode:true,tagQuery:match[1].trim()}:{text:raw.trim(),tagMode:false,tagQuery:''};
}
export class TagSearchIndex {
 constructor(entries){this.entries=entries;this.index=new Fuse(entries,{keys:['label'],includeScore:true,includeMatches:true,ignoreLocation:true,threshold:.34,minMatchCharLength:1})}
 search(query){
  const q=tagKey(query.trim());if(!q)return this.entries.map(item=>({item,ranges:[]}));
  const rank=item=>item.key===q?0:item.key.startsWith(q)?1:item.key.includes(q)?2:3;
  const fuzzy=new Map(this.index.search(q).map(r=>[r.item.key,r]));
  // Literal matches are guaranteed before fuzzy matches, including a one-character query.
  return this.entries.filter(item=>item.key.includes(q)||fuzzy.has(item.key)).sort((a,b)=>rank(a)-rank(b)||(fuzzy.get(a.key)?.score??1)-(fuzzy.get(b.key)?.score??1)||b.count-a.count||a.label.localeCompare(b.label)).map(item=>{
   const offset=item.key.indexOf(q);return {item,ranges:offset>=0?[[offset,offset+q.length-1]]:fuzzy.get(item.key)?.matches?.[0]?.indices??[]};
  });
 }
}
