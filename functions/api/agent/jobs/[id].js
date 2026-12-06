import {json,currentAccount} from '../../../lib/auth.js';
export async function onRequestGet({request,env,params}){
 const account=await currentAccount(request,env);if(!account)return json({error:'Authentication required.'},401);
 const job=await env.CASEWEFT_DB.prepare('SELECT id,job_type,status,result_json,created_at,completed_at FROM agent_jobs WHERE id=? AND account_id=?').bind(params.id,account.id).first();
 if(!job)return json({error:'Task not found.'},404);
 return json({job:{...job,result:job.result_json?JSON.parse(job.result_json):null,result_json:undefined}});
}
