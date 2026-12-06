# Caseweft

**Evidence-first commercial reconciliation for FMCG finance and distribution teams.**

Caseweft is an early-stage product for reconciling primary sales, secondary sales, distributor stock movement and trade-scheme claims. The first release works from customer-approved CSV exports. It does not replace an ERP or DMS.

## Current production scope

- Public commercial website with a local-only fictional-data demo, design-partner enquiry intake, privacy notice and crawl metadata.
- Deterministic review checks for stock roll-forward, claimed-versus-approved scheme value, primary/secondary sales direction, duplicate distributor/SKU/period keys, negative values and missing numeric fields.
- Invitation-only customer workspace with password-based accounts, hashed passwords, short-lived server sessions, one-task trial entitlement and customer-scoped job history.
- Server-side reconciliation endpoint with a bounded CSV payload and row limit. The raw CSV is processed in memory and is not stored as a source file.
- Optional Workers AI commentary over deterministic findings. The model is not the accounting source of truth and cannot approve settlements or write to ERP/DMS.
- Customer feedback capture, private operator review of accounts/jobs/feedback, account suspension and deletion controls.
- PayPal subscription integration plumbing: client configuration, server-side subscription verification and signed webhook verification. Checkout remains disabled until the merchant has approved subscription plans and configures the required PayPal credentials/webhook.

## Important product boundaries

This is a controlled pilot release, not a fully mature enterprise SaaS platform.

- The customer workspace currently accepts CSV only (up to 500 KB and 3,000 rows per task).
- XLSX, PDF, OCR, ERP/DMS connectors, automated scheduled jobs, and background queues are not implemented.
- Original customer files are not retained. Derived review results are stored in D1 and are intended to be retained for up to 90 days. Cleanup is request-triggered, not a guaranteed scheduled deletion.
- The feedback mechanism stores customer corrections for operator review. It does not automatically retrain the model or silently alter reconciliation rules.
- The operator console is a token-protected internal route, not a substitute for a full enterprise identity and access-management system.
- R2 provisioning could not be completed because R2 is not enabled on the Cloudflare account. The current task workflow does not require persistent source-file storage.
- PayPal recurring subscriptions in INR are not supported. PayPal documents its Subscriptions API as available only to select partners. Indian merchants must verify eligibility and can only use supported cross-border currency flows. Do not activate checkout until the adult merchant account holder confirms eligibility and plan setup.

A finding is a review signal, not proof of loss, misconduct or fraud. Timing, returns, units of measure, approvals, credit notes and source-system mappings require human verification.

## Security and operating model

- Customer records are scoped by authenticated account ID in D1 queries.
- Passwords are PBKDF2-hashed; session tokens are stored as SHA-256 hashes and delivered through Secure, HttpOnly, SameSite cookies.
- Public demo files stay in the browser. Workspace CSV files are sent to a Pages Function over HTTPS and processed in memory.
- Operator APIs require a separate server-side secret. The operator page is unlinked and marked noindex.
- Never commit credentials or customer source files to this repository.
- Before processing real customer records or accepting payment, an authorised adult business representative must approve contracts, data-processing terms, privacy obligations, payment-account ownership and customer onboarding.

## Cloudflare

The Pages project uses Cloudflare Pages Functions, D1 and Workers AI. A private R2 bucket could not be created because R2 has not been enabled on the account. The D1 schema is in migrations/.

## Validation

Run with Node.js 22 or later:

    npm test

The GitHub Actions workflow also checks syntax for all Pages Functions and runs the platform/reconciliation assertions.

## Commercial status

The product is in design-partner validation. No paying customer, recurring contract, recovery result, ROI, testimonial or market share is claimed. The public site is designed to capture qualified inbound enquiries; it cannot guarantee inbound demand or same-day sales.