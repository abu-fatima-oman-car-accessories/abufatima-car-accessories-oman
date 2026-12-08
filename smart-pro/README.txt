ABF SMART PRO v1.4 — Installable PWA + Supabase Cloud

APP LOCATION
- Source folder: smart-pro/
- Development branch: abf-billing-pro-development-2026-12-08
- This branch is not the live storefront. Publish only after review.
- PWA manifest and service worker are included. Deploy over HTTPS before installation.

IPHONE INSTALL
1. Open the deployed HTTPS app URL in Safari.
2. Tap Share > Add to Home Screen > Add.
3. Open ABF SMART PRO from the Home Screen.
4. Use normal Safari mode, not Private Browsing.

WINDOWS INSTALL
1. Open the deployed HTTPS app URL in Edge or Chrome.
2. Use the browser's Install App option when offered.

SUPABASE CLOUD
- Existing project: ABF-SMART-PRO (ap-south-1).
- Project URL and publishable key are prefilled in Settings.
- The publishable key is intended for browser use with RLS; never add a service_role or secret key.
- Use Settings > Create owner account. If email confirmation is required, confirm the email, then sign in.
- Sign in enables automatic JSON snapshot backup to public.abf_owner_backups.
- Select Sync now for an immediate snapshot; Restore cloud backup replaces this browser's current local records, so download a local backup first.
- Passwords are not written to the app's local configuration.

DATA SECURITY
- New business tables use Row Level Security and owner_id = auth.uid() policies.
- The invoice stock deduction function runs as the signed-in user (SECURITY INVOKER).
- Never share the owner password, Supabase secret key, service_role key, or Google client secret.
- Database schema migration is in supabase/migrations/20261208000100_abf_smart_pro_cloud.sql.

STOCK AND BILLING
- Excel import accepts the supplied ABF import workbook.
- Blank quantities or costs are excluded for review; they are not silently converted to zero.
- Missing Selling Price is calculated as Unit Cost × 2 (100% above cost).
- The Stock invoice screen supports one inventory product per invoice and checks available quantity.
- With a signed-in account, invoice creation and stock deduction are performed atomically in Supabase.
- Without sign-in, stock invoices are stored and deducted locally only.
- Stock-linked invoices cannot be edited/deleted directly; a return/adjustment flow is needed to preserve the ledger.

LANGUAGES
- Main navigation and section headings can cycle through English, Malayalam and Arabic.
- Full translation of every form, invoice, print layout and report is still in progress.

EXISTING DATA
- Existing local browser data remains in that browser. Sign in on that same device to upload its backup snapshot.
- Data in another browser/device must be exported there before moving.
- Supabase project currently had no Auth users and no business rows at the time of setup. Create the owner account before using cloud sync.

IMPORTANT LIMITATIONS
- App changes are on the development branch and have not been published to a public HTTPS URL.
- End-to-end Auth, browser cloud sync, Excel import and stock invoice tests still need to be completed with the owner's account.
- Workbook currency is not explicitly labelled and one source product has a blank quantity. Confirm currency and review the skipped row before bulk loading the catalogue.
- The hosted storefront homepage and production branch have not been changed.
