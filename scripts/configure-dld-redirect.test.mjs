import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRedirect} from './configure-dld-redirect.mjs';
test('Only approved Worker hostname, exact path and temporary redirect',()=>{
 assert.equal(makeRedirect(''),'');
 assert.equal(makeRedirect('https://dld-investment-intelligence.example.workers.dev'),'/dubai/realEstate/txns https://dld-investment-intelligence.example.workers.dev/ 302!\n/dubai/realEstate/txns/ https://dld-investment-intelligence.example.workers.dev/ 302!\n');
 for(const u of ['http://dld-investment-intelligence.example.workers.dev','https://example.com','https://dld-investment-intelligence.example.workers.dev/private','https://dld-investment-intelligence.example.workers.dev/?token=secret'])assert.throws(()=>makeRedirect(u));
});
