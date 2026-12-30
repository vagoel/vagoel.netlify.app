import Fuse from 'fuse.js';
let items=[],index;
const options={keys:[{name:'title',weight:.3},{name:'author',weight:.22},{name:'summary',weight:.18},{name:'tags',weight:.13},{name:'content',weight:.11},{name:'links.label',weight:.03},{name:'links.url',weight:.03}],includeScore:true,ignoreLocation:true,threshold:.35,minMatchCharLength:2};
self.onmessage=({data})=>{
 if(data.type==='set'){items=data.items;index=new Fuse(items,options);return}
 const query=data.query.trim().toLowerCase(),found=new Map((index?.search(query)??[]).map(x=>[x.item.id,x.score]));
 // Guarantee exact substrings, short queries and transposed title/author matches.
 for(const record of items){
  const text=[record.title,record.author,record.summary,record.content,...record.tags,...record.links.flatMap(l=>[l.label,l.url])].join('\n').toLowerCase();
  if(text.includes(query))found.set(record.id,Math.min(found.get(record.id)??1,.03));
  if(query.length>=4&&!/\s/.test(query))for(const word of (record.title+' '+record.author).toLowerCase().matchAll(/[\p{L}\p{N}]+/gu)){
   const w=word[0];if(w.length!==query.length)continue;let i=0;while(w[i]===query[i]&&i<w.length)i++;if(i<w.length-1&&w[i]===query[i+1]&&w[i+1]===query[i]&&w.slice(i+2)===query.slice(i+2))found.set(record.id,Math.min(found.get(record.id)??1,.10));
  }
 }
 self.postMessage({seq:data.seq,ids:[...found].sort((a,b)=>a[1]-b[1]).map(x=>x[0])});
};
