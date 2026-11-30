# Caseweft

Caseweft is a service-led accounts-payable exception review offer, supported by a browser-local CSV workbench.

## Commercial offer

**Introductory paid pilot: $300 USD**
- Up to 100 invoice lines
- One legal entity and one currency
- Invoice and purchase-order exports; receipt export where available
- Deliverables: exception register, evidence schedule, resolution brief and management summary
- Turnaround agreed in writing after a redacted file-fit check

The $300 amount is a proposed test price, not validated market pricing or evidence of a paying customer. Additional volume, multiple entities, non-standard files and integrations require a separate written scope. No customer results, savings, testimonials or recurring contracts are claimed.

## Public site

The root page is the Caseweft commercial site. `sample-report.html` is a fictional example of the client handoff format. All names and values in the sample are illustrative.

## Workbench

`app.js` runs a browser-local CSV reconciliation workflow. It compares invoice lines with PO lines and optional receipt records, flags supported discrepancies, records suggested next checks and exports an exception register.

The demo does not upload or retain selected files. It is a review aid—not an accounting system, audit tool, ERP integration or payment workflow.

## Engagement boundaries

A real engagement requires an authorised adult business representative to agree scope, fee, timeline, data permissions, confidentiality and secure transfer before any client records are accepted. Do not post invoices, supplier names, bank details, tax identifiers, customer records or confidential data in the public demo or GitHub issues. Begin with a redacted sample.

- No payment execution or approval.
- No vendor communication or ERP write-back.
- No tax, legal or audit opinion.
- No guarantee that every error, duplicate or fraud indicator will be detected.
- Human finance reviewers retain all accounting and payment decisions.

## Deployment

Cloudflare Pages project: `aptivault-review`
- Framework preset: None
- Build command: blank
- Build output directory: repository root
- Production branch: `main`

## Validation

GitHub Actions checks JavaScript syntax, required UI wiring, sample files and static demo constraints. These checks do not validate accounting correctness against client systems or establish commercial demand.
