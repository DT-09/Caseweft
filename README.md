# Caseweft

**Caseweft is an evidence-first commercial reconciliation product for FMCG finance and distribution teams.**

The initial product hypothesis is a cross-system review layer for distributor/SKU/period data: primary sales, secondary sales, distributor stock movement and trade-scheme claims. It is designed to work with agreed exports before integrations are justified.

## Current release: interactive product preview

The public website includes a browser-local review engine and a fictional FMCG dataset. It demonstrates four deterministic checks:

1. Stock roll-forward: opening stock + primary sales − secondary sales = closing stock.
2. Claimed versus approved trade-scheme value.
3. Primary/secondary directional mismatch.
4. Repeated distributor, SKU and period keys.

The engine preserves source row references and returns evidence text and recommended next checks. It does not upload selected files, persist customer records, write to ERP/DMS systems, approve payments, or determine fraud. A variance is a review signal, not a financial conclusion.

## Product boundaries

This repository is not yet a production multi-tenant SaaS platform. Customer authentication, cloud workspaces, persistent file storage, background jobs, generative AI agent, private operator console, subscription entitlements and PayPal billing are not implemented in this release. Do not represent these capabilities as available.

A real engagement requires an authorised adult business representative to agree the scope, fee, timeline, confidentiality, data permissions and secure transfer. Start with redacted exports. Do not upload confidential customer data to the public demo or post it in GitHub issues.

## Architecture direction

- Web and API: Cloudflare Pages Functions (existing Pages project) or Workers for a new full-stack deployment.
- Relational metadata: Cloudflare D1 for tenants, users, jobs, audit events and entitlements.
- Source files and deliverables: private Cloudflare R2 bucket with short-lived signed access, retention and deletion controls.
- Reconciliation: deterministic JavaScript domain engine; source-linked evidence remains the system of record.
- Agent layer: model-assisted investigation over verified findings, with tool allowlists, structured outputs, citations to source rows, human approval and a complete audit trail.
- Billing: PayPal subscriptions only after verified server-side webhooks; never trust browser redirects as proof of payment.
- Operator access: separately authenticated, least-privilege control plane. No public admin routes or secrets in source control.

## Launch status

The launch/caseweft-commercial-intelligence branch contains the redesigned public experience and the first FMCG reconciliation engine. It is a product preview, not a production billing or customer-data platform. Production launch requires the missing cloud bindings, identity and PayPal configuration, end-to-end security tests, and a real buyer/file-fit validation.

## Validation

Run:

    node --check app.js
    node --check trade-engine.js
    node scripts/validate.mjs
