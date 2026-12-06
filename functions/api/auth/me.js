import {json,currentAccount} from '../../lib/auth.js';
export async function onRequestGet({request,env}){
 const account=await currentAccount(request,env);
 if(!account)return json({error:'Authentication required.'},401);
 const jobs=await env.CASEWEFT_DB.prepare('SELECT id,job_type,status,created_at,completed_at FROM agent_jobs WHERE account_id=? ORDER BY created_at DESC LIMIT 20').bind(account.id).all();
 return json({account:{id:account.id,company:account.company,email:account.email,role:account.role,plan:account.plan,trial_used:account.trial_used,subscription_status:account.subscription_status},jobs:jobs.results||[]});
}
