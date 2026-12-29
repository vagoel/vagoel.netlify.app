import {tagKey} from '../../packages/ui/search-facets.mjs';
export {tagKey,parseSearch,TagSearchIndex} from '../../packages/ui/search-facets.mjs';
export function statusMatches(note,status){return Boolean(note.deletedAt)===(status==='trash')&&(status!=='pinned'||note.pinned)}
export function selectedMatches(note,selected){const keys=new Set(note.tags.map(tagKey));return [...selected].every(key=>keys.has(key))}
export function buildTagCatalog(notes,status,selected){
 const all=new Map(),facets=new Map();
 for(const note of notes){
  if(!statusMatches(note,status))continue;
  const inScope=selectedMatches(note,selected);
  for(const label of note.tags){
   const key=tagKey(label);if(!all.has(key))all.set(key,label);
   if(inScope){const entry=facets.get(key);if(entry)entry.count++;else facets.set(key,{key,label,count:1})}
  }
 }
 // Retain the full label/selected state even when intersections have zero notes.
 for(const key of selected)if(!facets.has(key))facets.set(key,{key,label:all.get(key)??key,count:0});
 return {all,entries:[...facets.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label))};
}
