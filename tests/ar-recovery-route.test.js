import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {onRequestPost} from '../functions/api/ar/recover.js';

function mockDatabase(){
 let trialUsed=false,cleanupCalls=0;
 const jobs=[];
 const account={id:'acct-1',company:'Example Co',email:'finance@example.test',role:'customer',plan:'trial',trial_used:0,subscription_status:'trial',session_id:'session-1'};
 return {
  jobs,
  state:()=>({trialUsed,cleanupCalls}),
  prepare(sql){
   return {bind(...params){
    return {
     async first(){
      if(sql.includes('FROM sessions s JOIN accounts a'))return account;
      if(sql.includes('SELECT COUNT(*) AS count FROM agent_jobs'))return {count:jobs.length};
      throw new Error('Unexpected first query: '+sql);
     },
     async run(){
      if(sql.startsWith('DELETE FROM agent_jobs')){cleanupCalls++;return {meta:{changes:0}};}
      if(sql.includes('UPDATE accounts SET trial_used=1')){
       if(trialUsed)return {meta:{changes:0}};
       trialUsed=true;return {meta:{changes:1}};
      }
      if(sql.includes('UPDATE accounts SET trial_used=0')){const changed=trialUsed?1:0;trialUsed=false;return {meta:{changes:changed}};}
      if(sql.startsWith('INSERT INTO agent_jobs')){jobs.push({params});return {meta:{changes:1}};}
      if(sql.startsWith('INSERT INTO customer_audit'))return {meta:{changes:1}};
      throw new Error('Unexpected run query: '+sql);
     }
    };
   }};
  }
 };
}

test('AR recovery atomically permits only one concurrent free-trial task',async()=>{
 const db=mockDatabase();
 const token='test-session-token-with-at-least-32-characters';
 const csv=[
  'customer,deduction_id,deduction_date,invoice_number,reason_code,deduction_amount,currency,invoice_amount,paid_amount,remittance_reference,shipment_reference',
  'Retailer A,D-001,2026-12-01,INV-1,shortage,20.00,INR,100.00,80.00,REM-1,POD-1'
 ].join('\n');
 const makeRequest=()=>new Request('https://caseweft-ai.pages.dev/api/ar/recover',{
  method:'POST',
  headers:{'content-type':'application/json','cookie':'cw_session='+token},
  body:JSON.stringify({csv,filename:'deductions.csv'})
 });
 const env={CASEWEFT_DB:db};
 const responses=await Promise.all([
  onRequestPost({request:makeRequest(),env}),
  onRequestPost({request:makeRequest(),env})
 ]);
 assert.deepEqual(responses.map(r=>r.status).sort((a,b)=>a-b),[201,402]);
 assert.equal(db.jobs.length,1);
 assert.equal(db.state().trialUsed,true);
 assert.equal(db.state().cleanupCalls,2);
 const payloads=await Promise.all(responses.map(r=>r.json()));
 assert.equal(payloads.filter(p=>p.ok).length,1);
 assert.equal(payloads.filter(p=>p.error?.includes('one-task trial')).length,1);
});

test('AR recovery requires an authenticated workspace',async()=>{
 const request=new Request('https://caseweft-ai.pages.dev/api/ar/recover',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({csv:'x'})
 });
 const response=await onRequestPost({request,env:{CASEWEFT_DB:mockDatabase()}});
 assert.equal(response.status,401);
});
