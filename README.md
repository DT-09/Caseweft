# Caseweft

**Caseweft is an evidence-first commercial reconciliation product for FMCG finance and distribution teams.**

The initial product hypothesis is a cross-system review layer for distributor/SKU/period data: primary sales, secondary sales, distributor stock movement and trade-scheme claims. It starts with agreed exports before integrations are justified.

## Current release

The public site includes a browser-local review engine and a fictional FMCG dataset. It demonstrates deterministic checks for:

1. Stock roll-forward: opening stock + primary sales − secondary sales = closing stock.
2. Claimed versus approved trade-scheme value.
3. Primary/secondary directional mismatch.
4. Repeated distributor, SKU and period keys.

The engine preserves source row references and returns evidence text and recommended next checks. It does not upload selected files, persist customer records, write to ERP/DMS systems, approve payments, or determine fraud. A variance is a review signal, not a financial conclusion.

The design-partner enquiry form posts business contact details to a first-party Pages Function and stores them in Cloudflare D1. It applies field validation, consent, a honeypot and a basic hashed-IP rate limit. Enquiries are visible through an unlinked, noindex operator console. The operator API is locked until an authorised operator secret is configured in Cloudflare Pages settings. The token is entered in memory only and is not persisted in the browser.

## Product boundaries

This repository is not yet a production multi-tenant SaaS platform. Customer identity and tenant isolation, customer workspaces, persistent customer file storage, background processing, generative AI agent, model feedback pipeline, subscription entitlements, PayPal checkout and webhook verification are not implemented in this release. Do not represent these capabilities as available.

The operator console is a small lead-review tool, not a full internal control plane. It does not yet manage customer accounts, jobs, billing, agent policies or file retention.

A real engagement requires an authorised adult business representative to agree the scope, fee, timeline, confidentiality, data permissions and secure transfer. Payment accounts and contracts must be handled by an eligible adult account holder. Start with redacted exports. Do not upload confidential customer data to the public demo or post it in GitHub issues.

## Architecture direction

- Web and API: Cloudflare Pages and Pages Functions.
- Relational metadata: Cloudflare D1 for enquiry intake and operator audit events.
- Source files and deliverables: private Cloudflare R2 bucket with short-lived access, retention and deletion controls, once the customer workspace is implemented.
- Reconciliation: deterministic JavaScript domain engine; source-linked evidence remains the system of record.
- Agent layer: model-assisted investigation over verified findings, with tool allowlists, structured outputs, citations to source rows, human approval and a complete audit trail.
- Billing: PayPal subscriptions only after server-side webhook verification, adult account ownership and tested entitlement enforcement.
- Operator access: separately authenticated, least-privilege control plane. No public admin routes or secrets in source control.

## Launch status

The launch/caseweft-commercial-intelligence branch contains the redesigned public experience, the first FMCG reconciliation engine, D1-backed private enquiry intake and a token-gated operator lead-review page. It is a product preview, not a production billing or customer-data platform. Production release requires end-to-end security and live endpoint tests, operator-secret setup, customer identity and tenant isolation, file-handling controls, PayPal configuration, and buyer/file-fit validation.

## Validation

Run:

    node --check app.js
    node --check trade-engine.js
    node --check functions/api/lead.js
    node --check functions/api/operator/leads.js
    node --check functions/api/operator/leads/[id].js
    node --check operator.js
    node scripts/validate.mjs
