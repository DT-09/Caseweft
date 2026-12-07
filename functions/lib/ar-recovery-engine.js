/**
 * Caseweft AR Recovery Engine v1.1.0
 * Deterministic, source-lineage-preserving deduction screening and reconciliation.
 * Never treats a review signal as proof of invalidity or recoverability.
 */
const REQUIRED = ['customer','deduction_id','deduction_date','invoice_number','reason_code','deduction_amount','currency'];
const OPTIONAL = ['invoice_amount','paid_amount','invoice_date','remittance_reference','shipment_reference','po_reference','claim_reference','notes'];
const text = v => String(v ?? '').trim();
const norm = v => text(v).toLowerCase().replace(/\\s+/g,' ');
function amount(v) {
  if (v === null || v === undefined || text(v) === '') return null;
  const s = text(v).replace(/,/g,'');
  if (!/^-?\\d+(?:\\.\\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}
const cents = n => Math.round(n * 100);
const money = n => Math.round(n) / 100;

export function parseArCsv(input) {
  if (typeof input !== 'string') throw new Error('CSV input must be text.');
  const records=[]; let row=[],cell='',quoted=false;
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(quoted){if(c==='"'&&input[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}
    else if(c==='"'){if(cell.length)throw new Error('CSV contains a quote inside an unquoted field.');quoted=true;}
    else if(c===','){row.push(cell);cell='';}
    else if(c==='\\n'){row.push(cell.replace(/\\r$/,''));if(row.some(v=>v.trim()))records.push(row);row=[];cell='';}
    else cell+=c;
  }
  if(quoted)throw new Error('CSV contains an unclosed quoted field.');
  row.push(cell.replace(/\\r$/,''));if(row.some(v=>v.trim()))records.push(row);
  if(records.length<2)throw new Error('CSV needs a header and at least one deduction row.');
  const headers=records.shift().map(v=>norm(v).replace(/[ -]+/g,'_'));
  if(headers.some(v=>!v)||new Set(headers).size!==headers.length)throw new Error('CSV headers must be non-empty and unique.');
  const missing=REQUIRED.filter(k=>!headers.includes(k));
  if(missing.length)throw new Error('Missing required columns: '+missing.join(', '));
  return records.map((values,i)=>{if(values.length>headers.length)throw new Error('CSV row '+(i+2)+' has more fields than the header.');const r={_source_row:i+2};headers.forEach((h,j)=>r[h]=text(values[j]));return r;});
}
const evidenceByReason = {
  shortage:['Proof of delivery / signed POD','Pick-and-pack record','Shipment manifest','Retailer receiving record'],
  damage:['POD with condition notes','Carrier claim or damage report','Photographs / inspection record'],
  pricing:['Purchase order','Accepted price list / contract','Invoice line detail'],
  promotion:['Signed promotion agreement','Approved promotion dates and rates','Retailer claim calculation'],
  compliance:['Retailer compliance rule in force','Shipment / appointment record','Evidence of the alleged non-compliance'],
  unknown:['Retailer deduction code definition','Original remittance advice','Underlying invoice and correspondence']
};
function reasonGroup(value){
  const s=norm(value);
  if(/short|quantity|missing|not.?received/.test(s))return 'shortage';
  if(/damag|defect|broken/.test(s))return 'damage';
  if(/price|cost|rate/.test(s))return 'pricing';
  if(/promo|allowance|marketing|rebate/.test(s))return 'promotion';
  if(/compliance|late|label|appointment|routing/.test(s))return 'compliance';
  return 'unknown';
}
function evidenceReferences(r){
  return {
    invoice:text(r.invoice_number),
    remittance:text(r.remittance_reference),
    shipment:text(r.shipment_reference),
    purchaseOrder:text(r.po_reference),
    claim:text(r.claim_reference)
  };
}
export function analyseArRows(rows){
  if(!Array.isArray(rows)||!rows.length)throw new Error('No deduction rows found.');
  if(rows.length>3000)throw new Error('This workspace supports up to 3,000 rows per task.');
  const missing=REQUIRED.filter(k=>!Object.hasOwn(rows[0],k));
  if(missing.length)throw new Error('Missing required columns: '+missing.join(', '));
  const findings=[],cases=[],seen=new Map(),invoiceGroups=new Map();
  const add=(r,code,severity,title,detail,nextAction)=>findings.push({row:Number(r._source_row||0),deductionId:text(r.deduction_id),customer:text(r.customer),invoice:text(r.invoice_number),code,severity,title,detail,nextAction});
  for(const r of rows){
    const id=norm(r.deduction_id),customer=norm(r.customer),invoice=norm(r.invoice_number),currency=text(r.currency).toUpperCase();
    const deduct=amount(r.deduction_amount),invoiceAmount=amount(r.invoice_amount),paid=amount(r.paid_amount),group=reasonGroup(r.reason_code);
    const key=[customer,id].join('|');
    if(!id)add(r,'MISSING_DEDUCTION_ID','high','Deduction identifier missing','A stable retailer claim or deduction ID is required to prevent duplicate case handling.','Obtain the original remittance line or retailer claim reference.');
    else if(seen.has(key))add(r,'POSSIBLE_DUPLICATE_DEDUCTION','high','Repeated deduction identifier','This customer and deduction ID combination appears more than once. It may be a duplicate export or a valid split line.','Compare original remittance line IDs, amounts and invoice allocations.');
    else seen.set(key,Number(r._source_row||0));
    if(!customer||!invoice||!text(r.deduction_date))add(r,'INCOMPLETE_CASE_IDENTITY','medium','Case identity is incomplete','Customer, deduction date and invoice reference are needed for reliable case linkage.','Obtain the original remittance advice and invoice reference.');
    if(deduct===null||deduct<=0)add(r,'INVALID_DEDUCTION_AMOUNT','high','Deduction amount is missing or invalid','The deduction amount must be a positive numeric value.','Verify the amount and currency against the original remittance.');
    if(!/^[A-Z]{3}$/.test(currency))add(r,'INVALID_CURRENCY','high','Currency code is invalid','Use a three-letter ISO currency code.','Confirm the transaction currency from the source ledger.');
    if(!text(r.reason_code))add(r,'MISSING_REASON_CODE','medium','Retailer reason code missing','The deduction cannot be routed to a reason-specific evidence checklist.','Obtain the retailer deduction code and its current definition.');
    const refs=evidenceReferences(r);
    const evidenceChecklist=evidenceByReason[group]||evidenceByReason.unknown;
    const missingEvidenceReferences=[];
    if(group==='shortage'||group==='damage'||group==='compliance'){if(!refs.shipment)missingEvidenceReferences.push('shipment_reference');}
    if(group==='pricing'){if(!refs.purchaseOrder)missingEvidenceReferences.push('po_reference');}
    if(group==='promotion'){if(!refs.claim)missingEvidenceReferences.push('claim_reference');}
    if(!refs.remittance)missingEvidenceReferences.push('remittance_reference');
    if(missingEvidenceReferences.length)add(r,'EVIDENCE_REFERENCE_GAP','medium','Source-document references are incomplete','No reference was supplied for: '+missingEvidenceReferences.join(', ')+'. This does not establish that the documents do not exist.','Add the source-system document identifiers and verify the original files.');
    const c={caseId:'CW-'+String(cases.length+1).padStart(5,'0'),sourceRow:Number(r._source_row||0),customer:text(r.customer),deductionId:text(r.deduction_id),deductionDate:text(r.deduction_date),invoiceNumber:text(r.invoice_number),reasonCode:text(r.reason_code),reasonGroup:group,deductionAmount:deduct,currency,invoiceAmount,paidAmount:paid,remittanceReference:refs.remittance,shipmentReference:refs.shipment,poReference:refs.purchaseOrder,claimReference:refs.claim,evidenceReferences:refs,evidenceChecklist,missingEvidenceReferences,priorityScore:(deduct!==null&&deduct>=1000?3:deduct!==null&&deduct>=250?2:1)+(missingEvidenceReferences.length===0?1:0),status:'needs_human_review'};
    cases.push(c);
    if(customer&&invoice&&/^[A-Z]{3}$/.test(currency)&&deduct!==null&&deduct>0){
      const gkey=[customer,invoice,currency].join('|');
      if(!invoiceGroups.has(gkey))invoiceGroups.set(gkey,{customer:text(r.customer),invoice:text(r.invoice_number),currency,rows:[],invoiceAmounts:new Set(),paidAmounts:new Set(),invalidAmounts:false});
      const g=invoiceGroups.get(gkey);g.rows.push(c);
      if(invoiceAmount===null)g.invalidAmounts=true;else g.invoiceAmounts.add(cents(invoiceAmount));
      if(paid===null)g.invalidAmounts=true;else g.paidAmounts.add(cents(paid));
    }
  }
  const reconciliation=[];
  for(const g of invoiceGroups.values()){
    const rowIds=g.rows.map(c=>c.sourceRow);
    if(g.invoiceAmounts.size>1||g.paidAmounts.size>1){
      const item={customer:g.customer,invoice:g.invoice,currency:g.currency,sourceRows:rowIds,status:'conflicting_source_values',detail:'Rows linked to this invoice contain different invoice totals or paid amounts. No invoice-level balance was calculated.'};
      reconciliation.push(item);
      for(const c of g.rows)add({_source_row:c.sourceRow,deduction_id:c.deductionId,customer:c.customer,invoice_number:c.invoiceNumber},'INVOICE_SOURCE_CONFLICT','high','Conflicting invoice-level source values',item.detail,'Reconcile invoice totals and cash allocations against the ledger before assessing this deduction.');
      continue;
    }
    if(g.invalidAmounts||g.invoiceAmounts.size!==1||g.paidAmounts.size!==1){
      reconciliation.push({customer:g.customer,invoice:g.invoice,currency:g.currency,sourceRows:rowIds,status:'insufficient_source_values',detail:'A consistent invoice amount and paid amount must be present on every linked deduction row to calculate the residual.'});
      continue;
    }
    const invoiceCents=[...g.invoiceAmounts][0],paidCents=[...g.paidAmounts][0],deductionCents=g.rows.reduce((sum,c)=>sum+cents(c.deductionAmount),0);
    const expectedResidual=invoiceCents-paidCents,variance=deductionCents-expectedResidual;
    const status=Math.abs(variance)<=1?'balanced_to_supplied_values':variance>1?'deductions_exceed_unpaid_balance':'unpaid_balance_exceeds_deductions';
    const item={customer:g.customer,invoice:g.invoice,currency:g.currency,sourceRows:rowIds,invoiceAmount:money(invoiceCents),paidAmount:money(paidCents),deductionsOnInvoice:money(deductionCents),expectedUnpaidBalance:money(expectedResidual),variance:money(variance),status,detail:status==='balanced_to_supplied_values'?'Deductions sum to the invoice balance implied by the supplied paid amount. This is arithmetic agreement, not proof of entitlement.':status==='deductions_exceed_unpaid_balance'?'Supplied deductions exceed the unpaid balance implied by the invoice and paid amount. Check credit notes, split allocations and duplicate claims.':'The implied unpaid balance exceeds the supplied deductions. Check missing remittance lines, credits and payment allocations.'};
    reconciliation.push(item);
    if(status!=='balanced_to_supplied_values')for(const c of g.rows)add({_source_row:c.sourceRow,deduction_id:c.deductionId,customer:c.customer,invoice_number:c.invoiceNumber},'INVOICE_BALANCE_VARIANCE','medium','Invoice-level deduction balance does not reconcile',item.detail,'Reconcile all remittance lines, credit notes, split payments and allocations for this invoice.');
  }
  const valid=cases.filter(c=>c.deductionAmount!==null&&c.deductionAmount>0&&/^[A-Z]{3}$/.test(c.currency));
  const byCurrency={};for(const c of valid)byCurrency[c.currency]=(byCurrency[c.currency]||0)+c.deductionAmount;
  Object.keys(byCurrency).forEach(k=>byCurrency[k]=Math.round(byCurrency[k]*100)/100);
  return {engine:{name:'Caseweft AR Recovery Engine',version:'1.1.0',mode:'deterministic_reconciliation',checks:9},totals:{rows:rows.length,cases:cases.length,findings:findings.length,high:findings.filter(f=>f.severity==='high').length,medium:findings.filter(f=>f.severity==='medium').length,validAmountByCurrency:byCurrency,invoiceGroups:reconciliation.length,invoiceBalanceExceptions:reconciliation.filter(x=>x.status==='deductions_exceed_unpaid_balance'||x.status==='unpaid_balance_exceeds_deductions'||x.status==='conflicting_source_values').length},cases,findings,reconciliation,checksRun:['Required schema and source-row lineage validation','Customer-scoped duplicate deduction ID screening','Case identity completeness','Positive amount and ISO currency validation','Reason-code classification','Reason-specific source-reference gap detection','Invoice-level aggregation of deductions','Invoice amount and paid amount consistency across linked rows','Invoice balance arithmetic reconciliation'],methodology:'Deterministic screening and arithmetic reconciliation of customer-supplied deduction records. Invoice-level reconciliation is possible only when each linked row supplies consistent invoice and paid amounts. The engine does not determine contractual entitlement, prove retailer error, predict recovery or verify original source documents. Human finance review is mandatory.',limitations:['A balanced invoice is not proof that a deduction is valid; a variance is not proof that it is invalid.','Source references are identifiers only; original documents are not ingested or authenticated.','Missing references do not prove that evidence does not exist.','Amounts are grouped by currency and never added across currencies.','No external retailer portal, ERP or accounting system is contacted.','A human reviewer must approve every dispute and financial action.']};
}
export const AR_REQUIRED_FIELDS=REQUIRED;
export const AR_OPTIONAL_FIELDS=OPTIONAL;
