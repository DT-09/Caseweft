const PLAN_KEYS=['starter','growth','scale'];

export function extractPayPalSubscriptionId(event){
 const resource=event?.resource||{};
 const type=String(event?.event_type||'');
 const id=type.startsWith('PAYMENT.SALE.')
  ? (resource.billing_agreement_id||resource.subscription_id)
  : (resource.id||resource.subscription_id||resource.billing_agreement_id);
 return typeof id==='string'?id.trim().slice(0,80):'';
}

export function isSubscriptionLifecycleEvent(type){
 return typeof type==='string'&&(
  type.startsWith('BILLING.SUBSCRIPTION.')||
  type.startsWith('PAYMENT.SALE.')
 );
}

export function resolvePayPalEntitlement(subscription,account,env,eventType=''){
 if(!subscription||!account||subscription.custom_id!==account.id)return null;
 const plan=PLAN_KEYS.find(key=>env['PAYPAL_PLAN_'+key.toUpperCase()+'_ID']&&env['PAYPAL_PLAN_'+key.toUpperCase()+'_ID']===subscription.plan_id);
 if(!plan)return null;
 if(eventType==='BILLING.SUBSCRIPTION.PAYMENT.FAILED'){
  return {plan,status:'past_due'};
 }
 if(subscription.status==='ACTIVE')return {plan,status:'active'};
 if(subscription.status==='SUSPENDED')return {plan:'trial',status:'suspended'};
 return {plan:'trial',status:'inactive'};
}
