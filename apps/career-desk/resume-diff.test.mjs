import test from 'node:test';
import assert from 'node:assert/strict';
import {compareResumeText,wordParts} from './resume-diff.mjs';
test('aligned paragraph diff identifies replaced, added and removed content in order',()=>{
 const d=compareResumeText(['Header','Delivered reporting','Keep this','Remove this','Footer'],['Header','Delivered analytics reporting','Keep this','Footer','New certification']);
 assert.equal(d.added,2);assert.equal(d.removed,2);assert.equal(d.changes,3);
 const rows=d.groups.filter(g=>g.kind==='change').flatMap(g=>g.rows);
 assert.equal(rows[0].before.text,'Delivered reporting');assert.equal(rows[0].after.parts.filter(p=>p.changed).map(p=>p.text).join(''),'analytics ');
 assert.equal(rows[1].after,null);assert.equal(rows[2].before,null);
 assert.deepEqual(d.groups.flatMap(g=>g.rows).map(r=>r.before?.text).filter(Boolean),['Header','Delivered reporting','Keep this','Remove this','Footer']);
});
test('same text, blank paragraphs, CRLF and Unicode are compared without false textual changes',()=>{
 assert.deepEqual(compareResumeText('Profile\r\n\r\nCafé','Profile\nCafé').changes,0);
 const [a,b]=wordParts('Café 40%','Café 60%');
 assert.equal(a.map(x=>x.text).join(''),'Café 40%');assert.equal(b.map(x=>x.text).join(''),'Café 60%');
 assert.equal(a.filter(x=>x.changed).map(x=>x.text).join(''),'40');assert.equal(b.filter(x=>x.changed).map(x=>x.text).join(''),'60');
});
test('long documents retain every nonblank paragraph with bounded allocation',()=>{
 const a=Array.from({length:1700},(_,i)=>'Original '+i),b=Array.from({length:1700},(_,i)=>'Tailored '+i);
 const d=compareResumeText(a,b);assert.equal(d.added,1700);assert.equal(d.removed,1700);assert.equal(d.groups[0].rows.at(-1).after.text,'Tailored 1699');
 assert.throws(()=>compareResumeText('x'.repeat(150001),''),/too large/);
});
