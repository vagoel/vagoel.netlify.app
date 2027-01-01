// Conservative worker gate: protect complete quantified statements, not just
// number tokens. A changed claim must be explicitly reviewed by the candidate;
// the worker may not silently remove, reassign or create quantitative facts.
import {strFromU8,unzipSync} from 'fflate';
import {DeskError} from './model.mjs';
const metric=/\p{Nd}|\b(?:zero|hundred|thousand|million|billion|trillion|percent|percentage)\b|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:years?|months?|days?|hours?|minutes?|seconds?|clients?|teams?|users?|projects?|accounts?|applications?|systems?|units?|workloads?|times?|fold|percent)\b/iu;
export const factText=value=>String(value??'').normalize('NFKC').replace(/\u00ad/g,'').replace(/\s+/gu,' ').trim();
export const hasQuantitativeFact=value=>metric.test(factText(value));
const fail=()=>{throw new DeskError('Quantified CV facts changed or are missing. Preserve each original quantified statement and its context, then regenerate.')};
function xmlText(value){return value.replace(/&(?:#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,entity=>{const t=entity.slice(1,-1);if(t[0]==='#'){const cp=t[1]==='x'?parseInt(t.slice(2),16):Number(t.slice(1));return cp<=0x10ffff?String.fromCodePoint(cp):''}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[t]})}
// Standard WordprocessingML (w namespace); keep the paragraph order, including
// nested text-box paragraphs, without counting numbering or XML properties.
export function sourceParagraphs(bytes){
 const xml=unzipSync(bytes,{filter:f=>f.name==='word/document.xml'})['word/document.xml'];
 if(!xml)throw new DeskError('Original Word text could not be inspected');
 const input=strFromU8(xml),rows=[],stack=[];
 if(!/xmlns:w=["']http:\/\/schemas\.openxmlformats\.org\/wordprocessingml\/2006\/main["']/.test(input))throw new DeskError('Unsupported Word namespace; use a standard Word DOCX');
 const tags=/<w:p(?=[\s/>])[^>]*>|<\/w:p\s*>|<w:t(?=[\s>])[^>]*>([\s\S]*?)<\/w:t\s*>|<w:(?:tab|br|cr)(?=[\s/>])[^>]*\/>/g;
 for(const m of input.matchAll(tags)){const t=m[0];
  if(t.startsWith('</w:p')){if(!stack.length)throw new DeskError('Invalid Word paragraph structure');stack.pop()}
  else if(/^<w:p(?=[\s/>])/.test(t)){const i=rows.push('')-1;if(!t.endsWith('/>'))stack.push(i)}
  else if(stack.length)rows[stack.at(-1)]+=m[1]===undefined?' ':xmlText(m[1])
 }
 if(stack.length||!rows.some(x=>x.trim()))throw new DeskError('Original Word text could not be inspected');
 return rows;
}
export function assertQuantifiedWordFacts(source,output){
 const a=sourceParagraphs(source),b=sourceParagraphs(output);
 if(a.length!==b.length)fail();
 for(let i=0;i<a.length;i++){if((hasQuantitativeFact(a[i])||hasQuantitativeFact(b[i]))&&factText(a[i])!==factText(b[i]))fail()}
}
// Draft may reorder intact source statements and tailor unquantified wording.
// Consume each exact statement once, rejecting even a new assertion that
// borrows the same number but attaches it to a different accomplishment.
export function assertQuantifiedDraftFacts(source,draft,jobTitle=''){
 let remaining=factText(draft);
 for(const line of source.filter(hasQuantitativeFact)){const claim=factText(line),pos=remaining.indexOf(claim);if(pos<0)fail();remaining=remaining.slice(0,pos)+' '+remaining.slice(pos+claim.length)}
 if(jobTitle){const header='Applying for '+factText(jobTitle),pos=remaining.indexOf(header);if(pos>=0)remaining=remaining.slice(0,pos)+' '+remaining.slice(pos+header.length)}
 if(hasQuantitativeFact(remaining))fail();
}
