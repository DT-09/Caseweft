import {json} from '../../lib/auth.js';
import {extractPayPalSubscriptionId, isSubscriptionLifecycleEvent, resolvePayPalEntitlement} from '../../lib/paypal-webhook.js';

async function paypalAccessToken(env,host){
 const credentials=btoa(String(env.PAYPAL_CLIENT_ID)+':'+String(env.PAYPAL_CLIENT_SECRET));
 const response=await fetch(host+'/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+credentials,'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
 if(!response.ok)throw new Error('PayPal authentication failed.');
 const data=await response.json();
 if(!data.access_token)throw new Error('PayPal did not return an access token.');
 return data.access_token;
}

export async function onRequestPost({request,env}){
 if(!env.CASEWEFT_DB)return json({error:'Billing storage is unavailable.'},503);
 if(!env.PAYPAL_CLIENT_ID||!env.PAYPAL_CLIENT_SECRET||!env.PAYPAL_WEBHOOK_ID)return json({error:'Webhook is not configured.'},503);
 try{
  const event=await request.json(),host=env.PAYPAL_MODE==='live'?'https://api-m.paypal.com':'https://api-m.sandbox.paypal.com';
  const accessToken=await paypalAccessToken(env,host);
  const verification={
   auth_algo:request.headers.get('paypal-auth-algo'),
   cert_url:request.headers.get('paypal-cert-url'),
   transmission_id:request.headers.get('paypal-transmission-id'),
   transmission_sig:request.headers.get('paypal-transmission-sig'),
   transmission_time:request.headers.get('paypal-transmission-time'),
   webhook_id:env.PAYPAL_WEBHOOK_ID,
   webhook_event:event
  };
  const verify=await fetch(host+'/v1/notifications/verify-webhook-signature',{method:'POST',headers:{authorization:'Bearer '+accessToken,'content-type':'application/json'},body:JSON.stringify(verification)});
  const verdict=await verify.json().catch(()=>({}));
  if(!verify.ok||verdict.verification_status!=='SUCCESS')return json({error:'Invalid webhook signature.'},401);

  const eventId=String(event.id||'');
  if(!eventId)return json({error:'Missing event id.'},400);
  const eventType=String(event.event_type||'unknown');
  const subscriptionId=extractPayPalSubscriptionId(event);
  const account=subscriptionId?await env.CASEWEFT_DB.prepare('SELECT id,plan,paypal_subscription_id FROM accounts WHERE paypal_subscription_id=?').bind(subscriptionId).first():null;
  await env.CASEWEFT_DB.prepare('INSERT OR IGNORE INTO billing_events (id,account_id,provider,provider_event_id,event_type,payload_json,created_at) VALUES (?,?,?,?,?,?,?)')
   .bind(crypto.randomUUID(),account?.id||null,'paypal',eventId,eventType,JSON.stringify(event).slice(0,20000),new Date().toISOString()).run();

  // Sale events carry the subscription reference in billing_agreement_id, not resource.id.
  // Re-fetch the subscription so delayed events cannot reactivate a cancelled subscription.
  if(account&&subscriptionId&&isSubscriptionLifecycleEvent(eventType)){
   const response=await fetch(host+'/v1/billing/subscriptions/'+encodeURIComponent(subscriptionId),{headers:{authorization:'Bearer '+accessToken}});
   const subscription=await response.json().catch(()=>({}));
   if(!response.ok)return json({error:'Could not verify the current PayPal subscription state.'},502);
   const entitlement=resolvePayPalEntitlement(subscription,account,env,eventType);
   if(entitlement){
    await env.CASEWEFT_DB.prepare('UPDATE accounts SET plan=?,subscription_status=?,updated_at=? WHERE id=? AND paypal_subscription_id=?')
     .bind(entitlement.plan,entitlement.status,new Date().toISOString(),account.id,subscriptionId).run();
   }
  }
  return json({received:true});
 }catch{return json({error:'Webhook processing failed.'},500);}
}
