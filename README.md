# Caseweft

Caseweft is a browser-based accounts-payable exception review demo and proposed fixed-scope review service.

## What it does

It compares invoice lines with purchase-order lines and optional goods-receipt records. It flags supported discrepancies, shows the source-row evidence and suggested next check, and exports a review register as CSV.

## Live demo

Open the deployed site (when connected to Cloudflare Pages) and use **Run the interactive demo**:

1. Load the fictional sample, or select non-confidential test CSVs.
2. Run the review.
3. Inspect exception evidence and change review statuses.
4. Export the exception register.

The demo runs locally in the browser. It does not upload or retain selected files.

## CSV formats

**Invoices:** `invoice_number,supplier,po_number,sku,quantity,unit_price,currency`

**Purchase orders:** `po_number,supplier,sku,quantity,unit_price,currency`

**Receipts (optional):** `po_number,supplier,sku,received_quantity`

Headers are case-insensitive; spaces are normalized to underscores. Each file is limited to 10 MB and 50,000 data rows.

## Checks

- Missing invoice identifiers
- Repeated invoice + SKU combinations (possible duplicates)
- Missing or ambiguous PO line matches
- Supplier mismatch
- Invoice quantity greater than PO quantity
- Unit-price variance when currencies match
- Currency mismatch or missing currency (monetary comparison withheld)
- Missing receipt line
- Invoice quantity greater than recorded received quantity
- Unreadable numeric fields

## Commercial scope

The proposed paid engagement is a **bounded invoice-to-PO exception review** using agreed exports. The handoff is an exception register, source-value comparison, suggested next checks and management summary.

The service is not yet validated on a paying customer's live data. No customer savings, accuracy rate, testimonials, production references or recurring contracts are claimed. Fees and turnaround must be quoted only after the buyer's scope and sample format are understood; do not invent a fixed price before validating willingness to pay.

A real engagement requires an authorised adult business representative to agree scope, fee, data permissions, secure transfer, confidentiality and delivery. Do not upload confidential or personal financial records to the public demo or GitHub issues. Start with redacted samples.

## Important limits

- Review aid only—not an accounting system, audit opinion, payment approval, or legal/tax determination.
- Matching uses exact PO number + SKU; no fuzzy matching.
- Receipt quantities are summed for matching PO/SKU rows; duplicate source rows need reviewer attention.
- No payment reconciliation, credit notes, amendments, taxes, freight, tolerances, multi-currency conversion, vendor statements or ERP integrations.
- The tool does not verify original document authenticity or detect every error or fraud.
- Sample records are fictional and prove only the workflow format.

## Deploy to Cloudflare Pages

- Connect this GitHub repository to Cloudflare Pages.
- Framework preset: **None**.
- Build command: leave blank.
- Build output directory: `.` (repository root).
- Deploy the `main` branch.

## Validation

GitHub Actions checks JavaScript syntax, required UI wiring, sample files and static demo constraints on every push and pull request.
