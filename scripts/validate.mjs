import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import '../trade-engine.js';

const html = readFileSync('index.html','utf8');
const js = readFileSync('app.js','utf8');
const css = readFileSync('styles.css','utf8');
const leadApi = readFileSync('functions/api/lead.js','utf8');
const operatorApi = readFileSync('functions/api/operator/leads.js','utf8');
const operatorUpdate = readFileSync('functions/api/operator/leads/[id].js','utf8');
const operatorHtml = readFileSync('operator.html','utf8');
const operatorJs = readFileSync('operator.js','utf8');
const privacyHtml = readFileSync('privacy.html','utf8');
const engine = globalThis.CaseweftTradeEngine;

for (const id of ['menuToggle','tradeFile','fileState','loadSample','runReview','demoError','demoResults','demoEmpty','kpis','signalBars','findingBody','limitations','downloadReport','leadForm','leadSubmit','leadStatus']) {
  assert.ok(html.includes('id="'+id+'"'), 'Missing UI element: '+id);
  assert.ok(js.includes("'"+id+"'") || js.includes('"'+id+'"'), 'Application does not reference UI element: '+id);
}
assert.match(html, /<script src="trade-engine\.js"><\/script>/);
assert.match(html, /<script src="app\.js"><\/script>/);
assert.match(html, /<link rel="stylesheet" href="styles\.css">/);
assert.ok(html.includes('id="demo"') && html.includes('id="platform"') && html.includes('id="trust"'));
assert.ok(html.includes('href="privacy.html"'), 'Public site must link to the privacy notice.');
assert.ok(engine && typeof engine.parseCSV === 'function' && typeof engine.analyse === 'function');
assert.ok(js.includes("fetch('/api/lead'"), 'Enquiry form must submit only to the first-party lead endpoint.');
assert.ok(!/fetch\s*\(\s*(?:file|input|formData|upload)/i.test(js), 'Public demo must not upload customer files.');
assert.ok(leadApi.includes('CASEWEFT_DB') && leadApi.includes('lead_enquiries') && leadApi.includes('consent'));
assert.ok(leadApi.includes('90 * 24 * 60 * 60 * 1000'));
assert.ok(operatorApi.includes('CASEWEFT_OPERATOR_TOKEN') && operatorApi.includes('Not authorised'));
assert.ok(operatorUpdate.includes('CASEWEFT_OPERATOR_TOKEN') && operatorUpdate.includes('operator_audit') && operatorUpdate.includes('onRequestDelete'));
assert.ok(operatorHtml.includes('noindex,nofollow') && operatorHtml.includes('operatorToken'));
assert.ok(operatorJs.includes('data-delete') && operatorJs.includes("method:'DELETE'"));
assert.ok(operatorJs.includes("sessionStorage") === false && operatorJs.includes("localStorage") === false);
assert.ok(!html.includes('operator.html'), 'Operator console must not be linked from the public website.');
assert.ok(privacyHtml.includes('90 days') && privacyHtml.includes('Cloudflare D1'));

const sample = [
  {period:'2026-10',distributor:'A',sku:'X',opening_stock:'10',primary_sales:'8',secondary_sales:'12',closing_stock:'5',scheme_claimed:'120',scheme_approved:'100'},
  {period:'2026-10',distributor:'B',sku:'Y',opening_stock:'5',primary_sales:'3',secondary_sales:'2',closing_stock:'6',scheme_claimed:'50',scheme_approved:'50'},
  {period:'2026-10',distributor:'B',sku:'Y',opening_stock:'5',primary_sales:'3',secondary_sales:'2',closing_stock:'6',scheme_claimed:'50',scheme_approved:'50'}
];
const report = engine.analyse(sample);
assert.equal(report.totals.rows, 3);
assert.ok(report.findings.some(f=>f.code==='STOCK_ROLL_FORWARD'));
assert.ok(report.findings.some(f=>f.code==='SCHEME_CLAIM_EXCEEDS_APPROVAL'));
assert.ok(report.findings.some(f=>f.code==='DUPLICATE_PERIOD_KEY'));
assert.ok(report.findings.every(f=>f.row !== undefined && f.nextAction));
const csv = 'period,distributor,sku,opening_stock,primary_sales,secondary_sales,closing_stock,scheme_claimed,scheme_approved\n2026-10,A,X,10,8,12,5,120,100';
assert.equal(engine.parseCSV(csv).length, 1);
assert.ok(css.includes('.demo-shell') && css.includes('.module-grid') && css.includes('.lead-form'));
console.log('Caseweft engine, private lead intake, operator controls, privacy notice and public demo validation passed.');
