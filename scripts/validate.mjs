import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import '../trade-engine.js';

const read = path => readFileSync(path,'utf8');
const html=read('index.html'),js=read('app.js'),css=read('styles.css'),engine=globalThis.CaseweftTradeEngine;
const workspace=read('app.html'),workspaceJs=read('workspace.js'),operatorHtml=read('operator.html'),operatorJs=read('operator.js');
const ar=read('ar.html'),arJs=read('ar-workspace.js');
const privacy=read('privacy.html'),wrangler=read('wrangler.toml');
const apiFiles=[
 'functions/lib/auth.js','functions/lib/paypal-webhook.js','functions/lib/trial-slot.js','functions/api/system/health.js','functions/api/auth/register.js','functions/api/auth/login.js','functions/api/auth/me.js','functions/api/auth/logout.js',
 'functions/api/agent/run.js','functions/api/agent/jobs/[id].js','functions/api/agent/jobs/[id]/feedback.js',
 'functions/api/billing/config.js','functions/api/billing/confirm.js','functions/api/billing/webhook.js',
 'functions/api/operator/leads.js','functions/api/operator/leads/[id].js','functions/api/operator/workspaces.js','functions/api/operator/workspaces/[id].js'
].map(read);
const api=apiFiles.join('\n');

for(const id of ['menuToggle','leadForm','leadSubmit','leadStatus']){
 assert.ok(html.includes('id="'+id+'"'),'Missing public UI element '+id);
 assert.ok(js.includes("'"+id+"'")||js.includes('"'+id+'"'),'Public UI does not use '+id);
}
for(const id of ['arFile','arFileName','arSample','arRun','arStatus','arResults','arMeta','arExport','arKpis','arCases','arFindings','arLimitations']){
 assert.ok(ar.includes('id="'+id+'"'),'Missing AR recovery UI element '+id);
 assert.ok(arJs.includes("'"+id+"'")||arJs.includes('"'+id+'"'),'AR recovery workspace does not use '+id);
}
assert.ok(ar.includes('ar-workspace.js'),'AR recovery page must load its workspace controller.');
assert.ok(ar.includes('href="/app.html"'),'AR recovery page must link to the customer workspace.');
assert.ok(ar.includes('id="arReconciliation"')&&ar.includes('id="arIntelligence"'),'AR workspace must expose invoice reconciliation and AI commentary.');
assert.ok(arJs.includes('r.reconciliation')&&arJs.includes('data.intelligence?.summary'),'AR workspace must render reconciliation and AI commentary.');
const arEngine=await import('../functions/lib/ar-recovery-engine.js');
assert.ok(typeof arEngine.analyseArRows==='function'&&typeof arEngine.parseArCsv==='function');
const arSample='customer,deduction_id,deduction_date,invoice_number,reason_code,deduction_amount,currency,invoice_amount,paid_amount\nRetailer A,D1,2026-11-01,INV-1,shortage,20,INR,100,80';
const arRows=arEngine.parseArCsv(arSample);
const arReport=arEngine.analyseArRows(arRows);
assert.equal(arReport.engine.version,'1.1.0');
assert.equal(arReport.reconciliation[0].status,'balanced_to_supplied_values');
assert.ok(arReport.checksRun.length>=9);
const arRoute=read('functions/api/ar/recover.js');
assert.ok(arRoute.includes('env.AI.run')&&arRoute.includes('Caseweft AR Investigation Commentary'));
assert.ok(arRoute.includes('report.reconciliation')&&arRoute.includes('human_review'));
assert.ok(html.includes('href="privacy.html"'));
assert.ok(engine&&typeof engine.parseCSV==='function'&&typeof engine.analyse==='function');
assert.ok(js.includes("fetch('/api/lead'"));
assert.ok(!/fetch\s*\(\s*(?:file|input|formData|upload)/i.test(js),'Public demo must not upload selected files.');
assert.ok(workspace.includes('id="systemHealthGrid"')&&workspaceJs.includes('/api/system/health'));
assert.ok(workspace.includes('noindex,nofollow')&&workspace.includes('id="csvFile"')&&workspace.includes('id="paypalStarter"')&&workspace.includes('id="downloadReviewPack"'));
assert.ok(workspaceJs.includes('/api/auth/login')&&workspaceJs.includes('/api/auth/register')&&workspaceJs.includes('/api/agent/run'));
assert.ok(workspaceJs.includes('/api/agent/jobs/')&&workspaceJs.includes('downloadReviewPack')&&workspaceJs.includes('/api/billing/config')&&workspaceJs.includes('/api/billing/confirm'));
assert.ok(api.includes('PBKDF2')&&api.includes('HttpOnly; Secure; SameSite=Lax'));
assert.ok(api.includes('CASEWEFT_SIGNUP_CODE')&&api.includes('CASEWEFT_OPERATOR_TOKEN'));
assert.ok(api.includes('trial_used')&&api.includes('subscription_status'));
assert.ok(api.includes('env.AI.run')&&api.includes('agent_feedback')&&api.includes('billing_events'));
assert.ok(api.includes('verify-webhook-signature'),'PayPal webhooks must be cryptographically verified.');
assert.ok(api.includes('extractPayPalSubscriptionId'),'PayPal sale events must resolve their subscription reference.');
assert.ok(api.includes('claimTrialSlot')&&api.includes('releaseTrialSlot'),'Trial reservations must be atomic and recoverable if job creation fails.');
assert.ok(read('functions/api/agent/run.js').includes('claimTrialSlot'),'Agent route must atomically claim the one-task trial before accepting a job.');
assert.ok(operatorHtml.includes('noindex,nofollow')&&operatorHtml.includes('operationsCard'));
assert.ok(operatorJs.includes('data-suspend')&&operatorJs.includes('data-account-delete')&&operatorJs.includes('/api/operator/workspaces'));
assert.ok(!html.includes('operator.html')&&!workspace.includes('operator.html'));
assert.ok(wrangler.includes('[ai]')&&wrangler.includes('binding = "AI"')&&wrangler.includes('CASEWEFT_DB'));
assert.ok(privacy.includes('90 days')&&privacy.includes('Cloudflare D1'));
const sample=[
 {period:'2026-10',distributor:'A',sku:'X',opening_stock:'10',primary_sales:'8',secondary_sales:'12',closing_stock:'5',scheme_claimed:'120',scheme_approved:'100'},
 {period:'2026-10',distributor:'B',sku:'Y',opening_stock:'5',primary_sales:'3',secondary_sales:'2',closing_stock:'6',scheme_claimed:'50',scheme_approved:'50'},
 {period:'2026-10',distributor:'B',sku:'Y',opening_stock:'5',primary_sales:'3',secondary_sales:'2',closing_stock:'6',scheme_claimed:'50',scheme_approved:'50'}
];
const report=engine.analyse(sample);
assert.equal(report.totals.rows,3);
assert.ok(report.findings.some(f=>f.code==='STOCK_ROLL_FORWARD'));
assert.ok(report.findings.some(f=>f.code==='SCHEME_CLAIM_EXCEEDS_APPROVAL'));
assert.ok(report.findings.some(f=>f.code==='DUPLICATE_PERIOD_KEY'));
assert.ok(report.findings.every(f=>f.row!==undefined&&f.nextAction));
const csv='period,distributor,sku,opening_stock,primary_sales,secondary_sales,closing_stock,scheme_claimed,scheme_approved\n2026-10,A,X,10,8,12,5,120,100';
assert.equal(engine.parseCSV(csv).length,1);
assert.ok(css.includes('.demo-shell')&&css.includes('.module-grid')&&css.includes('.lead-form'));

const sharedEngine=await import('../functions/lib/trade-engine.js');
const sharedRows=sharedEngine.parseTradeCsv(csv);
const sharedReport=sharedEngine.analyseTradeRows(sharedRows);
assert.equal(sharedReport.engine.name,'Caseweft Trade Engine');
assert.equal(sharedReport.totals.rows,1);
assert.ok(sharedReport.checksRun.length>=7);
assert.ok(sharedReport.findings.every(f=>f.row!==undefined&&f.nextAction));
const agentRoute=read('functions/api/agent/run.js');
assert.ok(agentRoute.includes("from '../../lib/trade-engine.js'"),'Agent API must use the shared deterministic engine.');
assert.ok(!agentRoute.includes('function analyse('),'Agent API must not maintain a second divergent rules engine.');
assert.ok(agentRoute.includes('human_review')&&agentRoute.includes('execution'),'Agent must expose its execution trace and human approval boundary.');

console.log('Caseweft public demo, workspace, shared engine, agent execution trace, authentication, billing and operator controls tests passed.');
