import test from 'node:test';
import assert from 'node:assert/strict';
import {insertReferenceLink} from './model.mjs';
test('reference links wrap selected text, append without selection, and reject unsafe URLs',()=>{
 assert.equal(insertReferenceLink('Use Motion.',4,10,'Ignored','https://motion.dev').value,'Use [Motion](<https://motion.dev/>).');
 assert.equal(insertReferenceLink('Text',4,4,'Docs [v2]','https://example.com/docs?a=1').value,'Text\n\n[Docs \\[v2\\]](<https://example.com/docs?a=1>)');
 assert.throws(()=>insertReferenceLink('',0,0,'Bad','javascript:alert(1)'),/valid HTTP/);
});
