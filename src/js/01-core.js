'use strict';
/* ======================================================================
   CODE REVIEW DESK — checklist handoff between an ABAP developer and a reviewer.
   One HTML file, no server. Reviews live in a OneDrive-synced Teams folder
   (reviews/*.json, one file per review, updated in place with a clash check),
   or travel as .json files. The team checklist is checklist.json in that folder,
   or the JSON block <script id="crd-template"> above.
   ====================================================================== */
/* Checklist template: read from the JSON block above. Edit it in the app via "Checklist setup". */
const BUILTIN_TPL = JSON.parse(document.getElementById('crd-template').textContent);
/* Pristine copy of this page, captured before anything renders, for "Download tool with this checklist". */
const BASE_HTML = '<!doctype html>\n' + document.documentElement.outerHTML.replace(/^<html([^>]*?) data-theme="[^"]*"/, '<html$1');
const VER = '2.1.1';
const STATUS = {
  F:  { label: 'Followed',       short: 'Followed',     code: '1-Followed',       pen: 'good', mark: '✔', wiki: '(/)' },
  N:  { label: 'Not followed',   short: 'Not followed', code: '0-Not followed',   pen: 'bad', mark: '✖', wiki: '(x)' },
  NA: { label: 'Not applicable', short: 'N/A',          code: '2-Not applicable', pen: 'ink-3', mark: '–', wiki: '(i)' },
};
const MODULES = ['PA', 'OM', 'PY', 'PT', 'PD', 'PB', 'TM', 'ESS/MSS', 'CATS', 'ECP', 'FI', 'CO', 'MM', 'SD', 'Cross-module'];
const STAGES = {
  draft:     { label: 'Draft',             stamp: 'DRAFT',             pen: 'ink-3' },
  submitted: { label: 'In review',         stamp: 'IN REVIEW',         pen: 'watch' },
  changes:   { label: 'Changes requested', stamp: 'CHANGES REQUESTED', pen: 'bad' },
  approved:  { label: 'Approved',          stamp: 'APPROVED',          pen: 'good' },
  withdrawn: { label: 'Withdrawn',         stamp: 'WITHDRAWN',         pen: 'ink-3' },
};
const VIEW_PEN = { home: 'pen-2', dev: 'pen-6', rev: 'pen-5', report: 'pen-3', checklist: 'pen-4', insights: 'pen-1', team: 'ink-2' };
const VIEW_TITLE = { home: 'Reviews', dev: 'Developer', rev: 'Reviewer', report: 'Document', checklist: 'Checklist setup', insights: 'Insights', team: 'Team' };
const DOC_VIEWS = ['dev', 'rev', 'report'];

