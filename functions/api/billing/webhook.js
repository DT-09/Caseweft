import {json} from '../../lib/auth.js';
export async function onRequestPost({request,env}){
 if(!env.PAYPAL_CLIENT_ID||!env.PAYPAL_CLIENT_SECRET||!env.PAYPAL_WEBHOOK_ID)return json({error:'Webhook is not configured.'},503);
 try{
  const event=await request.json(),host=env.PAYPAL_MODE==='live'?'https://api-m.paypal.com':'https://api-m.sandbox.paypal.com';
  const auth=btoa(env.PAYPAL_CLIENT_ID+':'+env.PAYPAL_CLIENT_SECRET);
  const authRes=await fetch(host+'/v1/oauth2/token',{method:'POST',headers:{authorization:'Basic '+auth,'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
  if(!authRes.ok)return json({error:'PayPal authentication failed.'},502);
  const {access_token}=await authRes.json();
  const verification={
   auth_algo:request.headers.get('paypal-auth-algo'),
   cert_url:request.headers.get('paypal-cert-url'),
   transmission_id:request.headers.get('paypal-transmission-id'),
   transmission_sig:request.headers.get('paypal-transmission-sig'),
   transmission_time:request.headers.get('paypal-transmission-time'),
   webhook_id:env.PAYPAL_WEBHOOK_ID,
   webhook_event:event
  };
  const verify=await fetch(host+'/v1/notifications/verify-webhook-signature',{method:'POST',headers:{authorization:'Bearer '+access_token,'content-type':'application/json'},body:JSON.stringify(verification)});
  const verdict=await verify.json();if(!verify.ok||verdict.verification_status!=='SUCCESS')return json({error:'Invalid webhook signature.'},401);
  const eventId=String(event.id||'');if(!eventId)return json({error:'Missing event id.'},400);
  const resource=event.resource||{},subId=String(resource.id||resource.billing_agreement_id||resource.subscription_id||'');
  const account=subId?await env.CASEWEFT_DB.prepare('SELECT id,plan FROM accounts WHERE paypal_subscription_id=?').bind(subId).first():null;
  await env.CASEWEFT_DB.prepare('INSERT OR IGNORE INTO billing_events (id,account_id,provider,provider_event_id,event_type,payload_json,created_at) VALUES (?,?,?,?,?,?,?)')
   .bind(crypto.randomUUID(),account?.id||null,'paypal',eventId,String(event.event_type||'unknown'),JSON.stringify(event).slice(0,20000),new Date().toISOString()).run();
  if(account){
   const type=String(event.event_type||'');
   if(type==='BILLING.SUBSCRIPTION.ACTIVATED'||type==='PAYMENT.SALE.COMPLETED')await env.CASEWEFT_DB.prepare('UPDATE accounts SET subscription_status=\'active\',updated_at=? WHERE id=?').bind(new Date().toISOString(),account.id).run();
   if(type==='BILLING.SUBSCRIPTION.CANCELLED'||type==='BILLING.SUBSCRIPTION.SUSPENDED'||type==='BILLING.SUBSCRIPTION.EXPIRED')await env.CASEWEFT_DB.prepare('UPDATE accounts SET subscription_status=\'inactive\',plan=\'trial\',updated_at=? WHERE id=?').bind(new Date().toISOString(),account.id).run();
  }
  return json({received:true});
 }catch{return json({error:'Webhook processing failed.'},500);}
}
