// Same-origin private HTTP downloads. No async Blob URL, no public URL/token, no client-side assembly.
import {DeskError} from './model.mjs';
import {decode,hash,MAX_TEMPLATE,MAX_PACK,validateWord,validatePDF} from './resume-assets.mjs';
import {zip} from './documents.mjs';
import {coverTemplateSample} from './cover-letter.mjs';
const WORD='application/vnd.openxmlformats-officedocument.wordprocessingml.document',TXT='text/plain; charset=utf-8',enc=new TextEncoder();
const file=(name,type,bytes,inline=false)=>({name,type,bytes:typeof bytes==='string'?enc.encode(bytes):bytes,inline});
const safeName=name=>String(name).normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^[-.]+/,'').slice(0,110)||'document';
const validJob=id=>/^[a-f0-9-]{36}$/.test(id);
const missing=()=>new DeskError('This document is not available for the current draft.',404);
const emailText=d=>'To: '+(d.recipient||'')+'\r\nSubject: '+d.subject+'\r\n\r\n'+d.email.replace(/\r?\n/g,'\r\n');
async function pair(service,id){
 const a=(await service.apply({action:'get-formatted-resume',id,revision:0})).data;
 const word=validateWord(decode(a.docx,MAX_TEMPLATE)),pdf=validatePDF(decode(a.pdf,MAX_PACK));
 if(await hash(word)!==a.docxHash||await hash(pdf)!==a.pdfHash)throw new DeskError('Document failed its integrity check. Ask the private worker to regenerate it.',409);
 return {word,pdf};
}
async function coverPair(service,id){
 const a=(await service.apply({action:'get-formatted-cover',id,revision:0})).data,word=validateWord(decode(a.docx,MAX_TEMPLATE)),pdf=validatePDF(decode(a.pdf,MAX_PACK));
 if(await hash(word)!==a.docxHash||await hash(pdf)!==a.pdfHash)throw new DeskError('Cover letter failed its integrity check',409);
 return {word,pdf};
}
async function coverWord(service,id){let stored;try{stored=(await service.apply({action:'get-formatted-cover',id,revision:0})).data}catch(e){if(!(e instanceof DeskError)||e.status!==409)throw e;return (await service.apply({action:'get-cover-source',id,revision:0})).bytes}const bytes=validateWord(decode(stored.docx,MAX_TEMPLATE));if(await hash(bytes)!==stored.docxHash)throw new DeskError('Cover Word failed its integrity check',409);return bytes}
export async function exportFile(service,group,id,name){
 if(group==='cover-templates'){
  if(id==='default'&&name==='original.docx')return file('Career-Desk-Cover-Letter-Template.docx',WORD,coverTemplateSample());
  if(id==='default'&&name==='preview.html')return file('Cover-letter-example.html','text/html; charset=utf-8','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cover letter example</title><link rel="stylesheet" href="/tools/career-desk/cover-print.css"><main><p class="instruction">Example only · fictional details</p><article><header><h1>Alex Morgan</h1><strong>Technology Delivery &amp; Transformation</strong><p>alex.morgan@example.test · Abu Dhabi</p></header><p>01 January 2027</p><p><strong>Hiring Team</strong><br>Example Consulting · Abu Dhabi, UAE</p><h2>Re: Technology Delivery Lead</h2><p>Dear Hiring Team,</p><p>I am applying for the Technology Delivery Lead position. My experience combines stakeholder leadership, regulated enterprise delivery and platform modernization.</p><p>In my current role, I coordinated engineering and business teams to deliver a reporting migration and platform rollout.</p><p>I would welcome the opportunity to discuss how my experience could support your programme.</p><p>Kind regards,<br>Alex Morgan</p></article></main></html>',true);
  if(id==='editorial'&&name==='original.docx')return file('Career-Desk-Editorial-Cover-Letter-Template.docx',WORD,coverTemplateSample('editorial'));
  if(id==='editorial'&&name==='preview.html')return file('Editorial-cover-letter-example.html','text/html; charset=utf-8','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Editorial cover letter example</title><link rel="stylesheet" href="/tools/career-desk/cover-print.css"><main><p class="instruction">Example only · fictional details</p><article class="editorial"><header><h1>Alex<br>Morgan</h1><div>Technology Delivery &amp; Transformation<br>alex.morgan@example.test<br>Abu Dhabi</div></header><p class="editorial-date">01 January 2027</p><div class="editorial-recipient"><strong>Hiring Team</strong><br>Example Consulting<br>Abu Dhabi, UAE<em>Technology Delivery Lead</em></div><p>Dear Hiring Team,</p><p>I am applying for the Technology Delivery Lead position. My experience combines stakeholder leadership, regulated enterprise delivery and platform modernization.</p><p>In my current role, I coordinated engineering and business teams to deliver a reporting migration and platform rollout.</p><p>I would welcome the opportunity to discuss how my experience could support your programme.</p><p>Kind regards,</p><p><em>Alex Morgan</em></p></article></main></html>',true);
  if(id==='custom'&&name==='original.docx'){const a=(await service.apply({action:'get-cover-template',revision:0})).data,word=validateWord(decode(a.docx,MAX_TEMPLATE));if(await hash(word)!==a.templateHash)throw new DeskError('Cover template failed its integrity check',409);return file(safeName(a.name.replace(/\.docx$/i,''))+'.docx',WORD,word)}
  throw missing();
 }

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
 if(name==='cover-letter.docx'&&d.cover)return file(prefix+'-cover-letter.docx',WORD,await coverWord(service,id));
 if(name==='cover-source.docx'&&d.cover)return file(prefix+'-cover-source.docx',WORD,(await service.apply({action:'get-cover-source',id,revision:0})).bytes);
 if((name==='cover-letter.pdf'||name==='cover-preview.pdf')&&d.cover)return file(prefix+'-cover-letter.pdf','application/pdf',(await coverPair(service,id)).pdf,name==='cover-preview.pdf');
 if(name==='cover-letter.txt'&&d.cover)return file(prefix+'-cover-letter.txt',TXT,d.cover);
 if(name==='email.txt'&&d.email)return file(prefix+'-email-draft.txt',TXT,emailText(d));

 if(name==='application-pack.zip'){
  const files={};if(d.resume){try{const {word,pdf}=await pair(service,id);files['resume.docx']=word;files['resume.pdf']=pdf}catch(e){if(!(e instanceof DeskError)||e.status!==409)throw e;files['resume-draft.txt']=d.resume}}
  if(d.cover){try{const {word,pdf}=await coverPair(service,id);files['cover-letter.docx']=word;files['cover-letter.pdf']=pdf}catch(e){if(!(e instanceof DeskError)||e.status!==409)throw e;files['cover-letter.docx']=await coverWord(service,id)}}
  if(d.email)files['email.txt']=emailText(d);
  files['README.txt']='Drafts only. Review facts and submit yourself. Attach files manually.'+(files['resume-draft.txt']?' Formatted resume is not ready; text draft included.':'')+(d.cover&&!files['cover-letter.pdf']?' Cover letter PDF is pending; Word included.':'');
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
