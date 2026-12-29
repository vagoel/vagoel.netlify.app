import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSearch,buildTagCatalog,TagSearchIndex,statusMatches,selectedMatches} from './search-scope.mjs';
const notes=[
 {tags:['CSS','Animation'],pinned:true,deletedAt:null},
 {tags:['css','Layout'],pinned:false,deletedAt:null},
 {tags:['Animation','Motion-design'],pinned:false,deletedAt:null},
 {tags:['Archived'],pinned:false,deletedAt:'2026-12-29'}
];
test('single field preserves free text and recognizes trailing explicit tag mode',()=>{
 assert.deepEqual(parseSearch('CSS layot'),{text:'CSS layot',tagMode:false,tagQuery:''});
 assert.deepEqual(parseSearch('motion #css'),{text:'motion',tagMode:true,tagQuery:'css'});
 assert.deepEqual(parseSearch('#motion design'),{text:'',tagMode:true,tagQuery:'motion design'});
 assert.deepEqual(parseSearch('#'),{text:'',tagMode:true,tagQuery:''});
});
test('tag facets scope to status and exact selected intersection, literal then fuzzy ranking',()=>{
 const all=buildTagCatalog(notes,'all',new Set());
 assert.equal(all.entries.find(x=>x.key==='css').count,2);
 assert.equal(all.entries.some(x=>x.key==='archived'),false);
 assert.equal(new TagSearchIndex(all.entries).search('animaton')[0].item.key,'animation');
 assert.equal(new TagSearchIndex(all.entries).search('css')[0].item.key,'css');
 assert.deepEqual(new TagSearchIndex(all.entries).search('mot')[0].ranges,[[0,2]]);
 const and=buildTagCatalog(notes,'all',new Set(['animation','css']));
 assert.equal(and.entries.find(x=>x.key==='animation').count,1);assert.equal(and.entries.some(x=>x.key==='layout'),false);
 assert.equal(selectedMatches(notes[0],new Set(['animation','css'])),true);
 assert.equal(selectedMatches(notes[1],new Set(['animation','css'])),false);
 assert.equal(statusMatches(notes[1],'pinned'),false);
 assert.deepEqual(buildTagCatalog(notes,'trash',new Set()).entries.map(x=>x.key),['archived']);
 const empty=buildTagCatalog(notes,'all',new Set(['archived']));assert.equal(empty.entries[0].count,0);
});
