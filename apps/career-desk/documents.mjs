// Portable browser-side ZIP and minimal WordprocessingML; no model or network dependency.
const enc=new TextEncoder(),u16=(a,o,v)=>new DataView(a.buffer).setUint16(o,v,true),u32=(a,o,v)=>new DataView(a.buffer).setUint32(o,v,true);
function crc32(bytes){let n=0xffffffff;for(const b of bytes){n^=b;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)}return (n^0xffffffff)>>>0}
export function zip(files){
 let offset=0,centralSize=0;const local=[],central=[];
 for(const [name,value] of Object.entries(files)){const key=enc.encode(name),data=typeof value==='string'?enc.encode(value):value,crc=crc32(data),l=new Uint8Array(30+key.length),c=new Uint8Array(46+key.length);
 u32(l,0,0x04034b50);u16(l,4,20);u32(l,14,crc);u32(l,18,data.length);u32(l,22,data.length);u16(l,26,key.length);l.set(key,30);
 u32(c,0,0x02014b50);u16(c,4,20);u16(c,6,20);u32(c,16,crc);u32(c,20,data.length);u32(c,24,data.length);u16(c,28,key.length);u32(c,42,offset);c.set(key,46);
 local.push(l,data);central.push(c);offset+=l.length+data.length;centralSize+=c.length}
 const end=new Uint8Array(22);u32(end,0,0x06054b50);u16(end,8,central.length);u16(end,10,central.length);u32(end,12,centralSize);u32(end,16,offset);
 const out=new Uint8Array(offset+centralSize+22);let p=0;for(const part of [...local,...central,end]){out.set(part,p);p+=part.length}return out
}
const xml=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function docx(text){
 const paras=String(text).split(/\r?\n/).map(l=>'<w:p><w:r><w:t xml:space="preserve">'+xml(l)+'</w:t></w:r></w:p>').join('');
 return zip({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>','_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/document.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+paras+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900"/></w:sectPr></w:body></w:document>'})
}
