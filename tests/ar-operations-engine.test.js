import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArOperationsPlan, verifyArOperationOutcome } from '../functions/lib/ar-operations-engine.js';

const cases = [
  { caseId: 'CW-00001', sourceRow: 2, customer: 'Northstar', deductionId: 'D-1', invoiceNumber: 'INV-1', deductionAmount: 1200, currency: 'INR', missingEvidenceReferences: [] },
  { caseId: 'CW-00002', sourceRow: 3, customer: 'Harbour', deductionId: 'D-2', invoiceNumber: 'INV-2', deductionAmount: 500, currency: 'INR', missingEvidenceReferences: ['remittance_reference'] }
];

test('operations planner prioritises an overdue broken promise from explicit dates', () => {
  const plan = buildArOperationsPlan({
    cases,
    sourceRows: [
      { _source_row: 2, due_date: '2026-11-01', promised_payment_date: '2026-12-01' },
      { _source_row: 3 }
    ],
    asOf: '2026-12-08T12:00:00.000Z'
  });
  assert.equal(plan.actions[0].actionType, 'verify_broken_payment_promise');
  assert.equal(plan.actions[0].priority, 'urgent');
  assert.equal(plan.actions[0].requiresHumanApproval, true);
  assert.equal(plan.actions[1].actionType, 'request_payment_timeline');
});

test('planner is deterministic for identical inputs', () => {
  const input = { cases, sourceRows: [{ _source_row: 2, due_date: '2026-12-20' }], asOf: '2026-12-08T00:00:00Z' };
  assert.deepEqual(buildArOperationsPlan(input), buildArOperationsPlan(input));
});

test('invalid source dates are not silently interpreted', () => {
  const plan = buildArOperationsPlan({ cases: [cases[0]], sourceRows: [{ _source_row: 2, due_date: '2026-02-30' }], asOf: '2026-12-08T00:00:00Z' });
  assert.equal(plan.actions[0].sourceDates.dueDate, null);
  assert.equal(plan.actions[0].actionType, 'request_payment_timeline');
});

test('cash collection cannot be verified without transaction evidence', () => {
  const action = { actionId: 'CWA-123', currency: 'INR' };
  const result = verifyArOperationOutcome({
    action,
    outcome: { type: 'cash_collected', amount: 1000, currency: 'INR', evidenceReferences: [] },
    reviewerId: 'finance-reviewer',
    verifiedAt: '2026-12-08T12:00:00Z'
  });
  assert.equal(result.accepted, false);
  assert.equal(result.status, 'rejected_insufficient_payment_evidence');
});

test('cash collection requires currency consistency and transaction reference', () => {
  const action = { actionId: 'CWA-123', currency: 'INR' };
  const mismatch = verifyArOperationOutcome({
    action,
    outcome: { type: 'cash_collected', amount: 1000, currency: 'USD', bankOrLedgerTransactionReference: 'TX-1', evidenceReferences: ['ledger:TX-1'] },
    reviewerId: 'finance-reviewer',
    verifiedAt: '2026-12-08T12:00:00Z'
  });
  assert.equal(mismatch.accepted, false);
  assert.equal(mismatch.status, 'rejected_currency_mismatch');
  const valid = verifyArOperationOutcome({
    action,
    outcome: { type: 'cash_collected', amount: 1000, currency: 'INR', bankOrLedgerTransactionReference: 'TX-2', evidenceReferences: ['ledger:TX-2'] },
    reviewerId: 'finance-reviewer',
    verifiedAt: '2026-12-08T12:00:00Z'
  });
  assert.equal(valid.accepted, true);
  assert.equal(valid.status, 'cash_collection_verified_by_reviewer');
});
