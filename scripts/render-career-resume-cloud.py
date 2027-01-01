#!/usr/bin/env python3
"""Offline renderer for the preinstalled LibreOffice on a private cloud worker.
No network, secret, account, or external document service. Original and tailored
DOCX are rendered by the same engine. Caller must visually inspect every page.
"""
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

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def run(args, env, timeout=180):
    return subprocess.run([str(x) for x in args], env=env, text=True,
                          capture_output=True, check=True, timeout=timeout).stdout

def info(pdf, env):
    if not pdf.read_bytes().startswith(b"%PDF-"):
        raise ValueError("Invalid PDF")
    result = run(["pdfinfo", pdf], env)
    pages = int(re.search(r"^Pages:\s+(\d+)", result, re.M).group(1))
    size = re.search(r"^Page size:\s+(.+)", result, re.M).group(1).strip()
    fonts = run(["pdffonts", pdf], env).splitlines()[2:]
    if not fonts:
        raise ValueError("No fonts embedded in PDF")
    for n in range(1,pages+1):
        text = run(["pdftotext","-f",n,"-l",n,pdf,"-"],env)
        if len(text.strip()) < 30:
            raise ValueError("Blank or unexpectedly empty PDF page "+str(n))
    return {"pages":pages,"size":size,"fonts":fonts,"sha256":sha(pdf)}

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
METRIC = re.compile(r"\d|\b(?:zero|hundred|thousand|million|billion|trillion|percent|percentage)\b|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:years?|months?|days?|hours?|minutes?|seconds?|clients?|teams?|users?|projects?|accounts?|applications?|systems?|units?|workloads?|times?|fold|percent)\b", re.I)
def normalize(s):
    return " ".join(unicodedata.normalize("NFKC", s).replace("\u00ad", "").split())
def paragraphs(docx):
    with zipfile.ZipFile(docx) as archive:
        dom = minidom.parseString(archive.read("word/document.xml"))
    def own_paragraph(node):
        p = node.parentNode
        while p is not None and not (p.namespaceURI == W and p.localName == "p"):
            p = p.parentNode
        return p
    values = []
    for p in dom.getElementsByTagNameNS(W, "p"):
        values.append(normalize("".join(
            ("".join(c.data for c in n.childNodes if c.nodeType in (c.TEXT_NODE, c.CDATA_SECTION_NODE)) if n.localName == "t" else " ")
            for n in p.getElementsByTagNameNS(W, "*")
            if n.localName in ("t", "br", "cr", "tab") and own_paragraph(n) is p)))
    return values
def verify_quantified_word(source, word):
    a, b = paragraphs(source), paragraphs(word)
    if len(a) != len(b) or any(x != y for x, y in zip(a,b) if METRIC.search(x) or METRIC.search(y)):
        raise ValueError("Quantified CV facts changed in Word; preserve complete original quantified paragraphs")
    return [x for x in a if METRIC.search(x)]
def verify_pdf_facts(claims, pdf, env):
    # PDF reading order may differ from Word; accept a real extracted text
    # layout only if every full source statement is present once per occurrence.
    for mode in ([], ["-layout"], ["-raw"]):
        extracted = run(["pdftotext", *mode, pdf, "-"], env)
        # Preserve existing hard hyphens across physical PDF line breaks.
        joined = re.sub(r'(?<=\w)-[ \t]*\r?\n[ \t]*(?=\w)', '-', extracted)
        for candidate in (extracted, joined):
            remaining = normalize(candidate)
            for claim in claims:
                i = remaining.find(claim)
                if i < 0:
                    break
                remaining = remaining[:i] + " " + remaining[i+len(claim):]
            else:
                return len(claims)
    raise ValueError("Quantified CV facts cannot be verified in the actual PDF text; inspect and repair layout/content before publication")

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--source",required=True,type=Path)
    parser.add_argument("--word",required=True,type=Path)
    parser.add_argument("--source-sha256",required=True)
    parser.add_argument("--word-sha256",required=True)
    parser.add_argument("--output-dir",required=True,type=Path)
    parser.add_argument("--allow-page-count-change",action="store_true")
    args=parser.parse_args()
    os.umask(0o077)
    source,word=args.source.resolve(strict=True),args.word.resolve(strict=True)
    if source==word or sha(source)!=args.source_sha256 or sha(word)!=args.word_sha256:
        raise ValueError("Original or tailored Word file hash differs")
    out=args.output_dir.resolve()
    if out.exists():
        raise ValueError("Choose a new private output directory")
    out.mkdir(mode=0o700,parents=True)
    renderer=shutil.which("soffice")
    if not renderer:
        raise RuntimeError("Local LibreOffice renderer unavailable")
    claims=verify_quantified_word(source,word)
    results={}
    with tempfile.TemporaryDirectory(prefix="lo-",dir=out) as tmp:
        scratch=Path(tmp)
        env={**os.environ,"TMPDIR":str(scratch),"XDG_CACHE_HOME":str(scratch/"cache"),
             "XDG_CONFIG_HOME":str(scratch/"config"),"XDG_DATA_HOME":str(scratch/"data")}
        for label,doc in (("original",source),("tailored",word)):
            directory=out/label
            directory.mkdir(mode=0o700)
            profile=scratch/("profile-"+label)
            args_lo=[renderer,"-env:UserInstallation="+profile.as_uri(),
                     "--headless","--nologo","--nofirststartwizard","--convert-to",
                     "pdf:writer_pdf_Export","--outdir",directory,doc]
            run(args_lo,env)
            pdf=directory/(doc.stem+".pdf")
            results[label]=info(pdf,env)
            results[label]["quantifiedParagraphsVerified"]=verify_pdf_facts(claims,pdf,env)
            run(["pdftoppm","-r","112","-png",pdf,directory/"page"],env)
            results[label]["file"]=str(pdf)
        original,tailored=results["original"],results["tailored"]
        if original["size"]!=tailored["size"]:
            raise ValueError("Rendered page size changed")
        if original["pages"]!=tailored["pages"] and not args.allow_page_count_change:
            raise ValueError("Page count changed; inspect both renderings before accepting reflow")
        if sha(source)!=args.source_sha256 or sha(word)!=args.word_sha256:
            raise ValueError("Source changed during rendering")
        results["reviewRequired"]="Inspect every original and tailored PNG. Verify fonts, spacing, tables, page breaks and content. Never publish unreviewed PDFs."
        print(json.dumps(results,ensure_ascii=False))
if __name__=="__main__":
    main()
