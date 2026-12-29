// All potentially expensive fuzzy indexing/scoring stays off the UI thread.
// Worker runs locally in the browser; never makes network requests.
import {SearchIndex} from './search-index.mjs';
const index=new SearchIndex();
self.addEventListener('message',event=>{
 const data=event.data;
 try{if(data.type==='upsert')index.upsert(data.notes);else if(data.type==='search')self.postMessage({id:data.id,results:index.search(data.query)})}
 catch{self.postMessage({id:data.id,error:true})}
});
