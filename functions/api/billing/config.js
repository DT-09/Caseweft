import {json} from '../../lib/auth.js';
export async function onRequestGet({env}){
 const clientId=env.PAYPAL_CLIENT_ID||'';
 const plans={starter:env.PAYPAL_PLAN_STARTER_ID||'',growth:env.PAYPAL_PLAN_GROWTH_ID||'',scale:env.PAYPAL_PLAN_SCALE_ID||''};
 const enabled=Boolean(clientId&&env.PAYPAL_CLIENT_SECRET&&env.PAYPAL_WEBHOOK_ID&&plans.starter&&plans.growth&&plans.scale);
 const reason=enabled?'':'PayPal recurring checkout is not activated. It requires an eligible merchant account, approved monthly plans, API credentials and a verified webhook. PayPal Subscriptions do not support INR; Indian merchants must confirm cross-border USD eligibility with PayPal.';
 return json({enabled,reason,clientId,mode:env.PAYPAL_MODE==='live'?'live':'sandbox',plans,currency:'USD'});
}
