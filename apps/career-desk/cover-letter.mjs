// Editable cover letters use a deterministic, private Word source. The cloud
// worker renders this exact source into PDF; no external document service.
import {zipSync,unzipSync,strFromU8,strToU8} from 'fflate';
import {DeskError} from './model.mjs';
import {hash,validateWord,decode,MAX_TEMPLATE} from './resume-assets.mjs';
export const COVER_TEMPLATE='cover-template:default',coverPackId=id=>'cover-formatted:'+id;
export const coverSignature=j=>hash(JSON.stringify([j.title,j.company,j.location,j.data?.draft?.cover??j.draft?.cover??'']));
export const coverPending=(j,a)=>!!j.data?.draft?.cover&&(!a?.pdfHash||a.draftHash!==j.coverHash||a.pending===true||a.pending===1);
const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const esc=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const unesc=s=>s.replace(/&(?:#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,m=>{const n=m.slice(1,-1);if(n[0]==='#'){const cp=n[1]==='x'?parseInt(n.slice(2),16):Number(n.slice(1));return cp<=0x10ffff?String.fromCodePoint(cp):''}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[n]});
const contentTypes='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>';
const packageRels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
const docRels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
function xmlDoc(paras){return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+NS+'"><w:body>'+paras+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1100" w:bottom="1080" w:left="1100"/></w:sectPr></w:body></w:document>'}
const font='<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>';
function para(value,{size=22,bold=false,color='273442',before=0,after=120,rule=false}={}){
 if(!value&&!rule)return '';
 const props='<w:pPr><w:spacing w:before="'+before+'" w:after="'+after+'" w:line="276" w:lineRule="auto"/>'+(rule?'<w:pBdr><w:bottom w:val="single" w:sz="9" w:space="6" w:color="203C69"/></w:pBdr>':'')+'</w:pPr>';
 return '<w:p>'+props+'<w:r><w:rPr>'+font+(bold?'<w:b/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+esc(value)+'</w:t></w:r></w:p>';
}
function packageWord(xml){return zipSync(Object.fromEntries(Object.entries({'[Content_Types].xml':contentTypes,'_rels/.rels':packageRels,'word/_rels/document.xml.rels':docRels,'word/document.xml':xml,'word/styles.xml':'<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="'+NS+'"><w:docDefaults><w:rPrDefault><w:rPr>'+font+'<w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>'}).map(([k,v])=>[k,strToU8(v)])),{level:6,mtime:new Date('2000-01-01T00:00:00Z')})}
const bodyLines=s=>String(s??'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
export function professionalCover({name,headline,contact,date,company,location,role,body}){
 const header=[para(name,{size:38,bold:true,color:'18365E',after:60}),para(headline,{size:23,bold:true,color:'18365E',after:45}),para(contact,{size:19,color:'475468',after:75}),para('',{rule:true,after:270})].join('');
 const address=[para(date,{size:20,after:170}),para('Hiring Team',{bold:true,after:55}),para([company,location].filter(Boolean).join(' · '),{after:230}),para('Re: '+role,{size:25,bold:true,color:'18365E',after:190})].join('');
 return packageWord(xmlDoc(header+address+bodyLines(body).map(x=>para(x,{after:140})).join('')));
}
const placeholders={candidate_name:'name',headline:'headline',contact:'contact',date:'date',company:'company',location:'location',role:'role'};
export function coverTemplateSample(){return professionalCover({name:'{{candidate_name}}',headline:'{{headline}}',contact:'{{contact}}',date:'{{date}}',company:'{{company}}',location:'{{location}}',role:'{{role}}',body:'{{cover_letter}}'})}
const paragraph=/<w:p(?=[\s>])[^>]*>[\s\S]*?<\/w:p>/g,txt=/<w:t(?=[\s>])[^>]*>([\s\S]*?)<\/w:t>/g;
const pText=p=>[...p.matchAll(txt)].map(m=>unesc(m[1])).join('');
function replaceToken(p,token,value){
 const all=[...p.matchAll(txt)],original=all.map(m=>unesc(m[1])).join(''),start=original.indexOf(token),stop=start+token.length;if(start<0)return p;
 let seen=0,inserted=false;
 return p.replace(txt,(full,raw)=>{const s=unesc(raw),end=seen+s.length;let replacement=s;if(seen<stop&&end>start){replacement=s.slice(0,Math.max(0,start-seen))+(inserted?'':String(value))+s.slice(Math.max(0,stop-seen));inserted=true}seen=end;return full.slice(0,full.indexOf('>')+1)+esc(replacement)+'</w:t>'});
}
function inspectTemplate(bytes){
 const parts=unzipSync(validateWord(bytes)),xml=strFromU8(parts['word/document.xml']),ps=[...xml.matchAll(paragraph)].map(m=>m[0]);
 if(ps.some(p=>pText(p).trim()==='{{cover_letter}}'&&/<w:(?:sectPr|drawing|hyperlink|fldSimple|sdt)\b/.test(p)))throw new DeskError('Use a simple standalone cover body paragraph without embedded fields or objects');
 for(const [name,part] of Object.entries(parts))if(/^word\/(?:header|footer)\d+\.xml$/.test(name)&&/\{\{[^{}]+\}\}/.test([...strFromU8(part).matchAll(txt)].map(m=>unesc(m[1])).join('')))throw new DeskError('Put cover placeholders in the main document, not the header or footer');
 if(!xml.includes('xmlns:w=')||ps.filter(p=>pText(p).trim()==='{{cover_letter}}').length!==1||ps.map(pText).join('\n').split('{{cover_letter}}').length!==2)throw new DeskError('Use exactly one standalone {{cover_letter}} paragraph in your Word template. Download the editable sample.');
 for(const p of ps)for(const m of pText(p).matchAll(/\{\{([^{}]+)\}\}/g))if(m[1]!=='cover_letter'&&!Object.hasOwn(placeholders,m[1]))throw new DeskError('Unsupported template placeholder: '+m[1].slice(0,50));
 return {parts,xml};
}
export function validateCoverTemplate(bytes){inspectTemplate(bytes);return bytes}
export function fillCoverTemplate(bytes,details){
 const {parts,xml}=inspectTemplate(bytes);
 const body=bodyLines(details.body);
 const next=xml.replace(paragraph,p=>{
  if(pText(p).trim()==='{{cover_letter}}')return body.map(line=>replaceToken(p,'{{cover_letter}}',line)).join('');
  for(const [key,field] of Object.entries(placeholders)){let n=0;while(pText(p).includes('{{'+key+'}}')){if(++n>10)throw new DeskError('Too many repeated cover placeholders');p=replaceToken(p,'{{'+key+'}}',details[field]||'')}}
  return p;
 });
 parts['word/document.xml']=strToU8(next);return validateWord(zipSync(parts,{level:6,mtime:new Date('2000-01-01T00:00:00Z')}));
}
export async function coverSource(repository,row,p){
 const d=row?.data?.draft;if(!d?.cover)throw new DeskError('Cover letter draft is not available',404);
 const storedTemplate=await repository.get(COVER_TEMPLATE),tpl=storedTemplate?.data.active===false?null:storedTemplate,date=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:p.timezone||'UTC'}).format(new Date(row.updatedAt));
 const details={name:p.name,headline:p.headline,contact:p.coverContact||p.linkedinUrl,date,company:row.data.company,location:row.data.location,role:row.data.title,body:d.cover};
 const bytes=tpl?fillCoverTemplate(decode(tpl.data.docx,MAX_TEMPLATE),details):professionalCover(details);
 if(bytes.length>MAX_TEMPLATE)throw new DeskError('Generated cover letter exceeds storage limit');
 return {bytes,sourceHash:await hash(bytes),templateHash:tpl?.data.templateHash||'professional-default-v1',templateName:tpl?.data.name||'Professional default'};
}
