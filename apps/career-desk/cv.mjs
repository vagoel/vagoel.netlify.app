import {unzipSync,strFromU8} from 'fflate';
const MAX=10*1024*1024,MAX_TEXT=22000;
function clean(text){const t=text.replace(/\r\n?/g,'\n').replace(/\x00/g,'').trim();if(t.length<20)throw Error('No readable CV text found. For a scanned PDF, paste the text instead.');if(t.length>MAX_TEXT)throw Error('CV text is over 22,000 characters. Paste an abbreviated professional CV.');return t}
// Extract text in document order, not formatting. Header/footer package parts
// are preserved by the formatter; the main document contains its editable text.
export function readDocxParagraphs(data){
 const zip=unzipSync(data,{filter:f=>f.name==='word/document.xml'&&f.originalSize<=2*1024*1024});
 if(!zip['word/document.xml'])throw Error('The DOCX file is invalid or too large.');
 const xml=new DOMParser().parseFromString(strFromU8(zip['word/document.xml']),'application/xml');
 if(xml.querySelector('parsererror'))throw Error('The DOCX file could not be read.');
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 return [...xml.getElementsByTagNameNS(ns,'p')].map(p=>[...p.getElementsByTagNameNS(ns,'*')].filter(t=>['t','tab','br','cr'].includes(t.localName)&&(()=>{let q=t.parentElement;while(q&&!(q.namespaceURI===ns&&q.localName==='p'))q=q.parentElement;return q===p})()).map(t=>t.localName==='t'?t.textContent:t.localName==='tab'?'\t':'\n').join(''));
}
export async function readCv(file){
 if(!file||file.size<1||file.size>MAX)throw Error('Choose a file up to 10 MB.');
 const ext=file.name.split('.').pop().toLowerCase();
 if(['txt','md'].includes(ext))return clean(await file.text());
 const data=new Uint8Array(await file.arrayBuffer());
 if(ext==='docx')return clean(readDocxParagraphs(data).join('\n'));
 if(ext==='pdf'){
  const path='/tools/career-desk/pdf.mjs',pdf=await import(path);pdf.GlobalWorkerOptions.workerSrc='/tools/career-desk/pdf.worker.mjs';
  const task=pdf.getDocument({data,isEvalSupported:false,useWasm:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
  try{const doc=await task.promise;if(doc.numPages>25)throw Error('Please upload a CV of up to 25 pages.');let text='';for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i);const content=await page.getTextContent();for(const item of content.items)if('str'in item)text+=item.str+(item.hasEOL?'\n':' ');text+='\n';if(text.length>MAX_TEXT+500)throw Error('CV text is over 22,000 characters.');}return clean(text)}finally{await task.destroy()}
 }
 throw Error('Use PDF, DOCX, TXT or Markdown.');
}
