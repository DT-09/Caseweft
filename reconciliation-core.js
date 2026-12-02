/* Caseweft reconciliation core. Browser and Node compatible. */
(function exposeCaseweftCore(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.CaseweftCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createCaseweftCore() {
  "use strict";

  const MAX_ROWS = 50000;
  const PRICE_TOLERANCE = 0.000001;

  function norm(value) {
    return String(value ?? "").trim().toLowerCase();
  }

  function num(value) {
    if (value === undefined || value === null || String(value).trim() === "") return null;
    const parsed = Number(String(value).replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }

  function pushRecord(rows, row, cell) {
    row.push(cell);
    if (row.some((value) => value.trim() !== "")) rows.push(row);
  }

  function csvParse(source) {
    if (typeof source !== "string") throw new TypeError("CSV input must be text.");
    const rows = [];
    let row = [];
    let cell = "";
    let state = "field";

    for (let i = 0; i < source.length; i += 1) {
      const character = source[i];

      if (state === "quoted") {
        if (character === '"') {
          if (source[i + 1] === '"') {
            cell += '"';
            i += 1;
          } else {
            state = "after-quote";
          }
        } else {
          cell += character;
        }
        continue;
      }

      if (state === "after-quote") {
        if (character === ",") {
          row.push(cell);
          cell = "";
          state = "field";
        } else if (character === "\n") {
          pushRecord(rows, row, cell.replace(/\r$/, ""));
          row = [];
          cell = "";
          state = "field";
        } else if (character === "\r" && source[i + 1] === "\n") {
          pushRecord(rows, row, cell);
          row = [];
          cell = "";
          state = "field";
          i += 1;
        } else if (character === " " || character === "\t") {
          // Ignore whitespace after a closing quote; reject other trailing data.
        } else {
          throw new Error("Unexpected character after a closing quote at character " + (i + 1) + ".");
        }
        continue;
      }

      if (character === '"') {
        if (cell.length !== 0) {
          throw new Error("A quoted CSV field must start with a quote at character " + (i + 1) + ".");
        }
        state = "quoted";
      } else if (character === ",") {
        row.push(cell);
        cell = "";
      } else if (character === "\n") {
        pushRecord(rows, row, cell.replace(/\r$/, ""));
        row = [];
        cell = "";
      } else {
        cell += character;
      }
    }

    if (state === "quoted") throw new Error("CSV contains an unclosed quoted field.");
    row.push(cell.replace(/\r$/, ""));
    if (row.some((value) => value.trim() !== "")) rows.push(row);
    if (!rows.length) throw new Error("CSV is empty.");

    const headers = rows.shift().map((value) => norm(value).replace(/\s+/g, "_"));
    if (headers.some((value) => !value)) throw new Error("CSV contains an empty column heading.");
    if (new Set(headers).size !== headers.length) throw new Error("CSV contains duplicate column headings.");

    return rows.map((values, index) => {
      if (values.length > headers.length && values.slice(headers.length).some((value) => value.trim() !== "")) {
        throw new Error("CSV row " + (index + 2) + " has more values than the header.");
      }
      const record = { _row: index + 2 };
      headers.forEach((header, column) => {
        record[header] = String(values[column] ?? "").trim();
      });
      return record;
    });
  }

  function requireCols(rows, columns, label) {
    if (!rows.length) throw new Error(label + " CSV has no data rows.");
    const available = Object.keys(rows[0]);
    const missing = columns.filter((column) => !available.includes(column));
    if (missing.length) throw new Error(label + " CSV is missing columns: " + missing.join(", "));
  }

  function nextAction(code) {
    const actions = {
      INCOMPLETE_INVOICE: "Obtain the complete invoice identifiers.",
      POSSIBLE_DUPLICATE: "Check the invoice against the AP ledger before processing.",
      PO_LINE_NOT_FOUND: "Locate the PO line or confirm whether this is a non-PO invoice.",
      AMBIGUOUS_PO: "Have a reviewer identify the correct PO line.",
      SUPPLIER_MISMATCH: "Verify the supplier against the approved vendor and PO records.",
      QUANTITY_UNREADABLE: "Correct the quantity field in the source export.",
      QTY_OVER_ORDERED: "Check for an approved PO amendment or overbilling.",
      PRICE_UNREADABLE: "Correct the unit-price field in the source export.",
      CURRENCY_MISMATCH: "Confirm the invoice currency and approved currency basis.",
      CURRENCY_MISSING: "Confirm and populate the currency on both records.",
      PRICE_VARIANCE: "Check the contract, price list or approved price amendment.",
      RECEIPT_NOT_FOUND: "Locate the goods-receipt record or confirm the service acceptance evidence.",
      RECEIPT_UNREADABLE: "Correct the receipt quantity in the source export.",
      QTY_OVER_RECEIVED: "Verify delivery quantities and the goods-receipt record."
    };
    return actions[code] || "Review the source documents and record the resolution.";
  }

  function compositeKey(poNumber, sku) {
    return JSON.stringify([norm(poNumber), norm(sku)]);
  }

  function indexBy(rows, keyOf) {
    const index = new Map();
    for (const row of rows) {
      const key = keyOf(row);
      const bucket = index.get(key);
      if (bucket) bucket.push(row);
      else index.set(key, [row]);
    }
    return index;
  }

  function reconcile(invoices, purchaseOrders, receipts) {
    if (!Array.isArray(invoices) || !Array.isArray(purchaseOrders) || !Array.isArray(receipts)) {
      throw new TypeError("Invoices, purchase orders and receipts must be arrays.");
    }
    if (invoices.length > MAX_ROWS || purchaseOrders.length > MAX_ROWS || receipts.length > MAX_ROWS) {
      throw new Error("Maximum 50,000 rows per file.");
    }

    requireCols(invoices, ["invoice_number", "supplier", "po_number", "sku", "quantity", "unit_price", "currency"], "Invoices");
    requireCols(purchaseOrders, ["po_number", "supplier", "sku", "quantity", "unit_price", "currency"], "Purchase orders");
    if (receipts.length) requireCols(receipts, ["po_number", "supplier", "sku", "received_quantity"], "Receipts");

    // Build each index once: matching now scales with input rows, not invoices × PO rows.
    const purchaseOrderIndex = indexBy(purchaseOrders, (record) => compositeKey(record.po_number, record.sku));
    const receiptIndex = indexBy(receipts, (record) => compositeKey(record.po_number, record.sku));
    const findings = [];
    const seenInvoiceLines = new Set();

    for (const invoice of invoices) {
      const duplicateKey = JSON.stringify([norm(invoice.invoice_number), norm(invoice.sku)]);
      const base = {
        invoice: invoice.invoice_number || "Missing invoice number",
        po: invoice.po_number || "—",
        supplier: invoice.supplier || "—",
        sku: invoice.sku || "—",
        row: invoice._row,
        issues: []
      };

      if (!invoice.invoice_number || !invoice.supplier || !invoice.po_number || !invoice.sku) {
        base.issues.push({
          code: "INCOMPLETE_INVOICE",
          label: "Missing invoice identifiers",
          evidence: "One or more required invoice identifiers are blank."
        });
      }
      if (seenInvoiceLines.has(duplicateKey)) {
        base.issues.push({
          code: "POSSIBLE_DUPLICATE",
          label: "Repeated invoice line",
          evidence: "The same invoice number and SKU occur more than once in the invoice file."
        });
      }
      seenInvoiceLines.add(duplicateKey);

      const key = compositeKey(invoice.po_number, invoice.sku);
      const matches = purchaseOrderIndex.get(key) || [];
      if (matches.length === 0) {
        base.issues.push({
          code: "PO_LINE_NOT_FOUND",
          label: "PO line not found",
          evidence: "No purchase-order line matches this PO number and SKU."
        });
      } else if (matches.length > 1) {
        base.issues.push({
          code: "AMBIGUOUS_PO",
          label: "Ambiguous PO match",
          evidence: matches.length + " PO lines match; no automatic value comparison was made."
        });
      } else {
        const purchaseOrder = matches[0];
        if (norm(purchaseOrder.supplier) !== norm(invoice.supplier)) {
          base.issues.push({
            code: "SUPPLIER_MISMATCH",
            label: "Supplier mismatch",
            evidence: "Invoice supplier: " + invoice.supplier + "; PO supplier: " + purchaseOrder.supplier + "."
          });
        }

        const invoiceQuantity = num(invoice.quantity);
        const orderedQuantity = num(purchaseOrder.quantity);
        const invoicePrice = num(invoice.unit_price);
        const orderedPrice = num(purchaseOrder.unit_price);

        if (invoiceQuantity === null || orderedQuantity === null) {
          base.issues.push({
            code: "QUANTITY_UNREADABLE",
            label: "Quantity needs review",
            evidence: "Invoice or PO quantity is missing or not numeric."
          });
        } else if (invoiceQuantity > orderedQuantity) {
          base.issues.push({
            code: "QTY_OVER_ORDERED",
            label: "Quantity exceeds PO",
            evidence: "Invoice quantity " + invoiceQuantity + "; ordered quantity " + orderedQuantity + "."
          });
        }

        if (invoicePrice === null || orderedPrice === null) {
          base.issues.push({
            code: "PRICE_UNREADABLE",
            label: "Unit price needs review",
            evidence: "Invoice or PO unit price is missing or not numeric."
          });
        } else if (!norm(invoice.currency) || !norm(purchaseOrder.currency)) {
          base.issues.push({
            code: "CURRENCY_MISSING",
            label: "Currency missing",
            evidence: "Currency is blank on the invoice or PO. Monetary comparison withheld."
          });
        } else if (norm(invoice.currency) !== norm(purchaseOrder.currency)) {
          base.issues.push({
            code: "CURRENCY_MISMATCH",
            label: "Currency mismatch",
            evidence: "Invoice currency: " + invoice.currency + "; PO currency: " + purchaseOrder.currency + ". Monetary comparison withheld."
          });
        } else if (Math.abs(invoicePrice - orderedPrice) > PRICE_TOLERANCE) {
          base.issues.push({
            code: "PRICE_VARIANCE",
            label: "Unit price differs",
            evidence: "Invoice unit price " + invoicePrice + " " + invoice.currency + "; PO unit price " + orderedPrice + " " + purchaseOrder.currency + "."
          });
        }

        if (receipts.length) {
          const matchingReceipts = receiptIndex.get(key) || [];
          if (matchingReceipts.length === 0) {
            base.issues.push({
              code: "RECEIPT_NOT_FOUND",
              label: "Receipt not found",
              evidence: "No receipt line matches this PO number and SKU."
            });
          } else {
            const receiptQuantities = matchingReceipts.map((record) => num(record.received_quantity));
            if (receiptQuantities.some((quantity) => quantity === null)) {
              base.issues.push({
                code: "RECEIPT_UNREADABLE",
                label: "Receipt quantity needs review",
                evidence: "At least one matching receipt quantity is missing or not numeric."
              });
            } else if (invoiceQuantity !== null) {
              const receivedTotal = receiptQuantities.reduce((total, quantity) => total + quantity, 0);
              if (invoiceQuantity > receivedTotal) {
                base.issues.push({
                  code: "QTY_OVER_RECEIVED",
                  label: "Quantity exceeds receipts",
                  evidence: "Invoice quantity " + invoiceQuantity + "; recorded received quantity " + receivedTotal + "."
                });
              }
            }
          }
        }
      }

      for (const issue of base.issues) {
        findings.push({ ...base, ...issue, nextAction: nextAction(issue.code) });
      }
    }

    return findings;
  }

  return Object.freeze({ MAX_ROWS, csvParse, nextAction, norm, num, reconcile, requireCols });
});
