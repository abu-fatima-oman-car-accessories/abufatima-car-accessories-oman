# ABF BILLING PRO — Bulk Stock Import Requirements

Status: Planned feature (not yet implemented)

## Goal

Allow the shop owner to prepare stock in an Excel workbook and import many products into ABF Inventory in one controlled operation. Products imported into Inventory must also be selectable in the Billing screen from the same product catalogue.

## Excel template

Provide an in-app **Download Excel Template** action. The workbook should contain these columns:

| Column | Required | Notes |
|---|---:|---|
| Product Name | Yes | Human-readable product name |
| Category | Yes | Selectable or validated against supported categories |
| Brand | No | Product brand |
| Model / SKU | Recommended | SKU should be unique and used to detect existing products |
| Purchase Price (OMR) | Yes | Non-negative OMR amount |
| Selling Price (OMR) | Yes | Non-negative OMR amount |
| Quantity | Yes | Whole number, zero or greater |
| Notes | No | Optional product notes |

The importer should accept the generated .xlsx template and provide clear guidance for unsupported file types or invalid workbook structure.

## Import workflow

1. Download the Excel template from Inventory.
2. Fill in product rows in Excel.
3. Upload the workbook using **Import Excel**.
4. Parse and validate the entire workbook before writing any records.
5. Show a preview with row numbers, accepted rows, warnings, and errors.
6. Require the owner to confirm the import.
7. Apply valid rows as one controlled import operation; report the result and any skipped rows.

## Validation and duplicate handling

- Reject rows with missing product names, invalid categories, negative prices, or non-integer/negative quantities.
- Validate OMR amounts consistently to three decimal places.
- Detect duplicate SKU values within the uploaded workbook before import.
- When a non-empty SKU matches an existing product, do not create a second product row. Offer a clear merge preview that adds the imported quantity to the existing stock quantity; do not silently overwrite the existing product name, prices, brand, or category.
- If a row has no SKU, do not guess that it is the same product based only on a similar name. Flag possible matches for manual review.
- Do not modify existing stock until the owner confirms the preview.
- Never clear or replace the existing inventory as a side effect of importing.

## Billing integration

- Imported products must be available in the Billing product picker from the same canonical product catalogue.
- Selecting a product should fill its current selling price and show available stock.
- Completing a sale should reduce stock by the sold quantity.
- Prevent a sale that would make stock negative, unless a separately approved owner setting explicitly permits it.
- Editing or cancelling a sale must correctly reconcile stock movements to avoid double deduction or incorrect stock restoration.
- Store the product/SKU and unit price snapshot on each invoice line so historical invoices remain accurate if catalogue prices later change.

## Safety, backup, and auditability

- Create or require a downloadable backup before a bulk import.
- Use a transaction-like all-or-nothing write for the confirmed batch where the storage/database supports it.
- Record import date, source filename, imported row count, merged row count, rejected row count, and the user who confirmed it.
- Do not upload private credentials or service-role keys in the workbook or browser code.
- Test with a sample workbook and a copy of inventory before production use.

## Acceptance criteria

- The owner can download a usable .xlsx template.
- A populated workbook can be previewed without changing inventory.
- Invalid rows are clearly identified by Excel row number and reason.
- Duplicate SKUs are merged only after explicit confirmation, with quantities added and existing product details preserved.
- Imported products appear in Billing.
- Completed sales update stock accurately.
- Existing inventory and historical invoices remain intact.

## Scope note

This document records the approved future requirement only. The Excel template generator, workbook parser, import UI, database changes, stock movement ledger, and automated tests are not implemented by this specification commit.
