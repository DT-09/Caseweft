import {json} from '../../lib/auth.js';
export async function onRequestGet({env}){
 const clientId=env.PAYPAL_CLIENT_ID||'';
 const plans={starter:env.PAYPAL_PLAN_STARTER_ID||'',growth:env.PAYPAL_PLAN_GROWTH_ID||'',scale:env.PAYPAL_PLAN_SCALE_ID||''};
 const enabled=Boolean(clientId&&plans.starter&&plans.growth&&plans.scale);
 return json({enabled,clientId,mode:env.PAYPAL_MODE==='live'?'live':'sandbox',plans});
}
