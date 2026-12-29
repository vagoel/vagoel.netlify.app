import test from 'node:test';
import assert from 'node:assert/strict';
import {readdir,access} from 'node:fs/promises';
import {PRIVATE_CSS,PRIVATE_THEME_BUTTON,PRIVATE_MOBILE_THEME_BUTTON,PRIVATE_THEME_JS} from './private-shell.mjs';
import {ICON_THEME_CSS} from './private-motion.mjs';

test('all portfolio tool pages derive theme markup, styles and motion from the shared shell',async()=>{
 const apps=new URL('../../apps/',import.meta.url);
 const checked=[];
 for(const app of await readdir(apps,{withFileTypes:true})){
  if(!app.isDirectory())continue;
  const pageURL=new URL(app.name+'/page.mjs',apps);
  try{await access(pageURL)}catch{continue} // the public 3D app does not use private tool pages
  const page=await import(pageURL.href),html=page.HTML??page.renderPage([],true);
  assert.ok(html.includes(PRIVATE_THEME_BUTTON),app.name+' shared toggle');
  const expected=html.includes(PRIVATE_MOBILE_THEME_BUTTON)?2:1;
  assert.equal((html.match(/data-theme-toggle/g)||[]).length,expected,app.name+' only shared theme controls');
  assert.ok(page.CSS.includes(PRIVATE_CSS),app.name+' shared palette and motion CSS');
  assert.match(page.CSS,/--keyboard-focus-surface:/,app.name+' shared keyboard surface');
  assert.doesNotMatch(page.CSS,/\boutline\s*:\s*[^;}]*\b(?:solid|dashed|dotted|double|auto)\b/i,app.name+' must not reintroduce focus rings');
  assert.equal(page.CSS.split(ICON_THEME_CSS).length-1,1,app.name+' motion CSS only once');
  assert.ok((page.THEME??page.JS).includes(PRIVATE_THEME_JS),app.name+' shared theme runtime');
  checked.push(app.name);
 }
 for(const name of ['analytics','notes','tech-stack','linkedin-learning','tools'])assert.ok(checked.includes(name),name);
});
