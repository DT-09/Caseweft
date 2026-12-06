# Caseweft

**Evidence-first commercial reconciliation for FMCG finance and distribution teams.**

Caseweft reviews distributor/SKU/period exports to surface differences across stock movement, primary and secondary sales, and trade-scheme claims. It is an independent review layer; it does not replace an ERP or DMS.

## Live product surface

The production Pages deployment contains:

- A public commercial website and a browser-local sample review.
- A deterministic reconciliation engine for stock roll-forward, claimed-versus-approved scheme value, primary/secondary sales direction, incomplete records and repeated distributor/SKU/period keys.
- Source-row references, evidence descriptions and suggested next checks.
- A private customer workspace with invitation-gated registration, password-based authentication, session cookies, account-scoped task history and workspace deletion.
- A bounded investigation endpoint. CSV is submitted over HTTPS and processed in memory; the original file is not retained. Structured findings and task metadata are stored in D1.
- Optional AI-generated commentary over deterministic findings. If the AI binding is unavailable, the engine falls back to rules-only output. The model does not decide accounting treatment, approve claims or post adjustments.
- Reviewer feedback capture and an operator console for lead and workspace administration.
- PayPal subscription integration code with server-side subscription lookup and webhook-signature verification.

## Current production gates

The public website and local demo are deployed. The customer workspace and billing code are present, but the production environment is **not yet open for paid customer onboarding**:

- PayPal merchant credentials, three approved plan IDs and a webhook ID are not configured. Checkout correctly reports disabled until configuration is complete.
- Invitation-only registration is disabled until the authorised operator configures the invite code.
- The operator console remains locked until an authorised operator secret is configured.
- The public enquiry endpoint is backed by the existing Cloudflare D1 database. Its operator review path still requires the operator secret.
- The agent is a bounded reconciliation workflow with optional model commentary, not a general autonomous finance agent or an ERP/DMS integration.
- No private object-storage upload pipeline, scheduled retention job, ERP write-back, payment execution, or automated claim approval is provided.

Do not advertise paid subscriptions, autonomous financial decisions, guaranteed savings, audit assurance or integrations that are not active and tested.

## Reconciliation method

The current FMCG data contract expects these CSV columns:

`period, distributor, sku, opening_stock, primary_sales, secondary_sales, closing_stock, scheme_claimed, scheme_approved`

Configured checks:

1. Stock roll-forward: opening stock + primary sales − secondary sales = closing stock.
2. Claimed versus approved scheme value.
3. Primary/secondary sales directional variance.
4. Repeated distributor, SKU and period keys.
5. Missing identifiers or unreadable numeric fields.
6. Negative numeric values.

The checks are screening signals. Period cut-off, returns, transfers, unit-of-measure alignment, scheme eligibility and source mappings require human review. A variance is not proof of loss, misconduct or fraud.

## Data handling and engagement boundaries

- The public demo processes selected CSV files in the browser and does not upload them.
- The private workspace sends a CSV to a Caseweft Pages Function over HTTPS for in-memory processing. The raw file is not stored as an uploaded object; structured findings and task metadata are stored in D1.
- Workspace records are account-scoped. The current retention purge is performed when a new task runs; it is not a scheduled deletion service.
- Enquiry and workspace data must not be treated as suitable for confidential production records until an authorised adult business representative has approved the written scope, confidentiality terms, data-processing terms, retention/deletion policy and security review.
- Never submit bank details, tax identifiers, personal customer data or confidential source documents through the public enquiry form or browser demo.
- Caseweft does not approve payments, post ledger adjustments, contact suppliers or provide audit, tax or legal opinions.

## Deployment and verification

The site is deployed on Cloudflare Pages from this repository. The Pages project uses Cloudflare D1 and Workers AI bindings.

Run the local validation suite with Node.js 22 or later:

```sh
npm test
```

The suite checks the public demo, reconciliation engine, workspace wiring, authentication, agent routes, billing verification, operator controls and privacy boundaries. Passing tests do not replace live security testing, a privacy review, or customer file-fit validation.

## Commercial status

The design-partner offer is a pilot hypothesis, not validated willingness to pay. No customer results, testimonials, savings or recurring contracts are claimed. A real engagement requires a written scope, fee, timeline, authorised adult business representative and approved data-handling arrangements.
