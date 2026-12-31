#!/usr/bin/env python3
"""Patch an actual user-supplied DOCX without rebuilding its layout.

Plan contains paragraph index and exact old text spans, and new replacement
text. Unchanged runs, paragraph/table geometry and every non-body ZIP part
remain intact. Run privately; plans and CVs must not enter the source repo.
"""
import argparse, hashlib, json, pathlib, zipfile
from xml.dom import minidom

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
XML = 'http://www.w3.org/XML/1998/namespace'
PART = 'word/document.xml'

def text(n):
    return ''.join(c.data for c in n.childNodes if c.nodeType in (c.TEXT_NODE,c.CDATA_SECTION_NODE))

def settext(n, s):
    while n.firstChild:
        n.removeChild(n.firstChild)
    n.appendChild(n.ownerDocument.createTextNode(s))
    if s != s.strip():
        n.setAttributeNS(XML, 'xml:space', 'preserve')

def spans(p):
    return list(p.getElementsByTagNameNS(W,'t'))

def paragraph_text(p):
    return ''.join(text(t) for t in spans(p))

def replace_span(p, old, new):
    if not old or old == new:
        raise ValueError('An edit needs distinct old and new text')
    if any(c in new for c in '\n\r\t'):
        raise ValueError('Edits cannot introduce paragraph breaks or tabs')
    nodes=spans(p); source=''.join(map(text,nodes))
    if source.count(old)!=1:
        raise ValueError('Exact source span is missing or ambiguous')
    start=source.index(old); stop=start+len(old); pos=0; inserted=False
    for n in nodes:
        s=text(n); end=pos+len(s)
        if pos<stop and end>start:
            before=s[:max(0,start-pos)] if pos<start else ''
            after=s[max(0,stop-pos):] if end>stop else ''
            settext(n,before+(new if not inserted else '')+after); inserted=True
        pos=end
    if paragraph_text(p)!=source[:start]+new+source[stop:]:
        raise ValueError('Text replacement validation failed')

def render_word(source,output,edits):
    if source.resolve()==output.resolve():raise ValueError('Never overwrite original')
    raw=source.read_bytes(); before=hashlib.sha256(raw).hexdigest()
    with zipfile.ZipFile(source) as z:
        doc=minidom.parseString(z.read(PART))
        paragraphs=list(doc.getElementsByTagNameNS(W,'p'))
        for edit in edits:
            i=edit['paragraph']; p=paragraphs[i]
            replace_span(p,edit['old'],edit['new'])
        with zipfile.ZipFile(output,'x') as out:
            for info in z.infolist():
                data=doc.toxml(encoding='UTF-8') if info.filename==PART else z.read(info.filename)
                out.writestr(info,data)
    assert hashlib.sha256(source.read_bytes()).hexdigest()==before
    with zipfile.ZipFile(source) as old,zipfile.ZipFile(output) as new:
        assert old.namelist()==new.namelist()
        assert all(old.read(f)==new.read(f) for f in old.namelist() if f!=PART)
        updated=minidom.parseString(new.read(PART))
        assert len(updated.getElementsByTagNameNS(W,'p'))==len(paragraphs)
    return {'sourceSha256':before,'wordSha256':hashlib.sha256(output.read_bytes()).hexdigest(),'edits':len(edits),'paragraphs':len(paragraphs)}

def main():
    ap=argparse.ArgumentParser();ap.add_argument('source',type=pathlib.Path);ap.add_argument('--inspect',action='store_true');ap.add_argument('--plan',type=pathlib.Path);ap.add_argument('--output',type=pathlib.Path);a=ap.parse_args()
    if a.inspect:
        with zipfile.ZipFile(a.source) as z:
            doc=minidom.parseString(z.read(PART));print(json.dumps([{'paragraph':i,'text':paragraph_text(p)} for i,p in enumerate(doc.getElementsByTagNameNS(W,'p'))],ensure_ascii=False,indent=2))
    else:
        if not a.plan or not a.output:ap.error('Use --plan and --output')
        edits=json.loads(a.plan.read_text())['edits'];print(json.dumps(render_word(a.source,a.output,edits)))
if __name__=='__main__':main()
