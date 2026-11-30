# Aptivault Review

A service-led accounts-payable exception review offer, with a browser-local CSV workbench used as an internal analysis aid.

## Commercial offer

**Introductory paid pilot: $300 USD**
- Up to 100 invoice lines
- One legal entity and one currency
- Invoice and purchase-order exports; receipt export where available
- Deliverables: exception register, evidence schedule, resolution brief, management summary
- Turnaround agreed in writing after a redacted file-fit check

This is a proposed introductory price, not a validated market price or evidence of a paying customer. Additional volume, multiple entities, non-standard files and integrations require a separate written scope.

## Public site

The root page is the commercial service website. `sample-report.html` is a fictional example of the client handoff format. All names and values in the sample are illustrative, not client results.

## Workbench

`app.js` contains the browser-local CSV reconciliation prototype. It compares invoice lines with PO lines and optional receipt records. It is an internal aid, not an accounting system, audit tool, ERP integration or payment workflow.

The workbench must not be used to process confidential customer records on the public website. Any real engagement requires an authorised business contact, explicit permission, agreed data-handling arrangements and a secure transfer method before data is accepted.

## Boundaries

- No payment execution or approval.
- No vendor communication or ERP write-back.
- No tax, legal or audit opinion.
- No guarantee that every error, duplicate or fraud indicator will be detected.
- Human finance reviewers retain all accounting and payment decisions.

## Deployment

Cloudflare Pages project: `aptivault-review`
- Framework preset: None
- Build command: blank
- Build output directory: `/`
- Production branch: `main`

## Validation

The GitHub Actions workflow checks JavaScript syntax and static application wiring. It does not validate accounting correctness against client systems or establish commercial demand.
