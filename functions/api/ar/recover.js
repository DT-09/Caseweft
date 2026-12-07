import {json,currentAccount,audit} from '../../lib/auth.js';
import {parseArCsv,analyseArRows} from '../../lib/ar-recovery-engine.js';

export async function onRequestPost({request,env}){
 const account=await currentAccount(request,env);
 if(!account)return json({error:'Sign in to use the workspace.'},401);
 if(!env.CASEWEFT_DB)return json({error:'Workspace storage unavailable.'},503);
 if(!(request.headers.get('content-type')||'').includes('application/json'))return json({error:'JSON required.'},415);
 const body=await request.json().catch(()=>({})),csv=String(body.csv||'');
 if(csv.length>500000)return json({error:'CSV exceeds the 500 KB limit. Use a smaller, redacted sample.'},413);
 if(!csv.trim())return json({error:'Choose a CSV file first.'},400);
 if(account.plan==='suspended'||account.subscription_status==='suspended')return json({error:'This workspace is suspended.'},403);
 const paid=account.subscription_status==='active'&&['starter','growth','scale'].includes(account.plan);
 const now=new Date(),monthStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1)).toISOString();
 const usage=await env.CASEWEFT_DB.prepare('SELECT COUNT(*) AS count FROM agent_jobs WHERE account_id=? AND created_at>=?').bind(account.id,monthStart).first();
 const caps={starter:10,growth:50,scale:200};
 if(paid&&(usage?.count||0)>=caps[account.plan])return json({error:'Monthly task allowance reached.'},429);
 if(!paid&&Number(account.trial_used)===1)return json({error:'Your one-task trial has been used. Activate paid access to continue.'},402);
 let rows,report;
 try{rows=parseArCsv(csv);if(rows.length>3000)return json({error:'Maximum 3,000 rows per task.'},413);report=analyseArRows(rows);}
 catch(error){return json({error:error.message||'Could not analyse this CSV.'},400);}
 const id=crypto.randomUUID(),createdAt=new Date().toISOString(),filename=String(body.filename||'deductions.csv').slice(0,120);
 const execution=[
  {stage:'ingestion',status:'completed',detail:'Deduction CSV parsed in memory; source row references preserved.'},
  {stage:'validation',status:'completed',detail:'Required case identity, amount and currency fields validated.'},
  {stage:'deduction_screening',status:'completed',detail:report.checksRun.join('; ')},
  {stage:'evidence_mapping',status:'completed',detail:report.totals.cases+' case records created with reason-specific evidence checklists.'},
  {stage:'human_review',status:'awaiting_review',detail:'No entitlement decision, retailer contact, dispute submission or ledger action is performed automatically.'}
 ];
 const result={report,execution,filename,createdAt,jobId:id,product:'ar_recovery'};
 await env.CASEWEFT_DB.prepare('INSERT INTO agent_jobs (id,account_id,job_type,status,input_json,result_json,created_at,completed_at) VALUES (?,?,?,?,?,?,?,?)')
  .bind(id,account.id,'ar_recovery','completed',JSON.stringify({filename,rows:rows.length,engine:report.engine}),JSON.stringify(result),createdAt,createdAt).run();
 if(!paid)await env.CASEWEFT_DB.prepare('UPDATE accounts SET trial_used=1,updated_at=? WHERE id=?').bind(createdAt,account.id).run();
 await audit(env,account.id,'ar_recovery_completed',id,{rows:rows.length,cases:report.totals.cases,findings:report.totals.findings,engine:report.engine.version});
 return json({ok:true,...result},201);
}
