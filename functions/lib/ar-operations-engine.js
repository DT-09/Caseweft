/**
 * Caseweft Receivables Operations Engine
 *
 * Deterministic next-action planning and evidence-gated outcome verification.
 * This module never sends messages, files disputes, posts ledger entries or
 * claims cash recovery. It produces an auditable plan for an authorised runner.
 */
const DAY = 86400000;
const text = value => String(value ?? '').trim();

function isoDay(value) {
  const s = text(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const t = Date.parse(s + 'T00:00:00.000Z');
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s) return null;
  return t;
}

function dayDelta(from, to) {
  return Math.floor((to - from) / DAY);
}

function stableId(value) {
  // FNV-1a: deterministic correlation key, not a security primitive.
  let hash = 2166136261;
  for (const ch of String(value)) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Build a reproducible queue from source rows and deterministic case records.
 * Only explicit source dates are used; missing dates never become assumptions.
 */
export function buildArOperationsPlan({ cases = [], sourceRows = [], asOf = new Date() } = {}) {
  if (!Array.isArray(cases) || !Array.isArray(sourceRows)) {
    throw new Error('Cases and source rows must be arrays.');
  }
  const instant = asOf instanceof Date ? asOf : new Date(asOf);
  if (!Number.isFinite(instant.getTime())) throw new Error('A valid as-of date is required.');
  const today = Date.UTC(instant.getUTCFullYear(), instant.getUTCMonth(), instant.getUTCDate());
  const sourceByRow = new Map(sourceRows.map(row => [Number(row._source_row), row]));
  const actions = [];

  for (const item of cases) {
    const source = sourceByRow.get(Number(item.sourceRow)) || {};
    const due = isoDay(source.due_date);
    const promised = isoDay(source.promised_payment_date);
    const lastContact = isoDay(source.last_contact_date);
    const disputeDeadline = isoDay(source.dispute_deadline);
    const amount = Number(item.deductionAmount);
    const currency = text(item.currency);
    const missingEvidence = Array.isArray(item.missingEvidenceReferences) ? item.missingEvidenceReferences : [];
    let actionType = 'complete_case_data';
    let priority = 'normal';
    let reason = 'A reliable next action cannot be selected until the case has sufficient source data.';
    let deadline = null;

    if (!due && !promised && !disputeDeadline) {
      actionType = 'request_payment_timeline';
      reason = 'No due date, promised payment date or dispute deadline was supplied. Obtain the contractual or customer-approved timeline.';
      priority = 'normal';
    } else if (promised && promised < today) {
      actionType = 'verify_broken_payment_promise';
      reason = 'The recorded promised payment date has passed. Check the bank or receivables ledger before escalating.';
      priority = 'urgent';
      deadline = new Date(promised).toISOString().slice(0, 10);
    } else if (disputeDeadline && disputeDeadline >= today && dayDelta(today, disputeDeadline) <= 7) {
      actionType = 'prepare_deadline_sensitive_evidence';
      reason = 'A supplied dispute deadline falls within seven days. Verify the governing agreement and complete the evidence pack.';
      priority = 'urgent';
      deadline = new Date(disputeDeadline).toISOString().slice(0, 10);
    } else if (due && due < today) {
      const daysLate = dayDelta(due, today);
      actionType = lastContact && dayDelta(lastContact, today) < 7
        ? 'monitor_recent_follow_up'
        : 'prepare_overdue_collection_follow_up';
      reason = daysLate + ' calendar days past the supplied due date. Confirm the balance and contact history before sending a follow-up.';
      priority = daysLate >= 30 || (Number.isFinite(amount) && amount >= 10000) ? 'high' : 'normal';
      deadline = new Date(due).toISOString().slice(0, 10);
    } else if (missingEvidence.length) {
      actionType = 'complete_evidence_references';
      reason = 'Required source-document references are missing. Obtain and verify the original evidence before preparing a dispute.';
      priority = 'normal';
    } else {
      actionType = 'monitor_upcoming_receivable';
      reason = 'No overdue or near-term exception is established by the supplied dates. Monitor against the stated timeline.';
      priority = 'low';
      deadline = due ? new Date(due).toISOString().slice(0, 10) : null;
    }

    const identity = [item.caseId, item.customer, item.deductionId, actionType].join('|');
    actions.push({
      actionId: 'CWA-' + stableId(identity),
      caseId: item.caseId,
      customer: item.customer,
      invoiceNumber: item.invoiceNumber,
      amount: Number.isFinite(amount) ? amount : null,
      currency,
      actionType,
      priority,
      reason,
      sourceDates: {
        dueDate: due ? new Date(due).toISOString().slice(0, 10) : null,
        promisedPaymentDate: promised ? new Date(promised).toISOString().slice(0, 10) : null,
        lastContactDate: lastContact ? new Date(lastContact).toISOString().slice(0, 10) : null,
        disputeDeadline: disputeDeadline ? new Date(disputeDeadline).toISOString().slice(0, 10) : null
      },
      deadline,
      missingEvidenceReferences: missingEvidence,
      requiresHumanApproval: true,
      executionStatus: 'planned',
      verificationStatus: 'not_started'
    });
  }

  const rank = { urgent: 0, high: 1, normal: 2, low: 3 };
  actions.sort((a, b) => rank[a.priority] - rank[b.priority]
    || (b.amount ?? 0) - (a.amount ?? 0)
    || a.actionId.localeCompare(b.actionId));

  return {
    engine: 'Caseweft Receivables Operations Engine',
    version: '1.0.0',
    asOf: instant.toISOString(),
    mode: 'deterministic_plan_human_approval_required',
    totals: {
      planned: actions.length,
      urgent: actions.filter(x => x.priority === 'urgent').length,
      high: actions.filter(x => x.priority === 'high').length,
      missingDueDate: actions.filter(x => !x.sourceDates.dueDate).length
    },
    actions,
    limitations: [
      'A plan is not an executed action.',
      'Dates are taken only from supplied source fields; contract terms are not inferred.',
      'No external message, dispute, payment or ledger action is executed.',
      'A customer-authorised runner and verified integration are required for execution.',
      'Cash collection requires independent bank or ledger evidence.'
    ]
  };
}

/**
 * Verify a reported outcome against minimum evidence requirements.
 * This is a validator, not a payment processor or source-system connection.
 */
export function verifyArOperationOutcome({ action, outcome, reviewerId, verifiedAt } = {}) {
  if (!action || !text(action.actionId)) throw new Error('A planned action is required.');
  if (!outcome || typeof outcome !== 'object') throw new Error('An outcome record is required.');
  const reviewer = text(reviewerId);
  const timestamp = new Date(verifiedAt);
  if (!reviewer) throw new Error('A reviewer identity is required.');
  if (!Number.isFinite(timestamp.getTime())) throw new Error('A valid verification timestamp is required.');

  const type = text(outcome.type);
  const evidence = Array.isArray(outcome.evidenceReferences)
    ? outcome.evidenceReferences.map(text).filter(Boolean)
    : [];
  const base = {
    actionId: action.actionId,
    reviewerId: reviewer,
    verifiedAt: timestamp.toISOString(),
    evidenceReferences: evidence
  };

  if (type === 'cash_collected') {
    const amount = Number(outcome.amount);
    const currency = text(outcome.currency).toUpperCase();
    const transaction = text(outcome.bankOrLedgerTransactionReference);
    if (!Number.isFinite(amount) || amount <= 0 || !/^[A-Z]{3}$/.test(currency) || !transaction || !evidence.length) {
      return { ...base, accepted: false, status: 'rejected_insufficient_payment_evidence', reason: 'Cash collection requires a positive amount, ISO currency, bank or ledger transaction reference and supporting evidence.' };
    }
    if (action.currency && currency !== action.currency) {
      return { ...base, accepted: false, status: 'rejected_currency_mismatch', reason: 'The reported payment currency does not match the case currency.' };
    }
    return { ...base, accepted: true, status: 'cash_collection_verified_by_reviewer', amount, currency, transactionReference: transaction, reason: 'A reviewer supplied the required transaction evidence. The source bank or ledger must still be independently checked.' };
  }

  const allowed = new Set(['message_delivered', 'dispute_acknowledged', 'evidence_received', 'payment_promised', 'case_resolved']);
  if (!allowed.has(type)) {
    return { ...base, accepted: false, status: 'rejected_unknown_outcome', reason: 'The outcome type is not supported.' };
  }
  if (!evidence.length) {
    return { ...base, accepted: false, status: 'rejected_missing_evidence', reason: 'An outcome cannot be marked verified without at least one evidence reference.' };
  }
  return { ...base, accepted: true, status: 'outcome_verified_by_reviewer', outcomeType: type, reason: 'The reviewer supplied evidence references. Delivery or resolution must be checked against the relevant source system.' };
}
