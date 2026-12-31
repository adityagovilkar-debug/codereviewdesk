'use strict';
/* ======================================================================
   CODE REVIEW DESK — checklist handoff between an ABAP developer and a reviewer.
   One HTML file, no server. Reviews live in a OneDrive-synced Teams folder
   (reviews/*.json, one file per review, updated in place with a clash check),
   or travel as .json files. The team checklist is checklist.json in that folder,
   or the JSON block <script id="crd-template"> above.
   This file is built from src/ with build.py: edit there, not here.
   ====================================================================== */
/* Checklist template: read from the JSON block above. Edit it in the app via "Checklist setup". */
const BUILTIN_TPL = JSON.parse(document.getElementById('crd-template').textContent);
/* Pristine copy of this page, captured before anything renders, for "Download tool with this checklist". */
const BASE_HTML = '<!doctype html>\n' + document.documentElement.outerHTML.replace(/^<html([^>]*?) data-theme="[^"]*"/, '<html$1');
const VER = '3.0.0';
/* Code Review Desk.html?selftest runs every page and a whole review in a sandbox: nothing of yours is read or changed. */
const SELFTEST = /[?&]selftest\b/.test(location.search);
const STATUS = {
  F:  { label: 'Followed',       short: 'Followed',     code: '1-Followed',       pen: 'good', mark: '✔', wiki: '(/)' },
  N:  { label: 'Not followed',   short: 'Not followed', code: '0-Not followed',   pen: 'bad', mark: '✖', wiki: '(x)' },
  NA: { label: 'Not applicable', short: 'N/A',          code: '2-Not applicable', pen: 'ink-3', mark: '–', wiki: '(i)' },
};
/* How serious a finding is. Only "must" holds a change back. */
const SEV = {
  must:   { label: 'Must fix',  pen: 'bad',   hint: 'It cannot go live like this.' },
  should: { label: 'Follow-up', pen: 'watch', hint: 'Worth doing, but it does not hold the change back.' },
  nit:    { label: 'Nit',       pen: 'ink-3', hint: 'A detail or a matter of taste.' },
  good:   { label: 'Well done', pen: 'good',  hint: 'Say it. People repeat what gets noticed.' },
};
const MODULES = ['PA', 'OM', 'PY', 'PT', 'PD', 'PB', 'TM', 'ESS/MSS', 'CATS', 'ECP', 'FI', 'CO', 'MM', 'SD', 'Cross-module'];
const STAGES = {
  draft:     { label: 'Draft',             stamp: 'DRAFT',             pen: 'ink-3' },
  submitted: { label: 'In review',         stamp: 'IN REVIEW',         pen: 'watch' },
  changes:   { label: 'Changes requested', stamp: 'CHANGES REQUESTED', pen: 'bad' },
  approved:  { label: 'Approved',          stamp: 'APPROVED',          pen: 'good' },
  withdrawn: { label: 'Withdrawn',         stamp: 'WITHDRAWN',         pen: 'ink-3' },
};
const VIEW_PEN = { home: 'pen-2', dev: 'pen-6', rev: 'pen-5', report: 'pen-3', checklist: 'pen-4', insights: 'pen-1', team: 'ink-2', handbook: 'pen-3' };
const VIEW_TITLE = { home: 'Reviews', dev: 'Developer', rev: 'Reviewer', report: 'Document', checklist: 'Checklist setup', insights: 'Insights', team: 'Team', handbook: 'Handbook' };
const VIEW_KEYS = ['home', 'dev', 'rev', 'report', 'checklist', 'insights', 'team', 'handbook'];
const DOC_VIEWS = ['dev', 'rev', 'report'];

