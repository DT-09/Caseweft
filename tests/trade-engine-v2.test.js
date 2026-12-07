import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTradeCsv,analyseTradeRows} from '../functions/lib/trade-engine.js';
const row=(period,opening,primary,secondary,closing,extra={})=>({period,distributor:'North',sku:'SKU-1',opening_stock:String(opening),primary_sales:String(primary),secondary_sales:String(secondary),closing_stock:String(closing),scheme_claimed:'0',scheme_approved:'0',...extra});
test('reconciles stock roll-forward and available stock independently',()=>{
 const r=analyseTradeRows([row('2026-10',10,5,20,0)]);
 assert.ok(r.findings.some(x=>x.code==='STOCK_ROLL_FORWARD'));
 assert.ok(r.findings.some(x=>x.code==='SECONDARY_SALES_EXCEED_AVAILABLE_STOCK'));
 assert.equal(r.engine.version,'2.0.0');
});
test('checks opening balance against adjacent prior-period closing balance',()=>{
 const rows=[row('2026-10',10,5,3,12),row('2026-11',15,4,5,14)];rows[0]._source_row=2;rows[1]._source_row=3;const r=analyseTradeRows(rows);
 const f=r.findings.find(x=>x.code==='PERIOD_OPENING_MISMATCH');
 assert.ok(f);assert.equal(f.row,3);assert.equal(f.variance,3);assert.equal(r.continuityChecks,1);
});
test('does not compare across missing periods or ambiguous duplicate keys',()=>{
 const gap=analyseTradeRows([row('2026-08',10,5,3,12),row('2026-10',12,4,5,11)]);
 assert.equal(gap.continuityChecks,0);
 const duplicate=analyseTradeRows([row('2026-10',10,5,3,12),row('2026-10',10,5,3,12),row('2026-11',12,4,5,11)]);
 assert.equal(duplicate.continuityChecks,0);
});
test('rejects malformed thousands separators instead of silently changing values',()=>{
 const r=analyseTradeRows([row('2026-10','1,2',5,3,14)]);
 assert.ok(r.findings.some(x=>x.code==='MISSING_NUMERIC_VALUE'));
});
test('rejects CSV rows with extra fields and malformed quoting',()=>{
 const header='period,distributor,sku,opening_stock,primary_sales,secondary_sales,closing_stock,scheme_claimed,scheme_approved';
 assert.throws(()=>parseTradeCsv(header+'\n2026-10,A,X,1,2,3,0,0,0,EXTRA'),/more fields/);
 assert.throws(()=>parseTradeCsv(header+'\n2026-10,A,X,1,2,3,0,0,"oops'),/unclosed quoted/);
});
test('preserves quoted commas and source row lineage',()=>{
 const csv='period,distributor,sku,opening_stock,primary_sales,secondary_sales,closing_stock,scheme_claimed,scheme_approved\n2026-10,"North, Region",X,1,2,1,2,0,0';
 const parsed=parseTradeCsv(csv);assert.equal(parsed[0].distributor,'North, Region');assert.equal(parsed[0]._source_row,2);
});
