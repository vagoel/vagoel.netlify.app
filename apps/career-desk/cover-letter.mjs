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
// The two built-ins share the same source-backed body; style preference is
// workspace-local and never changes previously published artifacts.
export function coverStyle(asset){
 const d=asset?.data??asset??{};
 if(d.style==='editorial')return 'editorial';
 if(d.style==='professional')return 'professional';
 return d.templateHash&&d.active!==false&&d.active!==0?'custom':'professional';
}
export const coverStyleName=asset=>coverStyle(asset)==='editorial'?'Editorial':coverStyle(asset)==='custom'?(asset?.data??asset).name:'Professional default';
const editorialFont='<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/>';
function editorialPara(value,{size=21,bold=false,italic=false,color='161616',before=0,after=0,line=288,right=0}={}){
 const contents=String(value??'').split(/\r?\n/).map(t=>'<w:t xml:space="preserve">'+esc(t)+'</w:t>').join('<w:br/>');
 return '<w:p><w:pPr><w:spacing w:before="'+before+'" w:after="'+after+'" w:line="'+line+'" w:lineRule="auto"/>'+(right?'<w:ind w:right="'+right+'"/>':'')+'</w:pPr><w:r><w:rPr>'+editorialFont+(bold?'<w:b/>':'')+(italic?'<w:i/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr>'+contents+'</w:r></w:p>';
}
function editorialName(value){
 const words=String(value??'').trim().split(/\s+/);if(words.length<2)return words[0]||'';
 const at=words.length-1;return words.slice(0,at).join(' ')+'\n'+words[at];
}
export function editorialCover({name,headline,contact,date,company,location,role,body}){
 const displayName=String(name??'').includes('{{')?name:editorialName(name);
 const nameSize=String(name??'').includes('{{')?72:Math.max(48,Math.min(72,Math.floor(72*17/Math.max(17,...String(displayName).split('\n').map(x=>x.length)))));
 const headlineText=String(headline??'').replace(/\s*\|\s*/g,'\n');
 const table='<w:tbl><w:tblPr><w:tblW w:w="9524" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="6576"/><w:gridCol w:w="2948"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="6576" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>'+editorialPara(displayName,{size:nameSize,bold:true,color:'000000',line:240,right:1360})+'</w:tc><w:tc><w:tcPr><w:tcW w:w="2948" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>'+editorialPara(headlineText,{size:20,color:'414141',before:60,after:80})+(contact?editorialPara(contact,{size:20,color:'414141'}):'')+'</w:tc></w:tr></w:tbl>';
 const address=editorialPara(date,{before:740,after:680})+editorialPara('Hiring Team',{bold:true,line:260})+editorialPara(company,{color:'414141',line:260})+editorialPara(location,{color:'414141',after:140,line:260})+editorialPara(role,{italic:true,color:'414141',after:500});
 const lines=bodyLines(body),letter=lines.map((x,i)=>editorialPara(x,{after:i>=lines.length-2?140:220,italic:i===lines.length-1&&x===name})).join('');
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="'+NS+'"><w:background w:color="F3F0E9"/><w:body>'+table+address+letter+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1077" w:right="1191" w:bottom="1020" w:left="1191"/></w:sectPr></w:body></w:document>';
 const parts=unzipSync(packageWord(xml));
 parts['[Content_Types].xml']=strToU8(contentTypes.replace('</Types>','<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>'));
 parts['word/_rels/document.xml.rels']=strToU8(docRels.replace('</Relationships>','<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>'));
 parts['word/settings.xml']=strToU8('<?xml version="1.0" encoding="UTF-8"?><w:settings xmlns:w="'+NS+'"><w:displayBackgroundShape/></w:settings>');
 return zipSync(parts,{level:6,mtime:new Date('2000-01-01T00:00:00Z')});
}
const placeholders={candidate_name:'name',headline:'headline',contact:'contact',date:'date',company:'company',location:'location',role:'role'};
export function coverTemplateSample(style='professional'){return (style==='editorial'?editorialCover:professionalCover)({name:'{{candidate_name}}',headline:'{{headline}}',contact:'{{contact}}',date:'{{date}}',company:'{{company}}',location:'{{location}}',role:'{{role}}',body:'{{cover_letter}}'})}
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
 const storedTemplate=await repository.get(COVER_TEMPLATE),style=coverStyle(storedTemplate),tpl=style==='custom'?storedTemplate:null,date=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'long',year:'numeric',timeZone:p.timezone||'UTC'}).format(new Date(row.updatedAt));
 const details={name:p.name,headline:p.headline,contact:p.coverContact||p.linkedinUrl,date,company:row.data.company,location:row.data.location,role:row.data.title,body:d.cover};
 const bytes=tpl?fillCoverTemplate(decode(tpl.data.docx,MAX_TEMPLATE),details):style==='editorial'?editorialCover(details):professionalCover(details);
 if(bytes.length>MAX_TEMPLATE)throw new DeskError('Generated cover letter exceeds storage limit');
 return {bytes,sourceHash:await hash(bytes),templateHash:tpl?.data.templateHash||(style==='editorial'?'editorial-v1':'professional-default-v1'),templateName:coverStyleName(storedTemplate)};
}
