# Caseweft — Product and Operating Model

## Product thesis

Caseweft is a receivables operations system for businesses that sell on credit through retailers, wholesalers and distributors. Its job is to turn fragmented deductions, payment commitments and supporting records into a traceable, prioritised workflow that helps finance teams resolve exceptions and collect cash.

It is not a general-purpose chatbot, an accounting ledger, a debt collector or a promise of guaranteed recovery.

## Initial customer and job-to-be-done

**Initial ICP:** small and mid-market manufacturers, FMCG suppliers, distributors and brands that have recurring retailer/distributor deductions and a finance team that manages them through spreadsheets, email and accounting exports.

**Economic buyer:** CFO, finance controller, head of accounts receivable or credit-control lead.

**Daily user:** AR analyst, deduction analyst or collections specialist.

**Recurring job:** every week, identify what is owed, determine what is blocking payment, assemble the right evidence, decide the next action, track the response and reconcile the eventual cash outcome.

The first wedge is deduction-heavy retailer/distributor receivables. Do not broaden into all finance operations until customers repeatedly pay for this wedge.

## Product workflow

1. **Ingest:** accept approved CSV exports first. Preserve source row numbers and customer/invoice/deduction identifiers. Expand later to XLSX, PDFs, email, ERP and retailer portals.
2. **Validate:** check schema, amounts, currency, duplicate keys and source consistency. Reject ambiguous values rather than silently guessing.
3. **Reconcile:** group by customer, invoice and currency; compare invoice, paid and deduction amounts where the source supports the calculation.
4. **Investigate:** classify the stated reason and identify evidence gaps. A reason code is not proof of entitlement or invalidity.
5. **Prioritise:** use supplied due dates, promised dates, dispute deadlines, exposure and evidence state. Missing dates remain missing.
6. **Prepare:** assemble a case file and a proposed next action. Keep source facts, model interpretations and assumptions distinct.
7. **Execute with permission:** after integrations exist, run only customer-authorised actions. Require human approval for external disputes, accounting entries and other consequential actions.
8. **Verify:** distinguish task completion, message delivery, retailer acknowledgement, dispute resolution and cash collection. A cash-collected outcome requires bank or ledger transaction evidence and independent review.
9. **Learn:** store customer-approved policy and verified outcomes with provenance. Corrections must be auditable; never silently rewrite source facts.

## Current implementation

- Cloudflare Pages Functions API and D1 account-scoped job history.
- Deterministic deduction screening and invoice-level arithmetic reconciliation.
- CSV intake, case register, evidence checklists, review findings and CSV export.
- Optional Workers AI commentary, explicitly prevented from changing calculations or authorising actions.
- Deterministic Receivables Operations Engine that creates a next-action plan from supplied dates and evidence references.
- Evidence-gated outcome validator. It rejects claims of cash collection without amount, currency, transaction reference and evidence reference.
- Operations plan is stored with the analysis job and displayed in the AR workspace.

## Explicit non-capabilities

The current release does not connect to customer ERP/accounting systems, retailer portals, email, bank feeds or payment rails. It does not ingest or authenticate original PDF evidence. It does not send collection messages, submit disputes, post accounting entries, run scheduled background monitoring or independently verify bank transactions. The operations engine plans and validates; it does not execute external actions. Do not market these as live capabilities.

## Why a customer would pay

The buyer should pay for measurable operating value, not AI access:

- fewer analyst hours spent matching deduction lines to invoices and remittances;
- faster identification of high-value and deadline-sensitive cases;
- fewer missed follow-ups and incomplete dispute packs;
- better traceability from source record to decision and outcome;
- visibility into cash collected, deductions resolved, overdue exposure and unresolved blockers.

The product must report baseline and post-onboarding measurements. Do not claim ROI, recovery uplift or savings until a customer dataset and a verified outcome support the claim.

## Pricing hypothesis

Start with a paid, tightly scoped design-partner pilot. Price by managed monthly receivables workload (active cases, source rows and connected entities), not by AI tokens and not as a percentage of money recovered.

Test these hypotheses with actual buyers; they are not validated prices:

- **Pilot:** $299/month, one legal entity, capped monthly cases and analyst seats.
- **Growth:** $799/month, higher case volume, multiple retailer/distributor accounts and shared queues.
- **Scale:** from $1,499/month, multiple entities, controls, integrations and agreed service levels.

Set final limits after measuring compute, support and onboarding costs. Offer annual contracts only after repeat usage and retention are proven. Do not charge success fees until legal, accounting and operational implications have been reviewed.

## Differentiation

The moat cannot be "we use multiple LLMs." Competitors can copy model calls. Defensibility must come from:

- a structured, customer-specific receivables case graph;
- source lineage and deterministic financial controls;
- reason-specific evidence mapping;
- reliable workflow state and permission boundaries;
- verified outcome history across payment and dispute cycles;
- deep integrations and workflow adoption;
- measurable customer-specific benchmarks.

## Metrics that matter

North-star: **value of receivables resolved with independently evidenced outcomes**, reported separately from value merely analysed or promised.

Supporting metrics:
- time from source import to first prioritised action;
- share of cases with complete source references;
- overdue balance by customer and age band;
- dispute preparation cycle time;
- follow-up completion rate;
- payment-promise kept rate;
- verified cash collected (bank/ledger evidence);
- analyst hours per resolved case;
- weekly active finance users;
- paid logo retention, expansion and gross margin.

Never combine "identified", "submitted", "accepted", "promised" and "collected" into one recovery number.

## Launch gates

A public marketing page is not a production launch. Before accepting real financial data or charging customers, verify:

1. production Pages deployment and all API routes;
2. D1 migrations, backups, access isolation and retention/deletion behaviour;
3. authentication, authorisation, rate limits and audit trails;
4. PayPal merchant eligibility, approved USD plans, live credentials and signed webhook lifecycle tests;
5. customer terms, privacy notice, data-processing terms, support and incident process;
6. CSV and calculation tests against customer-approved sample files;
7. one supervised design-partner pilot with a written scope and success criteria;
8. a documented rollback and support owner.

## Commercial sequence

1. Recruit 3–5 qualified design partners with recurring deduction volume.
2. Run supervised pilots on redacted or customer-authorised data.
3. Measure time saved, case completeness, dispute throughput and independently evidenced collections.
4. Convert at least two pilots to paid recurring contracts.
5. Only then invest in the integrations that customers repeatedly request.
6. Expand from deduction operations into broader receivables workflows after retention is demonstrated.

A billion-dollar valuation in five months cannot be engineered or guaranteed. It requires exceptional growth, retention, market size, distribution and capital-market conditions. The rational first objective is a product that a narrow customer segment urgently needs, pays for monthly and keeps using.
