import {PRIVATE_CSS,PRIVATE_THEME_BUTTON,PRIVATE_MOBILE_THEME_BUTTON,PRIVATE_THEME_JS} from '../../packages/ui/private-shell.mjs';
import {CARD_CSS} from '../../packages/ui/private-cards.mjs';
import {UNIFIED_SEARCH_CSS} from '../../packages/ui/unified-search.mjs';
export const BASE='/tools/notes';
const html='<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>My Notes · Varun Goel</title><link rel="stylesheet" href="/tools/notes/app.css"><script defer src="/tools/notes/app.js"></script></head><body>'+
'<a class="skip" href="#search">Skip to notes search</a><header class="notes-header"><div class="brand"><a href="/tools" class="back-link">‹ Tools</a><h1>My Notes</h1></div><div class="header-actions"><button id="export" type="button" disabled>Export</button><button id="new" type="button" class="primary" disabled>＋ <span>New note</span></button>'+PRIVATE_THEME_BUTTON+'</div></header>'+
'<main class="workspace" id="workspace" data-mobile="list"><aside class="sidebar" aria-label="Notes library"><div class="sidebar-top"><div class="gallery-heading"><p class="muted">Your workspace</p><h1>My Notes</h1><p class="muted">Your searchable Markdown knowledge base.</p></div><div class="gallery-searchbar"><div id="unified-search" class="unified-search"><div class="search"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4" stroke-linecap="round"/></svg><div id="search-chips" class="search-chips" aria-label="Selected tag filters" hidden></div><label class="sr" for="search">Search notes, tags or links</label><input id="search" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="search-suggestions" placeholder="Search notes, tags or links" autocomplete="off" maxlength="128"><button id="clear" type="button" disabled aria-label="Clear search and filters"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button><kbd aria-hidden="true">⌘K</kbd></div><div id="search-popover" class="search-popover" hidden><div id="search-suggestions" role="listbox" aria-label="Search suggestions"></div><div class="search-page-controls" data-search-pages hidden><button type="button" data-prev>Previous</button><span></span><button type="button" data-next>Next</button></div><div class="search-popover-hint" data-search-hint></div></div></div>'+
'<div class="filters" role="group" aria-label="Note status"><button data-filter="all" aria-pressed="true">All notes</button><button data-filter="pinned" aria-pressed="false">Pinned</button><button data-filter="trash" aria-pressed="false">Trash</button></div></div>'+
'<div id="gallery-message" class="message gallery-message" role="status" aria-live="polite"></div><div class="list-controls"><span id="count" class="muted" role="status">Loading notes…</span><button id="select" type="button" disabled>Select</button></div></div><div id="note-list" class="note-list" aria-busy="true"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div><button id="more" hidden>Show more notes</button><div id="selection-actions" hidden><button id="select-all">Select all results</button><button id="copy-selected">Copy for AI</button><button id="export-selected">Markdown</button></div></aside>'+
'<section class="detail" aria-label="Selected note"><div class="detail-toolbar"><button id="mobile-back" class="mobile-back">‹ Notes</button><div class="detail-actions"><button id="edit" class="icon-action" type="button" aria-label="Edit note" title="Edit note" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5 5 5M4 20l4.7-1 12-12a1.6 1.6 0 0 0 0-2.2l-1.4-1.4a1.6 1.6 0 0 0-2.2 0l-12 12L4 20Z"/></svg></button><button id="copy" class="icon-action" type="button" aria-label="Copy for AI" title="Copy for AI" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="7" width="12" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/></svg></button><details id="note-more" hidden><summary aria-label="More note actions">···</summary><div class="more-menu"><button id="pin" hidden>Pin</button><button id="trash" hidden>Move to Trash</button><button id="restore" hidden>Restore</button></div></details></div><div id="editor-actions" class="detail-actions" hidden><button id="cancel" type="button">Cancel</button><button id="save" form="editor" type="submit" class="primary">Save note</button></div>'+PRIVATE_MOBILE_THEME_BUTTON+'</div><div id="message" role="status" aria-live="polite" class="message"></div>'+
'<article id="note" class="note-content" hidden><h2 id="title"></h2><p id="updated" class="muted"></p><div id="note-tags" class="tags"></div><p id="description" class="description"></p><div class="prose" id="body"></div><section id="references" hidden><h3>References</h3><ul id="links"></ul></section><div class="note-footer"><button id="markdown">↓ Markdown</button><button id="share" type="button" aria-haspopup="dialog">Share <span aria-hidden="true">↗</span></button></div></article>'+
'<div id="empty-note" class="empty-note"><h2>My Notes</h2><p class="muted">Your personal engineering knowledge base.</p></div>'+
'<form id="editor" class="editor" hidden><h2 id="editor-heading">New note</h2><label for="note-title">Title</label><input id="note-title" required maxlength="180" placeholder="Give your note a title"><label for="note-description">Description</label><textarea id="note-description" rows="2" maxlength="500" placeholder="A short searchable summary"></textarea><label for="note-tags-input">Tags</label><input id="note-tags-input" placeholder="CSS, Animation, Accessibility" maxlength="1200" list="existing-tags"><datalist id="existing-tags"></datalist><div class="editor-label"><label for="note-body">Markdown content</label><div role="group" aria-label="Markdown mode"><button id="mode-write" type="button" aria-pressed="true">Write</button><button id="mode-preview" type="button" aria-pressed="false">Preview</button></div></div><textarea id="note-body" rows="12" maxlength="32768" placeholder="Write a note, paste a code snippet, or add a checklist…"></textarea><div id="editor-preview" class="prose preview" hidden></div><div class="editor-label"><h3>Reference links</h3><button id="add-link" type="button">＋ Add link</button></div><p class="muted reference-hint">Use the link icon to insert a reference into your Markdown.</p><div id="link-fields"></div><label class="pin-field"><input id="note-pinned" type="checkbox"> Pin this note</label></form></section></main>'+
'<dialog id="export-dialog" aria-labelledby="export-title"><h2 id="export-title">Export your notes</h2><p class="muted">Portable files, readable by your preferred AI.</p><button id="export-md">Markdown context pack</button><button id="export-json">Complete JSON backup</button><button id="import-json">Import JSON backup</button><input type="file" accept="application/json,.json" id="import-file" hidden><button id="close-export">Cancel</button></dialog><dialog id="trash-dialog" aria-labelledby="trash-title"><h2 id="trash-title">Move this note to Trash?</h2><p class="muted">You can restore it later. Any public link will be revoked.</p><div class="dialog-actions"><button id="cancel-trash">Cancel</button><button id="confirm-trash" class="danger">Move to Trash</button></div></dialog><dialog id="import-dialog" aria-labelledby="import-title"><h2 id="import-title">Import notes?</h2><p id="import-summary" class="muted"></p><div class="dialog-actions"><button id="cancel-import">Cancel</button><button id="confirm-import" class="primary">Import missing notes</button></div></dialog><dialog id="share-dialog" aria-labelledby="share-title"><h2 id="share-title">Share note</h2><p class="muted">Choose how others can read this note in Markdown.</p><div class="share-choices"><button id="private-link" type="button"><strong>Private link</strong><span>Requires your login.</span></button><button id="public-link" type="button" disabled><strong>Public link</strong><span>Anyone with the link can read the latest version.</span></button></div><p id="share-state" class="muted" role="status" aria-live="polite"></p><div id="share-copy-field" hidden><label for="share-url">Read-only Markdown URL</label><input id="share-url" readonly spellcheck="false" autocomplete="off" type="text"><button id="copy-share-again" type="button">Copy link</button></div><div class="dialog-actions"><button id="revoke-share" class="danger" type="button" hidden>Revoke public link</button><button id="close-share" type="button">Done</button></div></dialog></body></html>';
export function renderPage(){return html}
export const CSS=PRIVATE_CSS+CARD_CSS+String.raw`
[hidden]{display:none!important}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
.notes-header{min-height:72px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px clamp(16px,3vw,42px);max-width:1680px;margin:auto}
.brand,.header-actions,.detail-actions,.detail-toolbar,.filters,.editor-label,.editor-footer,.dialog-actions,.note-footer,.list-controls{display:flex;align-items:center;gap:8px}
.brand{gap:20px;min-width:0}
.brand h1{font-size:clamp(21px,2.4vw,27px);white-space:nowrap;letter-spacing:-.035em}
.back-link{font-weight:600;color:var(--secondary);white-space:nowrap;padding:8px 0}
.header-actions{flex:none}
.primary{background:var(--green);color:#fff;font-weight:650}
.primary:hover:not(:disabled){background:var(--focus)}
:root[data-theme=dark] .primary{background:#a1b9ff;color:#131722}
:root[data-theme=dark] .primary:hover:not(:disabled){background:#bfd0ff}
.workspace{display:grid;grid-template-columns:minmax(240px,340px) minmax(0,1fr);max-width:1680px;padding:0;margin:0 auto;min-height:calc(100svh - 72px);align-items:start}
.sidebar{min-width:0;min-height:calc(100svh - 72px);position:sticky;top:0;max-height:calc(100svh - 72px);display:flex;flex-direction:column;padding:12px clamp(15px,2vw,25px) 24px clamp(16px,3vw,42px);border-right:1px solid var(--line);overflow:auto;scrollbar-gutter:stable}
.sidebar-top{min-width:0;flex:none}
.search{min-height:44px;background:var(--surface);border-radius:var(--radius);display:flex;align-items:center;padding:4px 9px;gap:7px;color:var(--secondary)}
.search:focus-within{background:var(--hover)}
.search:has(input:focus-visible){outline:2px solid var(--focus);outline-offset:2px}
.search input{flex:1;min-width:0;outline:none;background:transparent;padding:7px 0;border:0}
.search input:focus{outline:none}
.search input::-webkit-search-cancel-button{display:none}
.search svg{flex:none}
.search #clear{width:32px;height:32px;min-height:32px;padding:0;font-size:21px;display:grid;place-items:center;line-height:1}
.search #clear:disabled{visibility:hidden}
.search kbd{font:inherit;font-size:12px;white-space:nowrap}
.filters{padding:12px 0 8px;gap:3px;flex-wrap:wrap}
.filters button{min-height:34px;font-size:13px;padding:5px 10px;white-space:nowrap}
.filters [aria-pressed=true]{background:var(--hover);font-weight:650;color:var(--ink)}
.tags{display:flex;gap:5px;flex-wrap:wrap;min-width:0}
.tag{display:inline-flex;align-items:center;max-width:100%;overflow-wrap:anywhere;white-space:normal}
.tag{background:var(--surface);border-radius:7px;padding:3px 8px;font-size:12px;color:var(--secondary)}
.list-controls{justify-content:space-between;height:42px}
.list-controls button{min-height:34px;font-size:13px}
.note-list{display:grid;gap:4px;min-width:0}
.note-row{display:flex;align-items:center;gap:6px;min-width:0;border-radius:var(--radius)}
.note-row+.note-row{border-top:1px solid transparent}
.note-row[data-selected=true]{background:var(--hover);border-color:transparent}
.note-row button{display:block;text-align:left;min-width:0;width:100%;padding:13px 12px;position:relative;color:var(--ink);border-radius:var(--radius);min-height:100px;overflow:hidden}
.note-row button:hover{background:var(--hover)}
.note-row button strong{display:block;font-size:15px;font-weight:650;line-height:1.35;overflow-wrap:anywhere}
.note-row .excerpt{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:3px 0 7px;font-size:13px;color:var(--secondary);line-height:1.4}
.row-meta{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;color:var(--secondary)}
.row-meta .tags{flex-wrap:nowrap;overflow:hidden}
.row-meta .tag{max-width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row-meta time{white-space:nowrap;flex:none}
.note-row input[type=checkbox]{flex:none;margin-left:10px;accent-color:var(--green);width:18px;height:18px}
.skeleton{height:100px;background:var(--surface);border-radius:var(--radius);margin:2px 0;opacity:.65}
.detail{min-width:0;padding:12px clamp(20px,4vw,70px) 36px;min-height:calc(100svh - 72px)}
.detail-toolbar{min-height:44px;justify-content:flex-end;gap:8px;flex-wrap:wrap;position:sticky;top:0;z-index:3;background:var(--base)}
.detail-actions{justify-content:flex-end;flex-wrap:wrap}
.detail-actions button{white-space:nowrap;font-size:13px;font-weight:600;min-height:40px;padding:7px 10px}
.detail-actions details{position:relative}
.detail-actions summary{display:grid;place-items:center;list-style:none;min-width:40px;min-height:40px;cursor:pointer;border-radius:var(--radius);font-size:24px;line-height:1}
.detail-actions summary::-webkit-details-marker{display:none}
.detail-actions summary:hover,.detail-actions details[open] summary{background:var(--hover)}
.more-menu{position:absolute;right:0;top:calc(100% + 5px);background:var(--base);border:1px solid var(--line);border-radius:var(--radius);padding:5px;min-width:160px;z-index:4}
.more-menu button{width:100%;text-align:left}
.detail-actions .icon-action{display:grid;place-items:center;width:44px;min-width:44px;height:44px;min-height:44px;padding:0;color:var(--secondary)}.icon-action svg{width:21px;height:21px;pointer-events:none}.mobile-theme{display:none!important}.mobile-back{display:none}
.message{color:var(--secondary);min-height:26px;font-size:13px;overflow-wrap:anywhere}
.message[data-error=true]{color:var(--bad)}
.note-content,.editor{max-width:860px;margin:auto}
.note-content h2,.editor h2{font-size:clamp(27px,4vw,42px);letter-spacing:-.04em;line-height:1.12;overflow-wrap:anywhere;margin-bottom:8px}
.note-content #updated{margin:4px 0 14px}
.note-content #note-tags{margin-bottom:24px}
.description{font-size:16px;color:var(--secondary);line-height:1.55;margin:0 0 24px;overflow-wrap:anywhere}
.description:empty{display:none}
.prose{font-size:16px;line-height:1.65;overflow-wrap:anywhere;min-width:0}
.prose p,.prose ul,.prose ol,.prose blockquote{margin:0 0 16px}
.prose h1,.prose h2,.prose h3,.prose h4,.prose h5,.prose h6{font-size:clamp(18px,2.3vw,25px);line-height:1.25;letter-spacing:-.025em;font-weight:650;margin:20px 0 10px}
.prose h3,.prose h4,.prose h5,.prose h6{font-size:18px}
.prose ul,.prose ol{padding-left:25px}
.prose a,#references a{color:var(--focus);text-decoration:underline;text-underline-offset:3px;overflow-wrap:anywhere}
.prose pre{margin:14px 0;padding:14px;background:var(--surface);border-radius:var(--radius);overflow:auto;max-width:100%;font-size:13px;white-space:pre;tab-size:2}
.prose code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.88em}
.prose :not(pre)>code{background:var(--surface);padding:2px 4px;border-radius:4px;overflow-wrap:anywhere}
.prose blockquote{padding:4px 12px;border-inline-start:2px solid var(--line);color:var(--secondary)}
.prose table{display:block;overflow:auto;max-width:100%;border-collapse:collapse}
.prose td,.prose th{padding:7px 12px;text-align:left;border-bottom:1px solid var(--line)}
#references{margin-top:38px}
h3{font-size:17px;font-weight:650;margin:0 0 10px}
#references ul{list-style:none;margin:0;padding:0}
#references li{margin:7px 0}
.note-footer{margin-top:32px;border-top:1px solid var(--line);padding-top:14px;gap:8px;flex-wrap:wrap}
.note-footer button{font-weight:600}
.empty-note{padding:42px 0;color:var(--secondary);text-align:center}
.empty-note h2{font-size:22px;color:var(--ink);margin-bottom:8px}
.editor{display:grid;gap:9px}
.editor label{font-size:13px;font-weight:650;color:var(--secondary)}
input,textarea{font:inherit;color:var(--ink);background:var(--surface);border:0;border-radius:var(--radius);padding:11px 13px;min-width:0;max-width:100%}
input:focus,textarea:focus{background:var(--hover)}
input:focus-visible,textarea:focus-visible{outline:2px solid var(--focus);outline-offset:2px}
input::placeholder,textarea::placeholder{color:var(--secondary)}
textarea{resize:vertical;line-height:1.55;width:100%}
.editor #note-body{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;min-height:240px}
.editor-label{justify-content:space-between;gap:6px;margin-top:10px}
.editor-label h3{margin:0}
.editor-label button{font-size:13px;min-height:34px;padding:5px 10px}
.editor-label [aria-pressed=true]{background:var(--surface)}
.preview{min-height:240px;padding:14px;background:var(--surface);border-radius:var(--radius)}
.link-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 44px 44px;gap:8px;margin-bottom:8px}
.link-row button{padding:0;font-size:21px;line-height:1}
.pin-field{display:flex;align-items:center;gap:9px;min-height:40px}
.pin-field input{width:18px;height:18px;accent-color:var(--green)}
.editor-footer{justify-content:flex-end;margin:10px 0;flex-wrap:wrap}
.editor-footer button{min-width:90px}
.danger{color:var(--bad);font-weight:650}
#selection-actions{display:flex;gap:3px;flex-wrap:wrap;position:sticky;bottom:0;background:var(--base);padding:5px 0}
#selection-actions button{font-size:12px;padding:6px;min-height:38px}
mark{background:var(--hover);color:var(--focus);font-weight:650;border-radius:3px}
dialog{background:var(--base);color:var(--ink);border:1px solid var(--line);border-radius:16px;padding:24px;width:min(92vw,410px);max-height:85svh}
dialog::backdrop{background:rgba(0,0,0,.35)}
dialog h2{font-size:22px;margin-bottom:5px}
#share-dialog{width:min(92vw,440px);overflow:auto}
.share-choices{display:grid;gap:4px;margin:12px 0}
.share-choices button{display:grid;gap:3px;text-align:left;padding:12px;border-radius:var(--radius);min-height:64px;background:transparent}
.share-choices button:hover:not(:disabled){background:var(--hover)}
.share-choices strong{font-weight:650;font-size:15px}.share-choices span,#share-state,#share-copy-field label{font-size:13px;color:var(--secondary);line-height:1.45}
#share-state[data-error=true]{color:var(--bad)}
#share-copy-field{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin:0 0 12px;align-items:center}
#share-copy-field label{grid-column:1/-1}
#share-url{width:100%;font-size:16px}
#share-dialog .dialog-actions button{min-height:44px}

dialog p{margin-bottom:12px}
#export-dialog button{display:block;width:100%;text-align:left}
#export-dialog button:last-child{text-align:center;color:var(--secondary)}
.dialog-actions{justify-content:flex-end;flex-wrap:wrap}
#more{font-size:13px;margin-top:6px}
@media(prefers-reduced-motion:no-preference){button,.note-row,.search{transition:background-color 140ms ease,color 140ms ease}
}
@media(max-width:850px){.workspace{grid-template-columns:minmax(200px,285px) minmax(0,1fr)}
.detail{padding-inline:24px}
.sidebar{padding-inline:16px}
.search kbd{display:none}
}
@media(max-width:640px){body.note-open .notes-header{display:none}
.notes-header{min-height:64px;padding:10px 14px;gap:4px}
.brand{gap:10px}
.brand h1{font-size:21px}
.header-actions{gap:2px}
.header-actions button{font-size:12px;padding:7px 8px;min-height:44px}
.back-link{font-size:13px}
.workspace{display:block;min-height:calc(100svh - 64px)}
.sidebar{position:static;min-height:0;max-height:none;border:0;padding:12px 14px 25px;overflow:visible;scrollbar-gutter:auto}
.sidebar .filters button{min-height:40px}
.detail{padding:7px 18px 30px;min-height:0}
.workspace[data-mobile=list] .detail,.workspace[data-mobile=detail] .sidebar{display:none}
.workspace[data-mobile=detail] .notes-header{display:none}
.detail-toolbar{justify-content:space-between;align-items:center;flex-wrap:nowrap;gap:4px}.detail-toolbar .detail-actions{margin-left:auto;gap:0}.detail-toolbar .detail-actions summary{min-height:44px;min-width:44px}
.mobile-theme{display:grid!important}.mobile-back{display:inline-flex;min-height:44px;padding:6px 4px;color:var(--secondary);font-weight:600}
.detail-actions{gap:2px}
.detail-actions button{min-height:44px;font-size:12px;padding:6px}
.detail-actions #pin,.detail-actions #trash,.detail-actions #restore{font-size:13px}
.note-content h2,.editor h2{font-size:31px}
.note-row button{min-height:100px}
.link-row{grid-template-columns:minmax(0,1fr) 44px}
.link-row input:first-child{grid-column:1}
.link-row input:nth-child(2){grid-row:2;grid-column:1}
.link-row .insert-reference{grid-row:1;grid-column:2}.link-row button:not(.insert-reference){grid-row:2;grid-column:2}
.prose{font-size:16px}
.note-footer button{min-height:44px}
.list-controls{height:44px}
.editor input,.editor textarea,.search input{font-size:16px}
}
@media(max-width:360px){.header-actions button{padding-inline:5px}
.brand{gap:6px}
.brand h1{font-size:19px}
.header-actions #new span{font-size:11px}
.detail-actions button{padding-inline:4px}
.detail{padding-inline:12px}
}
/* Gallery is the default; the full-width reader/editor is an intentional
   separate view at every breakpoint. Keep the search state when returning. */
.notes-header{max-width:1280px;padding-inline:clamp(16px,4vw,48px)}
.workspace{display:block;max-width:1280px;min-height:calc(100svh - 72px);padding:0 clamp(16px,4vw,48px) 40px}
.workspace[data-mobile=list] .detail,.workspace[data-mobile=detail] .sidebar{display:none!important}
.sidebar{position:static;max-height:none;min-height:0;border:0;padding:clamp(12px,3vw,32px) 0 20px;overflow:visible;scrollbar-gutter:auto}
.gallery-heading{margin:0 0 26px}.gallery-heading h1{font-size:clamp(32px,4vw,44px);line-height:1.2;letter-spacing:-.045em;margin:5px 0 7px}.gallery-heading .muted:last-child{font-size:15px}
body:not(.note-open) .notes-header .brand h1{display:none}.gallery-searchbar{display:flex;align-items:center;flex-wrap:wrap;gap:12px}.gallery-searchbar .unified-search{flex:1 1 380px}.gallery-searchbar .filters{padding:0;flex:none}.sidebar-top .search{min-height:52px;max-width:100%;padding-inline:14px}.search kbd{display:block}.filters{padding:12px 0 8px}
.gallery-message:empty{display:none}.gallery-message{padding-top:8px;min-height:24px}
.note-list{grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--card-gap);align-items:stretch}
.note-row{display:flex;flex-direction:column;align-items:stretch;gap:0;border-radius:var(--card-radius);min-height:206px;border:1px solid var(--card-edge)}
.note-row+.note-row{border-top:1px solid var(--card-edge)}.note-row[data-selected=true]{background:var(--card-surface);border-color:var(--card-edge)}.note-row:hover[data-selected=true]{background:var(--card-hover);border-color:color-mix(in srgb,var(--card-accent) 35%,var(--card-edge))}
.note-row>.note-card-top{display:flex;justify-content:space-between;align-items:center;padding:12px 14px 0;gap:6px;min-height:52px}
.note-card-top .card-glyph{width:28px;height:28px}.note-card-actions{display:flex;align-items:center;gap:2px}
.note-row .note-card-actions button{display:grid;place-items:center;width:44px;height:44px;min-height:44px;padding:0;color:var(--secondary);background:transparent}
.note-row .note-card-actions button:hover{background:var(--hover)}.note-card-actions svg{width:19px;height:19px;pointer-events:none}
.note-row>.card-open{display:flex;flex:1;flex-direction:column;align-items:stretch;padding:0 17px 16px;min-height:0;overflow:visible;background:transparent!important;gap:8px;border-radius:var(--card-radius)}
.note-row .card-open strong{font-size:17px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.note-row .card-open .excerpt{margin:0;font-size:14px;min-height:40px}
.note-row .row-meta{margin-top:auto;font-size:12px;gap:8px}
.note-row .row-meta .tags{flex-wrap:nowrap;overflow:hidden}
.note-row .row-meta .tag{background:color-mix(in srgb,var(--card-accent) 11%,var(--surface));color:var(--ink);font-size:11px}
.note-row .card-footer{display:flex;align-items:center;justify-content:space-between;color:var(--secondary);font-size:12px;gap:8px;margin-top:4px}
.note-row .card-footer time{white-space:nowrap}.note-row .card-footer span{white-space:nowrap}
.note-row input[type=checkbox]{margin:0;flex:none}.note-row:has(input:checked){border-color:var(--card-accent)}
.note-row:focus-within{border-color:color-mix(in srgb,var(--card-accent) 40%,var(--card-edge))}
.note-list>.muted,.note-list>button{grid-column:1/-1}.skeleton{height:206px;border-radius:var(--card-radius)}
.detail{padding:12px 0 36px;min-height:0}.detail-toolbar{justify-content:space-between}.detail-toolbar .detail-actions{margin-left:auto}.mobile-back{display:inline-flex;color:var(--secondary);font-weight:600;min-height:44px}
@media(max-width:980px){.note-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:620px){.gallery-searchbar{gap:8px}.gallery-searchbar .unified-search{flex-basis:100%}.note-list{grid-template-columns:minmax(0,1fr)}.note-row{min-height:190px}.workspace{padding-inline:16px}.gallery-heading{margin-bottom:20px}.search kbd{display:none}.note-row>.card-open{padding-bottom:14px}.sidebar{padding-top:10px}.detail{padding-top:0}}


/* A focused reader/editor never shows the gallery's competing header. */
body.note-open .notes-header{display:none}
body.note-open .workspace{min-height:100svh}
body.note-open .detail-toolbar{min-height:64px;padding-block:8px;flex-wrap:nowrap}
body.note-open .detail-toolbar .mobile-theme{display:grid!important;flex:none}
body.note-open .detail-toolbar>.detail-actions:has(> #edit[hidden]):has(> #copy[hidden]):has(> #note-more[hidden]){display:none}
.reference-hint{margin-top:-6px}
.link-row button{display:grid;place-items:center;min-width:44px;min-height:44px;color:var(--secondary)}
.link-row .insert-reference svg{width:19px;height:19px;pointer-events:none}
@media(max-width:640px){body.note-open .detail-toolbar{min-height:56px;gap:4px;padding-block:6px}.detail-toolbar .mobile-back{flex:none}}
`+UNIFIED_SEARCH_CSS;
export const THEME=PRIVATE_THEME_JS;
