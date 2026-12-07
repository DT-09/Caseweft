import test from 'node:test';
import assert from 'node:assert/strict';
import {parseArCsv,analyseArRows,AR_REQUIRED_FIELDS} from '../functions/lib/ar-recovery-engine.js';
const rows=[
 {_source_row:2,customer:'Northstar Retail',deduction_id:'D-100',deduction_date:'2026-11-02',invoice_number:'INV-10',reason_code:'shortage',deduction_amount:'1250.00',currency:'INR',invoice_amount:'10000',paid_amount:'8750',shipment_reference:'POD-10',po_reference:'PO-10',remittance_reference:'REM-10'},
 {_source_row:3,customer:'Northstar Retail',deduction_id:'D-100',deduction_date:'2026-11-02',invoice_number:'INV-10',reason_code:'pricing',deduction_amount:'300',currency:'INR'}
];
test('AR schema is explicit',()=>assert.deepEqual(AR_REQUIRED_FIELDS,['customer','deduction_id','deduction_date','invoice_number','reason_code','deduction_amount','currency']));
test('CSV parser handles quoted commas and preserves source rows',()=>{const parsed=parseArCsv('customer,deduction_id,deduction_date,invoice_number,reason_code,deduction_amount,currency,notes\nAcme,D1,2026-11-01,I1,shortage,10,INR,"box, damaged"');assert.equal(parsed[0].notes,'box, damaged');assert.equal(parsed[0]._source_row,2);});
test('analysis creates traceable cases and catches duplicate IDs',()=>{const report=analyseArRows(rows);assert.equal(report.totals.cases,2);assert.ok(report.findings.some(f=>f.code==='POSSIBLE_DUPLICATE_DEDUCTION'));assert.ok(report.cases[0].evidenceChecklist.includes('Proof of delivery / signed POD'));assert.equal(report.totals.validAmountByCurrency.INR,1550);});
test('currencies are not combined',()=>{const report=analyseArRows([{...rows[0],currency:'INR'},{...rows[0],_source_row:3,deduction_id:'D2',currency:'USD'}]);assert.deepEqual(Object.keys(report.totals.validAmountByCurrency).sort(),['INR','USD']);});
test('missing required fields are rejected',()=>assert.throws(()=>parseArCsv('customer,deduction_id\nA,D1'),/Missing required columns/));
test('malformed numeric values are flagged, not guessed',()=>{const report=analyseArRows([{...rows[0],deduction_amount:'approx 1k'}]);assert.ok(report.findings.some(f=>f.code==='INVALID_DEDUCTION_AMOUNT'));});
