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
