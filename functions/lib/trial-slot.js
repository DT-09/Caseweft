/** Atomically reserve a customer's single free analysis task. */
export async function claimTrialSlot(db, accountId, now = new Date().toISOString()) {
  const result = await db.prepare("UPDATE accounts SET trial_used=1,updated_at=? WHERE id=? AND trial_used=0 AND subscription_status!='active'")
    .bind(now, accountId).run();
  return Number(result?.meta?.changes || 0) === 1;
}

/** Release a reservation only when job creation failed before work was accepted. */
export async function releaseTrialSlot(db, accountId, now = new Date().toISOString()) {
  await db.prepare('UPDATE accounts SET trial_used=0,updated_at=? WHERE id=? AND trial_used=1')
    .bind(now, accountId).run();
}
