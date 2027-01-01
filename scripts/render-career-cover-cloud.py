#!/usr/bin/env python3
"""Private offline cover-letter rendering from the exact generated Word source.
No network, external model, external converter or Mac dependency."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unicodedata
import zipfile
from xml.dom import minidom

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def norm(text):
    return ' '.join(unicodedata.normalize('NFKC', text).replace('\u00ad','').split())
def run(args, env, timeout=180):
    return subprocess.run([str(x) for x in args], env=env, check=True,
                          text=True, capture_output=True, timeout=timeout).stdout
def word_paragraphs(path):
    with zipfile.ZipFile(path) as z:
        dom = minidom.parseString(z.read('word/document.xml'))
    def own(t):
        p=t.parentNode
        while p and not(p.namespaceURI==W and p.localName=='p'):
            p=p.parentNode
        return p
    return [v for p in dom.getElementsByTagNameNS(W,'p')
            if (v:=norm(''.join((''.join(c.data for c in t.childNodes if c.nodeType in (c.TEXT_NODE,c.CDATA_SECTION_NODE))
                                 if t.localName=='t' else ' ')
                                for t in p.getElementsByTagNameNS(W,'*') if t.localName in ('t','tab','br','cr') and own(t) is p)))]
def verify_text(paragraphs,pdf,env):
    for mode in ([],['-layout'],['-raw']):
        extracted=run(['pdftotext',*mode,pdf,'-'],env)
        # PDF text extraction can split an existing hard hyphen at a physical
        # line break. Preserve the hyphen; never remove or insert a character.
        joined=re.sub(r'(?<=\w)-[ \t]*\r?\n[ \t]*(?=\w)', '-', extracted)
        for candidate in (extracted,joined):
            remaining=norm(candidate)
            for para in paragraphs:
                i=remaining.find(para)
                if i<0:break
                remaining=remaining[:i]+' '+remaining[i+len(para):]
            else:return len(paragraphs)
    raise ValueError('PDF does not preserve every complete cover letter paragraph')
def main():
    arg=argparse.ArgumentParser()
    arg.add_argument('--source',type=Path,required=True)
    arg.add_argument('--source-sha256',required=True)
    arg.add_argument('--output-dir',type=Path,required=True)
    opt=arg.parse_args();os.umask(0o077)
    source=opt.source.resolve(strict=True)
    if sha(source)!=opt.source_sha256:raise ValueError('Cover Word source hash changed')
    paragraphs=word_paragraphs(source)
    if not paragraphs or any(re.search(r'\{\{[^{}]+\}\}',p) for p in paragraphs):raise ValueError('Template is incomplete')
    target=opt.output_dir.resolve()
    if target.exists():raise ValueError('Choose a new private output directory')
    target.mkdir(mode=0o700,parents=True)
    renderer=shutil.which('soffice')
    if not renderer:raise RuntimeError('Private cloud renderer is unavailable')
    with tempfile.TemporaryDirectory(prefix='cover-',dir=target) as t:
        temp=Path(t);env={**os.environ,'TMPDIR':str(temp),'XDG_CACHE_HOME':str(temp/'cache'),'XDG_CONFIG_HOME':str(temp/'config'),'XDG_DATA_HOME':str(temp/'data')}
        run([renderer,'-env:UserInstallation='+(temp/'lo').as_uri(),'--headless','--nologo','--nofirststartwizard','--convert-to','pdf:writer_pdf_Export','--outdir',target,source],env)
        pdf=target/(source.stem+'.pdf')
        if not pdf.read_bytes().startswith(b'%PDF-'):raise ValueError('Invalid PDF')
        info=run(['pdfinfo',pdf],env);pages=int(re.search(r'^Pages:\s+(\d+)',info,re.M).group(1))
        size=re.search(r'^Page size:\s+(.+)',info,re.M).group(1)
        if not 1<=pages<=4:raise ValueError('Cover letter page count requires review')
        count=verify_text(paragraphs,pdf,env)
        fonts=run(['pdffonts',pdf],env).splitlines()[2:]
        if not fonts:raise ValueError('PDF fonts unavailable')
        run(['pdftoppm','-r','112','-png',pdf,target/'page'],env)
        if sha(source)!=opt.source_sha256:raise ValueError('Source changed during rendering')
        print(json.dumps({'sourceHash':sha(source),'pdfHash':sha(pdf),'pdf':str(pdf),'pages':pages,'size':size,'paragraphsVerified':count,'fonts':fonts,'reviewRequired':'Visually inspect every rendered page before publishing; do not truncate claims or silently alter letter.'}))
if __name__=='__main__':main()
