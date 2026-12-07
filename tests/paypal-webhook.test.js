import test from 'node:test';
import assert from 'node:assert/strict';
import {extractPayPalSubscriptionId,isSubscriptionLifecycleEvent,resolvePayPalEntitlement} from '../functions/lib/paypal-webhook.js';

const env={
 PAYPAL_PLAN_STARTER_ID:'P-STARTER',
 PAYPAL_PLAN_GROWTH_ID:'P-GROWTH',
 PAYPAL_PLAN_SCALE_ID:'P-SCALE'
};
const account={id:'account-123'};

test('sale events resolve the subscription reference, not the sale resource id',()=>{
 assert.equal(extractPayPalSubscriptionId({event_type:'PAYMENT.SALE.COMPLETED',resource:{id:'SALE-123',billing_agreement_id:'I-SUB-123'}}),'I-SUB-123');
});

test('subscription lifecycle events use the resource subscription id',()=>{
 assert.equal(extractPayPalSubscriptionId({event_type:'BILLING.SUBSCRIPTION.ACTIVATED',resource:{id:'I-SUB-123'}}),'I-SUB-123');
 assert.equal(isSubscriptionLifecycleEvent('BILLING.SUBSCRIPTION.CANCELLED'),true);
 assert.equal(isSubscriptionLifecycleEvent('CHECKOUT.ORDER.APPROVED'),false);
});

test('only a matching customer and configured plan can receive paid entitlement',()=>{
 assert.deepEqual(resolvePayPalEntitlement({custom_id:account.id,plan_id:'P-GROWTH',status:'ACTIVE'},account,env),{plan:'growth',status:'active'});
 assert.equal(resolvePayPalEntitlement({custom_id:'another-account',plan_id:'P-GROWTH',status:'ACTIVE'},account,env),null);
 assert.equal(resolvePayPalEntitlement({custom_id:account.id,plan_id:'P-UNKNOWN',status:'ACTIVE'},account,env),null);
});

test('delayed sale events cannot grant access to a cancelled subscription',()=>{
 assert.deepEqual(resolvePayPalEntitlement({custom_id:account.id,plan_id:'P-STARTER',status:'CANCELLED'},account,env,'PAYMENT.SALE.COMPLETED'),{plan:'trial',status:'inactive'});
});

test('payment failure moves the subscription to past due until a successful payment event',()=>{
 assert.deepEqual(resolvePayPalEntitlement({custom_id:account.id,plan_id:'P-SCALE',status:'ACTIVE'},account,env,'BILLING.SUBSCRIPTION.PAYMENT.FAILED'),{plan:'scale',status:'past_due'});
});
