# Caseweft

Caseweft is a browser-based accounts-payable exception review workbench. It compares invoice lines against purchase-order lines and, when supplied, goods-receipt records. It creates a traceable exception register and CSV handoff.

## Run

Open `index.html` in a modern browser, or deploy this repository as a static Cloudflare Pages site with the repository root as the build output directory. No build step, database, API key or server is required.

## Included workflow

1. Load the included sample case or upload CSV files.
2. Reconcile invoice lines against PO lines.
3. Review issue codes and source-row evidence.
4. Change review status in the workbench.
5. Export the exception register as CSV.

## CSV schemas

**Invoices** (required): `invoice_number,supplier,po_number,sku,quantity,unit_price,currency`

**Purchase orders** (required): `po_number,supplier,sku,quantity,unit_price,currency`

**Receipts** (optional): `po_number,supplier,sku,received_quantity`

Headers are case-insensitive; spaces are normalized to underscores. Files are limited to 10 MB and 50,000 data rows each.

## Current checks

- Missing invoice identifiers
- Repeated invoice + SKU combinations (possible duplicates)
- Missing or ambiguous PO line matches
- Supplier mismatch
- Invoice quantity greater than PO quantity
- Unit-price variance when currencies match
- Currency mismatch (monetary comparison withheld)
- Missing receipt line
- Invoice quantity greater than recorded received quantity
- Unreadable numeric fields

## Important limits

- This is a review aid, not an accounting system, audit opinion, payment approval, or legal/tax determination.
- Matching is based on PO number and SKU. It does not infer fuzzy matches.
- Receipt quantities are summed for matching PO/SKU rows; duplicate source rows should be checked by the reviewer.
- It does not currently reconcile payments, credit notes, amendments, taxes, freight, tolerances, multi-currency conversion, vendor statements, or ERP integrations.
- It does not upload files or retain client data. The sample data is synthetic.
- The sample case demonstrates mechanics only; it is not proof of customer savings or production accuracy.

## Commercial operating boundary

A paid engagement requires a separately agreed scope, fee, delivery date, data-processing permission, secure transfer method and authorised business contact. Do not use this public demo to submit confidential or personal financial records. Start with redacted samples. No payment is collected by this site.

## Deploy to Cloudflare Pages

- Connect this GitHub repository to Cloudflare Pages.
- Framework preset: **None**.
- Build command: leave blank.
- Build output directory: `.` (repository root).
- Deploy the `main` branch.

## Status

Functional static demo and sample exception workflow. Not yet validated against a client's live accounting exports or independently audited test corpus.
