// Private document metadata and content validation. Binary data is never sent with the feed.
import {unzipSync,strFromU8} from 'fflate';
import {DeskError} from './model.mjs';
import {assertQuantifiedWordFacts} from './resume-facts.mjs';
export const MAX_TEMPLATE=600000,MAX_PACK=1000000;
const reject=m=>{throw new DeskError(m)};
export async function hash(value){
 const bytes=typeof value==='string'?new TextEncoder().encode(value):value;
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}
export const signature=d=>hash(JSON.stringify([d?.resumeVariantId||'',d?.resume||'']));
export function encode(bytes){
 let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s);
}
export function decode(s,max){
 if(typeof s!=='string'||!s.length||s.length>Math.ceil(max/3)*4+4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))reject('Invalid or oversized document');
 let raw;try{raw=atob(s)}catch{reject('Invalid document encoding')}
 if(raw.length>max)reject('Document exceeds private storage limit');
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
export function validateWord(data){
 if(data[0]!==80||data[1]!==75)reject('Choose an editable DOCX');
 let files,total=0,count=0,bad=false;
 try{files=unzipSync(data,{filter:f=>{count++;total+=f.originalSize;if(count>300||total>12*1024*1024||f.originalSize>6*1024*1024)throw Error('Too large');if(/(?:vbaProject|activeX|embeddings\/|externalLinks\/|\.\.\/)/i.test(f.name))bad=true;return /^(?:\[Content_Types\]\.xml|word\/document\.xml|word\/styles\.xml|.*\.rels)$/.test(f.name)}})}catch{reject('Unreadable or oversized DOCX')}
 if(bad||!files['word/document.xml']||!files['word/styles.xml']||!files['[Content_Types].xml'])reject('Use a standard macro-free editable DOCX with styles');
 for(const [name,x] of Object.entries(files))if(name.endsWith('.rels')){
  // External hyperlinks are normal; external image/template/embedded relationships are not.
  const rels=strFromU8(x).match(/<Relationship\b[^>]*>/g)||[];
  if(rels.some(r=>/TargetMode\s*=\s*["']External["']/i.test(r)&&!/\/hyperlink["']/i.test(r)))reject('DOCX contains external document dependencies');
 }
 return data;
}
export async function assertTemplatePreserved(source,output){
 const a=unzipSync(validateWord(source)),b=unzipSync(validateWord(output)),names=Object.keys(a).sort();
 if(names.join('\n')!==Object.keys(b).sort().join('\n'))reject('Formatted Word must use the exact original template package');
 for(const name of names)if(name!=='word/document.xml'&&await hash(a[name])!==await hash(b[name]))reject('Original styling and template parts must remain unchanged');
 // The worker edits text spans; verify that the structural formatting markup remains identical.
 // The local XML serializer can reorder namespace attributes or use single quotes; normalize
 // the source format by comparing counts of structural elements, and exact non-document parts.
 const structure=x=>{const s=strFromU8(x);return [...s.matchAll(/<w:(pPr|rPr|tblPr|tblGrid|sectPr)(?:\s[^>]*)?>[\s\S]*?<\/w:\1>/g)].map(m=>m[0].replace(/\s+(?=\/>)/g,'')).join('\n')};
 if(structure(a['word/document.xml'])!==structure(b['word/document.xml']))reject('Formatted Word has changed original paragraph, table, run or page formatting');
 assertQuantifiedWordFacts(source,output);
}
export function validatePDF(data){
 if(data.length<20||strFromU8(data.subarray(0,5))!=='%PDF-'||!strFromU8(data.subarray(Math.max(0,data.length-1024))).includes('%%EOF'))reject('Choose a valid PDF generated from the formatted Word document');
 return data;
}
export const templateId=id=>'cv-template:'+id;
export const packId=id=>'cv-formatted:'+id;
export function assetMetadata(r){if(!r)return null;const d=r.data;return {id:r.id,revision:r.revision,updatedAt:r.updatedAt,name:d.name,templateHash:d.templateHash||'',draftHash:d.draftHash||'',variantId:d.variantId||'',docxHash:d.docxHash||'',pdfHash:d.pdfHash||'',size:d.size||0,pending:d.pending===true,active:d.active!==false,sourceHash:d.sourceHash||'',templateName:d.templateName||'',style:d.style||''}}
