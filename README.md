# Caseweft

**AI-assisted accounts receivable deduction investigation, recovery preparation and revenue protection.**

Caseweft is a controlled AR operations workspace for businesses that sell through retailers and distributors. Its first workflow turns deduction-register exports into traceable case records, deterministic review signals and reason-specific evidence checklists.

## What the first AR release does

- Accepts customer-approved CSV deduction registers (maximum 500 KB / 3,000 rows).
- Validates case identity, deduction IDs, invoice references, amounts and currency codes.
- Flags repeated customer-scoped deduction IDs, incomplete case identity, invalid amounts/currencies and missing reason codes.
- Groups deductions by customer, invoice and currency; checks invoice and paid-amount consistency across linked rows; compares total deductions with the implied unpaid invoice balance.
- Reports conflicting source values and balance variances without silently selecting a value.
- Classifies common deduction reasons: shortage, damage, pricing, promotion and compliance.
- Creates a case register with source-row references, priority signals and evidence checklists.
- Exports the case register as CSV.
- Stores derived results in the authenticated customer's existing private workspace history.

The AR engine is deterministic and now performs invoice-level arithmetic reconciliation when linked rows contain consistent invoice and paid amounts. An optional Cloudflare Workers AI commentary layer explains deterministic findings and suggests evidence checks; it cannot alter calculations, determine entitlement, calculate recovery probabilities or approve financial actions. If the AI binding is unavailable, the workflow falls back to deterministic outputs.

## What it does not yet do

This is an early controlled pilot, not a production-grade autonomous recovery service. It does **not** yet:

- Connect directly to retailer portals, ERP, accounting, EDI, WMS or TMS systems.
- Parse PDF/email evidence, perform OCR or ingest XLSX workbooks.
- Verify contractual entitlement or determine that a deduction is invalid.
- Authenticate or parse the original evidence files; supplied document references are pointers, not verified documents.
- Automatically assemble original evidence files into a complete dispute dossier.
- Submit disputes, send retailer emails, execute follow-ups or verify cash recovery.
- Run scheduled background monitoring or guarantee recovery outcomes.

The evidence checklist is a request list, not proof that evidence exists. A finding is a review signal, not proof of loss, misconduct or retailer error. Human finance approval is required before any dispute or accounting action.

## Architecture

- Cloudflare Pages static application and Pages Functions.
- Cloudflare D1 for account-scoped workspace records and task history.
- Deterministic AR engine at `functions/lib/ar-recovery-engine.js`.
- Authenticated AR endpoint at `POST /api/ar/recover`.
- Dedicated private AR workspace at `/ar.html`.
- Existing account, session, operator and billing infrastructure is shared with the commercial reconciliation workspace.

The uploaded CSV is processed in memory and is not stored as a source file. Derived task outputs are stored in D1 under the authenticated account. Review retention and deletion behaviour are described in `privacy.html`; scheduled deletion is not guaranteed.

## Run locally

Requires Node.js 22 or later.

```sh
npm test
```

The test suite includes AR parser, schema, duplicate detection, evidence mapping, currency separation and invalid amount checks, alongside the existing platform tests.

## Deployment and commercial readiness

Deploy using the existing Cloudflare Pages project and D1 binding in `wrangler.toml`. Confirm all Pages Functions, migrations, bindings, environment secrets, domain, security headers and production routes in the actual Cloudflare account before accepting customer data.

PayPal subscription plumbing is present in the existing application, but checkout is not considered commercially active until the authorised merchant account holder has confirmed eligibility, configured approved plans and verified live webhooks. Do not claim a customer has paid until payment is confirmed server-side.

Before real customer onboarding, an authorised adult business representative must approve the contracting entity, pricing, customer terms, confidentiality and data-processing agreements, privacy obligations, payment-account ownership and support process. Never commit credentials or customer records.

## Commercial status

No paying customer, recovery result, ROI, testimonial or customer validation is claimed. The software can support a supervised design-partner pilot after deployment and operational verification; it cannot guarantee inbound demand or same-day revenue.
