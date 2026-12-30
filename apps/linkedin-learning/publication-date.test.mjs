import test from 'node:test';
import assert from 'node:assert/strict';
import {exactDate,publicationDate,publicationLabel,comparePublicationDates} from './publication-date.mjs';
const capture='2026-12-30T12:30:00Z',record=(publishedAt,capturedAt=capture,id=publishedAt)=>({id,title:id,publishedAt,capturedAt});
test('publication dates interpret exact ISO timestamps and unambiguous DD/MM/YY only',()=>{
 assert.equal(exactDate('2026-12-23T09:15:00+04:00'),Date.UTC(2026,11,23,5,15));
 assert.equal(exactDate('23/12/26'),Date.UTC(2026,11,23));
 assert.equal(exactDate('23/12/2026'),Date.UTC(2026,11,23));
 assert.equal(exactDate('2026-12-23'),Date.UTC(2026,11,23));
 for(const invalid of ['2026-02-30','31/04/26','12/31/26','2026-12-23T09:15:00','tomorrow','',null])assert.equal(exactDate(invalid),null);
 assert.deepEqual(publicationLabel(record('2026-12-23')),{label:'23/12/26',title:'Original publication date (DD/MM/YY)'});
});
test('relative LinkedIn ages anchor to each capture and estimates retain original text',()=>{
 const cases=[['1w','23/12/26'],['1mo','30/11/26'],['2mo','30/10/26'],['4mo','30/08/26'],['6mo','30/06/26'],['1 day ago','29/12/26'],['2 months ago','30/10/26']];
 for(const [age,date] of cases){const r=Object.freeze(record(age));const actual=publicationDate(r);assert.equal(actual.approximate,true);assert.equal(publicationLabel(r).label,'≈ '+date+' · '+age);assert.equal(actual.raw,age);assert.equal(r.publishedAt,age)}
 assert.equal(publicationLabel(record('1mo','2026-03-31T00:00:00Z')).label,'≈ 28/02/26 · 1mo');
 assert.equal(publicationLabel(record('1mo','2024-03-31T00:00:00Z')).label,'≈ 29/02/24 · 1mo');
 assert.equal(publicationLabel(record('1w','2026-12-15T12:30:00Z')).label,'≈ 08/12/26 · 1w');
 assert.equal(publicationLabel({postedAge:'1w',capturedAt:capture}).label,'≈ 23/12/26 · 1w');
 assert.equal(publicationDate(record('1w','unavailable')).timestamp,null);
});
test('newest and oldest sort original publication dates, unknowns always last and ties stable',()=>{
 const r=[record('6mo',capture,'six'),record('',capture,'unknown-b'),record('1w',capture,'week'),record('2mo',capture,'two'),record('4mo',capture,'four'),record('1mo',capture,'one'),record('unknown',capture,'unknown-a'),record('1w','2026-12-15T12:30:00Z','earlier-capture'),record('23/12/26',capture,'exact')];
 assert.deepEqual([...r].sort((a,b)=>comparePublicationDates(a,b,'newest')).map(x=>x.id),['week','exact','earlier-capture','one','two','four','six','unknown-a','unknown-b']);
 assert.deepEqual([...r].sort((a,b)=>comparePublicationDates(a,b,'oldest')).map(x=>x.id),['six','four','two','one','earlier-capture','exact','week','unknown-a','unknown-b']);
 const ties=[record('1mo',capture,'B'),record('1mo',capture,'A')];for(const dir of ['oldest','newest'])assert.deepEqual([...ties].sort((a,b)=>comparePublicationDates(a,b,dir)).map(x=>x.id),['A','B']);
});
