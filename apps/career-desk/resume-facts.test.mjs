import test from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {assertQuantifiedDraftFacts,assertQuantifiedWordFacts,sourceParagraphs,hasQuantitativeFact} from './resume-facts.mjs';
const word=(...rows)=>zipSync({'word/document.xml':strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+rows.map(x=>'<w:p><w:r><w:t>'+x+'</w:t></w:r></w:p>').join('')+'</w:body></w:document>')});
const original=['Reduced incident investigation time by 40%.','Automated 60%+ of repetitive tasks across 15+ business units.','Achieved zero critical post-launch defects.','Collaborated with business stakeholders.'];
test('quantified statements must retain entire context, qualifiers, numbers and scope',()=>{
 const base=word(...original);
 assert.doesNotThrow(()=>assertQuantifiedWordFacts(base,word(...original.slice(0,3),'Partnered with business stakeholders.')));
 for(const variant of [
 ['Increased adoption by 40%.',...original.slice(1)],
 [original[0],original[1].replace('60%+','60%'),...original.slice(2)],
 [original[0],original[1].replace('15+ business units','business units'),...original.slice(2)],
 [original[0],original[1],'Delivered high quality.',original[3]],
 [...original.slice(0,3),'Grew sales by 35%.'],
 [original[0],original[2],original[1],original[3]],
 original.slice(1)
 ])assert.throws(()=>assertQuantifiedWordFacts(base,word(...variant)),/Quantified CV facts/);
});
test('draft gate permits reordered exact facts but rejects loss, repetition or invention',()=>{
 const draft=original.slice(0,3).reverse().join('\n')+'\nLed delivery.';
 assert.doesNotThrow(()=>assertQuantifiedDraftFacts(original,draft));
 assert.throws(()=>assertQuantifiedDraftFacts(original,draft.replace('40%','40% adoption')),/Quantified/);
 assert.throws(()=>assertQuantifiedDraftFacts(original,draft+'\nIncreased adoption by 40%.'),/Quantified/);
 assert.throws(()=>assertQuantifiedDraftFacts(original,draft.replace(original[2],'')),/Quantified/);
 assert.throws(()=>assertQuantifiedDraftFacts(original,draft+'\nSaved 90%.'),/Quantified/);
 assert.doesNotThrow(()=>assertQuantifiedDraftFacts(original,'Applying for Tier 2 Lead\n'+draft,'Tier 2 Lead'));
 assert.throws(()=>assertQuantifiedDraftFacts(['Reduced costs by 25%.','Reduced costs by 25%.'],'Reduced costs by 25%.'),/Quantified/);
});
test('Word reading handles XML entities, Unicode figures and split runs',()=>{
 assert.deepEqual(sourceParagraphs(word('Reduced R&amp;D costs by ３０%.')),['Reduced R&D costs by ３０%.']);
 assert.ok(hasQuantitativeFact('two years leading teams'));
 assert.ok(hasQuantitativeFact('zero defects'));
 assert.ok(!hasQuantitativeFact('Partnered with stakeholders.'));
});
