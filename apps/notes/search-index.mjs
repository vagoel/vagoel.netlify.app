import Fuse from 'fuse.js';
const OPTIONS={keys:[{name:'title',weight:0.42},{name:'tags',weight:0.24},{name:'description',weight:0.17},{name:'content',weight:0.11},{name:'links.label',weight:0.04},{name:'links.url',weight:0.02}],includeMatches:true,includeScore:true,ignoreLocation:true,threshold:0.32,minMatchCharLength:2,shouldSort:true};
export class SearchIndex {
 constructor(){this.ids=new Set();this.fuse=new Fuse([],OPTIONS)}
 upsert(notes){for(const note of notes){if(this.ids.has(note.id))this.fuse.remove(n=>n.id===note.id);this.ids.add(note.id);this.fuse.add(note)}}
 search(query){return this.fuse.search(query).map(result=>({id:result.item.id,score:result.score,matches:result.matches?.map(m=>({key:m.key,indices:m.indices}))}))}
}
