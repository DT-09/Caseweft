import test from 'node:test';
import assert from 'node:assert/strict';
import {parseArCsv,analyseArRows} from '../functions/lib/ar-recovery-engine.js';

const base=(overrides={})=>({_source_row:2,customer:'Retailer A',deduction_id:'D-001',deduction_date:'2026-11-01',invoice_number:'INV-1',reason_code:'shortage',deduction_amount:'20.00',currency:'INR',invoice_amount:'100.00',paid_amount:'80.00',remittance_reference:'REM-1',shipment_reference:'POD-1',...overrides});

test('CSV parser preserves quoted commas and escaped quotes',()=>{
 const csv=`customer,deduction_id,deduction_date,invoice_number,reason_code,deduction_amount,currency,notes
"Retailer, A",D1,2026-11-01,I1,shortage,10,INR,"said ""short"" "`;
 const rows=parseArCsv(csv);
 assert.equal(rows[0].customer,'Retailer, A');
 assert.equal(rows[0].notes,'said "short" ');
});

test('invoice reconciliation balances deductions against invoice less paid amount',()=>{
 const report=analyseArRows([base(),base({_source_row:3,deduction_id:'D-002',deduction_amount:'10.00'})].map(r=>({...r,invoice_amount:'100.00',paid_amount:'70.00'})));
 assert.equal(report.reconciliation[0].status,'balanced_to_supplied_values');
 assert.equal(report.reconciliation[0].deductionsOnInvoice,30);
 assert.equal(report.totals.invoiceBalanceExceptions,0);
});

test('invoice reconciliation flags deductions exceeding the implied unpaid balance',()=>{
 const report=analyseArRows([base({deduction_amount:'35.00'})]);
 assert.equal(report.reconciliation[0].status,'deductions_exceed_unpaid_balance');
 assert.ok(report.findings.some(f=>f.code==='INVOICE_BALANCE_VARIANCE'));
});

test('conflicting invoice totals are not silently reconciled',()=>{
 const report=analyseArRows([base(),base({_source_row:3,deduction_id:'D-002',invoice_amount:'110.00'})]);
 assert.equal(report.reconciliation[0].status,'conflicting_source_values');
 assert.ok(report.findings.some(f=>f.code==='INVOICE_SOURCE_CONFLICT'));
});

test('invoice balances are isolated by currency',()=>{
 const report=analyseArRows([base(),base({_source_row:3,deduction_id:'D-002',currency:'USD',invoice_number:'INV-2',invoice_amount:'100.00',paid_amount:'80.00'})]);
 assert.equal(report.reconciliation.length,2);
 assert.equal(report.totals.validAmountByCurrency.INR,20);
 assert.equal(report.totals.validAmountByCurrency.USD,20);
});

test('duplicate deduction identifiers are scoped to customer',()=>{
 const report=analyseArRows([base(),base({_source_row:3,customer:'Retailer B'})]);
 assert.equal(report.findings.filter(f=>f.code==='POSSIBLE_DUPLICATE_DEDUCTION').length,0);
});

test('missing source references are reported without claiming documents are absent',()=>{
 const report=analyseArRows([base({remittance_reference:'',shipment_reference:''})]);
 const finding=report.findings.find(f=>f.code==='EVIDENCE_REFERENCE_GAP');
 assert.ok(finding);
 assert.match(finding.detail,/does not establish that the documents do not exist/);
});

test('invalid and non-positive amounts are not included in totals',()=>{
 const report=analyseArRows([base({deduction_amount:'-4'})]);
 assert.equal(report.totals.validAmountByCurrency.INR,undefined);
 assert.ok(report.findings.some(f=>f.code==='INVALID_DEDUCTION_AMOUNT'));
});
