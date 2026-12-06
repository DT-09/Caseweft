import {json,currentAccount,audit} from '../../lib/auth.js';
async function token(env){
 const host=env.PAYPAL_MODE==='live'?'https://api-m.paypal.com':'https://api-m.sandbox.paypal.com';
 const auth=btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET);
 const r=await fetch(host+'/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+auth,'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
 if(!r.ok)throw new Error('PayPal authentication unavailable');return {host,data:await r.json()};
}
export async function onRequestPost({request,env}){
 const account=await currentAccount(request,env);if(!account)return json({error:'Sign in required.'},401);
 if(!env.PAYPAL_CLIENT_ID||!env.PAYPAL_CLIENT_SECRET)return json({error:'PayPal is not configured.'},503);
 const body=await request.json().catch(()=>({})),id=String(body.subscriptionId||'').slice(0,80);
 if(!id)return json({error:'Missing PayPal subscription reference.'},400);
 try{
  const {host,data}=await token(env);
  const r=await fetch(host+'/v1/billing/subscriptions/'+encodeURIComponent(id),{headers:{authorization:'Bearer '+data.access_token}});
  const sub=await r.json();if(!r.ok)return json({error:'Could not verify subscription with PayPal.'},502);
  const plans={starter:env.PAYPAL_PLAN_STARTER_ID,growth:env.PAYPAL_PLAN_GROWTH_ID,scale:env.PAYPAL_PLAN_SCALE_ID};
  const plan=Object.keys(plans).find(k=>plans[k]&&plans[k]===sub.plan_id);
  if(sub.status!=='ACTIVE'||sub.custom_id!==account.id||!plan)return json({error:'Subscription is not active or does not match this workspace.'},403);
  const now=new Date().toISOString();
  await env.CASEWEFT_DB.prepare('UPDATE accounts SET plan=?,subscription_status=?,paypal_subscription_id=?,updated_at=? WHERE id=?').bind(plan,'active',id,now,account.id).run();
  await audit(env,account.id,'paypal_subscription_confirmed',id,{plan});
  return json({ok:true,plan,status:'active'});
 }catch{return json({error:'PayPal verification failed.'},502);}
}
