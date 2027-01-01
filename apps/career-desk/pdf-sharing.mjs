import {hash,MAX_PACK,validatePDF} from './resume-assets.mjs';
// Fetch only the authorized, same-origin asset; verify its published hash and MIME
// before allowing an unsandboxed OS share. Never share the private link itself.
export async function verifiedPdf(path,expected,signal){
 if(!/^[a-f0-9]{64}$/.test(expected||''))throw Error('Missing PDF verification hash');
 const response=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal});
 if(!response.ok||response.headers.get('content-type')?.split(';')[0]!=='application/pdf')throw Error('PDF unavailable');
 const named=/filename="([a-zA-Z0-9._-]+\.pdf)"/i.exec(response.headers.get('content-disposition')||'');
 if(!named)throw Error('Missing PDF filename');
 const bytes=new Uint8Array(await response.arrayBuffer());
 if(bytes.length>MAX_PACK||await hash(bytes)!==expected)throw Error('PDF verification failed');
 validatePDF(bytes);return new File([bytes],named[1],{type:'application/pdf'});
}
// General private download served by the same authenticated gateway. Word/ZIP
// exports are verified server-side; check type, filename and bounded size here.
export async function privateDownload(path,signal){
 if(typeof path!=='string'||!path.startsWith('/tools/career-desk/')||path.includes('\\'))throw Error('Invalid private file path');
 const response=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal});
 const type=response.headers.get('content-type')?.split(';')[0],name=/filename="([a-zA-Z0-9._-]+)"/i.exec(response.headers.get('content-disposition')||'')?.[1];
 const types={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pdf:'application/pdf',txt:'text/plain',zip:'application/zip'};
 if(!response.ok||!name||types[name.split('.').pop().toLowerCase()]!==type)throw Error('Private file unavailable');
 const length=Number(response.headers.get('content-length'));if(length>4*MAX_PACK)throw Error('File exceeds sharing size limit');
 const bytes=new Uint8Array(await response.arrayBuffer());if(!bytes.length||bytes.length>4*MAX_PACK)throw Error('Invalid file size');
 return new File([bytes],name,{type});
}
export function canSharePdf(file,nav=navigator){try{return typeof nav.share==='function'&&typeof nav.canShare==='function'&&nav.canShare({files:[file]})}catch{return false}}
export function sharePdf(file,nav=navigator){return nav.share({files:[file],title:file.name})}
// Render the exact verified bytes locally with the already bundled PDF.js.
// Canvas pages are bounded and PDF scripting/external document dependencies disabled.
export async function renderPdf(file,container,signal){
 const path='/tools/career-desk/pdf.mjs',pdf=await import(path);if(signal.aborted)return;
 pdf.GlobalWorkerOptions.workerSrc='/tools/career-desk/pdf.worker.mjs';
 const data=new Uint8Array(await file.arrayBuffer());if(signal.aborted)return;
 const task=pdf.getDocument({data,isEvalSupported:false,useWasm:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
 let current=null;const cancel=()=>{current?.cancel();void task.destroy().catch(()=>{})};signal.addEventListener('abort',cancel,{once:true});
 try{
  const doc=await task.promise;if(doc.numPages>25)throw Error('Open original PDF to view all pages.');
  for(let i=1;i<=doc.numPages;i++){
   if(signal.aborted)return;const page=await doc.getPage(i);if(signal.aborted)return;
   const raw=page.getViewport({scale:1}),scale=Math.min(1.8,1400/Math.max(raw.width,raw.height)),viewport=page.getViewport({scale});
   const figure=document.createElement('figure'),canvas=document.createElement('canvas'),caption=document.createElement('figcaption');
   canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.setAttribute('aria-label','Page '+i);caption.textContent='Page '+i+' of '+doc.numPages;figure.append(canvas,caption);
   current=page.render({canvas,viewport});await current.promise;current=null;if(signal.aborted)return;container.append(figure);page.cleanup()
  }
 }finally{signal.removeEventListener('abort',cancel);if(!signal.aborted)await task.destroy()}
}
