import test from 'node:test';
import assert from 'node:assert/strict';
import {hash} from './resume-assets.mjs';
import {verifiedPdf,canSharePdf,sharePdf,privateDownload} from './pdf-sharing.mjs';
test('PDF sharing requires exact authenticated content, type and filename',async()=>{
 const body=new TextEncoder().encode('%PDF-1.4\nVerified test\n%%EOF'),digest=await hash(body),path='/tools/career-desk/documents/fixture/resume.pdf',original=globalThis.fetch;
 try{
  let options;
  globalThis.fetch=async(url,opts)=>{assert.equal(url,path);options=opts;return new Response(body,{headers:{'content-type':'application/pdf','content-disposition':'attachment; filename="example-resume.pdf"'}})};
  const file=await verifiedPdf(path,digest);assert.equal(file.name,'example-resume.pdf');assert.equal(file.type,'application/pdf');assert.deepEqual(new Uint8Array(await file.arrayBuffer()),body);assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
  await assert.rejects(verifiedPdf(path,'0'.repeat(64)),/verification failed/);
  globalThis.fetch=async()=>new Response('Sign in',{status:401});await assert.rejects(verifiedPdf(path,digest),/unavailable/);
  globalThis.fetch=async()=>new Response(body,{headers:{'content-type':'text/html'}});await assert.rejects(verifiedPdf(path,digest),/unavailable/);
  globalThis.fetch=async()=>new Response(body,{headers:{'content-type':'application/pdf'}});await assert.rejects(verifiedPdf(path,digest),/filename/);
 }finally{globalThis.fetch=original}
});
test('Native sharing passes a File, never a private URL; unsupported browsers are detected',async()=>{
 const file=new File(['PDF bytes'],'resume.pdf',{type:'application/pdf'});let data;
 const nav={canShare:d=>d.files[0]===file,share:async d=>{data=d}};
 assert.equal(canSharePdf(file,nav),true);await sharePdf(file,nav);assert.deepEqual(data,{files:[file],title:'resume.pdf'});
 assert.equal(canSharePdf(file,{}),false);assert.equal(canSharePdf(file,{share(){},canShare(){return false}}),false);assert.equal(canSharePdf(file,{share(){},canShare(){throw Error()}}),false)
});

test('Other mobile exports verify same-origin filename and MIME before sharing',async()=>{
 const original=globalThis.fetch,body=new Uint8Array([80,75,3,4]),path='/tools/career-desk/documents/fixture/application-pack.zip';
 try{globalThis.fetch=async (url,opts)=>{assert.equal(url,path);assert.equal(opts.redirect,'error');return new Response(body,{headers:{'content-type':'application/zip','content-disposition':'attachment; filename="fixture.zip"'}})};const file=await privateDownload(path);assert.equal(file.name,'fixture.zip');assert.equal(file.type,'application/zip');assert.deepEqual(new Uint8Array(await file.arrayBuffer()),body);await assert.rejects(privateDownload('https://example.test/file.zip'),/Invalid private/);
 globalThis.fetch=async()=>new Response(body,{headers:{'content-type':'text/html','content-disposition':'attachment; filename="fixture.zip"'}});await assert.rejects(privateDownload(path),/unavailable/);
 }finally{globalThis.fetch=original}
});
