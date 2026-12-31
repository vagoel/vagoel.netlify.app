// Same-origin private HTTP downloads. No async Blob URL, no public URL/token, no client-side assembly.
import {DeskError} from './model.mjs';
import {decode,hash,MAX_TEMPLATE,MAX_PACK,validateWord,validatePDF} from './resume-assets.mjs';
import {docx,zip} from './documents.mjs';
const WORD='application/vnd.openxmlformats-officedocument.wordprocessingml.document',TXT='text/plain; charset=utf-8',enc=new TextEncoder();
const file=(name,type,bytes,inline=false)=>({name,type,bytes:typeof bytes==='string'?enc.encode(bytes):bytes,inline});
const safeName=name=>String(name).normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^[-.]+/,'').slice(0,110)||'document';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validJob=id=>/^[a-f0-9-]{36}$/.test(id);
const missing=()=>new DeskError('This document is not available for the current draft.',404);
const emailText=d=>'To: '+(d.recipient||'')+'\r\nSubject: '+d.subject+'\r\n\r\n'+d.email.replace(/\r?\n/g,'\r\n');
async function pair(service,id){
 const a=(await service.apply({action:'get-formatted-resume',id,revision:0})).data;
 const word=validateWord(decode(a.docx,MAX_TEMPLATE)),pdf=validatePDF(decode(a.pdf,MAX_PACK));
 if(await hash(word)!==a.docxHash||await hash(pdf)!==a.pdfHash)throw new DeskError('Document failed its integrity check. Ask the private worker to regenerate it.',409);
 return {word,pdf};
}
export async function exportFile(service,group,id,name){
 if(group==='templates'){
  if(name!=='original.docx')throw missing();
  const a=(await service.apply({action:'get-template',id,revision:0})).data,b=validateWord(decode(a.docx,MAX_TEMPLATE));
  if(await hash(b)!==a.templateHash)throw new DeskError('Original template failed its integrity check.',409);
  return file(safeName(a.name.replace(/\.docx$/i,''))+'.docx',WORD,b);
 }
 if(group!=='documents'||!validJob(id))throw missing();
 const row=await service.repository.get(id),d=row?.data?.draft;
 if(row?.kind!=='opportunity'||!d)throw missing();
 const prefix=safeName(row.data.company+'-'+row.data.title);
 if(name==='resume.docx'||name==='resume.pdf'||name==='resume-preview.pdf'){
  if(!d.resume)throw missing();const {word,pdf}=await pair(service,id);
  return name==='resume.docx'?file(prefix+'-resume.docx',WORD,word):file(prefix+'-resume.pdf','application/pdf',pdf,name==='resume-preview.pdf');
 }
 if(name==='resume-draft.txt'&&d.resume)return file(prefix+'-resume-draft.txt',TXT,d.resume);
 if(name==='cover-letter.docx'&&d.cover)return file(prefix+'-cover-letter.docx',WORD,docx(d.cover));
 if(name==='cover-letter.txt'&&d.cover)return file(prefix+'-cover-letter.txt',TXT,d.cover);
 if(name==='email.txt'&&d.email)return file(prefix+'-email-draft.txt',TXT,emailText(d));
 if(name==='cover-letter-print.html'&&d.cover)return file(prefix+'-cover-letter.html','text/html; charset=utf-8','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cover letter</title><link rel="stylesheet" href="/tools/career-desk/cover-print.css"><main><p class="instruction">Use your browser’s Print or Share → Print to save as PDF. Nothing is sent.</p><article>'+escape(d.cover)+'</article></main></html>',true);
 if(name==='application-pack.zip'){
  const files={};if(d.resume){try{const {word,pdf}=await pair(service,id);files['resume.docx']=word;files['resume.pdf']=pdf}catch(e){if(!(e instanceof DeskError)||e.status!==409)throw e;files['resume-draft.txt']=d.resume}}
  if(d.cover)files['cover-letter.docx']=docx(d.cover);
  if(d.email)files['email.txt']=emailText(d);
  files['README.txt']='Drafts only. Review facts and submit yourself. Attach files manually.'+(files['resume-draft.txt']?' Formatted résumé is not ready; text draft included.':'');
  return file(prefix+'-application-pack.zip','application/zip',zip(files));
 }
 throw missing();
}
// Single-range support for native PDF viewers; explicit safe filenames and no-store headers.
export function fileResponse(request,f,headers){
 const bytes=f.bytes,total=bytes.length;let start=0,end=total-1,status=200;
 const h={...headers,'Content-Type':f.type,'Content-Disposition':(f.inline?'inline':'attachment')+'; filename="'+f.name+'"','Accept-Ranges':'bytes'};
 const range=request.method==='GET'?request.headers.get('range'):null;
 if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{...h,'Content-Range':'bytes */'+total,'Content-Length':'0'}});
  if(!m[1])start=Math.max(0,total-Number(m[2]));else{start=Number(m[1]);end=m[2]?Math.min(end,Number(m[2])):end}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=total||start>end)return new Response(null,{status:416,headers:{...h,'Content-Range':'bytes */'+total,'Content-Length':'0'}});
  h['Content-Range']='bytes '+start+'-'+end+'/'+total;status=206;
 }
 h['Content-Length']=String(end-start+1);
 return new Response(request.method==='HEAD'?null:bytes.subarray(start,end+1),{status,headers:h});
}
