import {StackSearchIndex} from './search-index.mjs';
const index=new StackSearchIndex();
self.onmessage=event=>{const d=event.data;try{if(d.type==='set')index.set(d.items);else if(d.type==='search')self.postMessage({id:d.id,results:index.search(d.query)})}catch{self.postMessage({id:d.id,error:true})}};
