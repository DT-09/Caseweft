import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync('index.html','utf8');
const js=readFileSync('app.js','utf8');
const core=readFileSync('reconciliation-core.js','utf8');
const css=readFileSync('styles.css','utf8');
for (const id of ['invoiceFile','poFile','receiptFile','sampleBtn','runBtn','exportBtn','errorBox','results','metrics','findingRows','emptyState','invoiceState','poState','receiptState']) {
  assert.match(html,new RegExp('id="'+id+'"'),`Missing UI element: ${id}`);
  assert.ok(js.includes("'"+id+"'"),`Application does not reference UI element: ${id}`);
}
assert.match(html,/<script src="reconciliation-core\.js"><\/script>/);
assert.match(html,/<script src="app\.js"><\/script>/);
assert.ok(html.indexOf('reconciliation-core.js') < html.indexOf('app.js'),'Core engine must load before the UI.');
assert.match(html,/<link rel="stylesheet" href="styles\.css">/);
assert.match(html,/sample-invoices\.csv/);
assert.match(html,/sample-purchase-orders\.csv/);
assert.match(html,/sample-receipts\.csv/);
assert.ok(core.includes('function csvParse('));
assert.ok(core.includes('function reconcile('));
assert.ok(core.includes('function nextAction('));
assert.ok(js.includes('recommended_next_check'));
assert.ok(js.includes('CURRENCY_MISSING'));
assert.ok(!js.trim().endsWith('loadSample();'),'Sample data must not silently mix with uploaded customer files.');
assert.ok(!/fetch\s*\(|XMLHttpRequest/.test(js),'Client files must not be transmitted by the demo.');
for (const file of ['sample-invoices.csv','sample-purchase-orders.csv','sample-receipts.csv']) {
  const content=readFileSync(file,'utf8');
  assert.ok(content.split(/\r?\n/).length>1,`Empty sample: ${file}`);
}
assert.ok(css.includes('.workbench'));
console.log('Caseweft static validation passed.');
