import test from 'node:test';
import assert from 'node:assert/strict';
import {claimTrialSlot,releaseTrialSlot} from '../functions/lib/trial-slot.js';

function mockDb(){
 let used=false;
 return {
  state:()=>used,
  prepare(sql){
   return {bind(){
    return {async run(){
     if(sql.includes('SET trial_used=1')&&sql.includes('trial_used=0')){
      if(used)return {meta:{changes:0}};
      used=true;return {meta:{changes:1}};
     }
     if(sql.includes('SET trial_used=0')){const changed=used?1:0;used=false;return {meta:{changes:changed}};}
     throw new Error('Unexpected SQL in test: '+sql);
    }};
   }};
  }
 };
}

test('only one concurrent request can claim the single free trial',async()=>{
 const db=mockDb();
 const results=await Promise.all([claimTrialSlot(db,'acct'),claimTrialSlot(db,'acct')]);
 assert.equal(results.filter(Boolean).length,1);
 assert.equal(db.state(),true);
});

test('failed job creation can release the claimed trial slot',async()=>{
 const db=mockDb();
 assert.equal(await claimTrialSlot(db,'acct'),true);
 await releaseTrialSlot(db,'acct');
 assert.equal(db.state(),false);
 assert.equal(await claimTrialSlot(db,'acct'),true);
});

test('a previously consumed trial cannot be claimed again',async()=>{
 const db=mockDb();
 assert.equal(await claimTrialSlot(db,'acct'),true);
 assert.equal(await claimTrialSlot(db,'acct'),false);
});
