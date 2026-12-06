import {json,currentAccount,audit} from '../../../../lib/auth.js';
export async function onRequestPost({request,env,params}){
 const account=await currentAccount(request,env);if(!account)return json({error:'Authentication required.'},401);
 const body=await request.json().catch(()=>({})),rating=Number(body.rating),correction=String(body.correction||'').trim().slice(0,2000),accepted=body.accepted===true?1:0;
 if(!Number.isInteger(rating)||rating<1||rating>5)return json({error:'Choose a rating from 1 to 5.'},400);
 const job=await env.CASEWEFT_DB.prepare('SELECT id FROM agent_jobs WHERE id=? AND account_id=?').bind(params.id,account.id).first();
 if(!job)return json({error:'Task not found.'},404);
 const id=crypto.randomUUID();
 await env.CASEWEFT_DB.prepare('INSERT INTO agent_feedback (id,account_id,job_id,rating,correction,accepted,created_at) VALUES (?,?,?,?,?,?,?)').bind(id,account.id,job.id,rating,correction,accepted,new Date().toISOString()).run();
 await audit(env,account.id,'agent_feedback_submitted',job.id,{rating,accepted});
 return json({ok:true,feedbackId:id},201);
}
