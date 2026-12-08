# ABF SMART PRO — PWA and Cloud Setup

## Current architecture
- Installable web app/PWA under `smart-pro/`; it can run on iPhone Safari and Windows browsers once deployed over HTTPS.
- Supabase project: `ABF-SMART-PRO` (`zuvjvhomjqgyvmutakqu`, ap-south-1).
- The browser uses the Supabase publishable key only. Never add a service_role or secret key to this repository.
- Local browser storage remains the immediate save location. After owner sign-in, the app writes a private JSON backup snapshot to `public.abf_owner_backups`.
- Structured owner-scoped tables now exist for products, customers, invoices, invoice items, stock movements, expenses and appointments.
- Row Level Security is enabled on all new business tables. Each signed-in account can access only rows whose `owner_id` matches its Auth user ID.
- `abf_create_invoice_with_stock(jsonb,jsonb)` creates an invoice and deducts stock in one database transaction. It rejects missing/insufficient stock.

## First-time account setup
1. Deploy this branch to an HTTPS origin before installing the PWA.
2. Open ABF SMART PRO > Settings & connections.
3. Check the prefilled Supabase Project URL and publishable key.
4. Enter the owner's email and choose a strong password, then select **Create owner account**.
5. If email confirmation is enabled, confirm the message sent by Supabase, then return to the app and select **Sign in & enable cloud sync**.
6. Select **Sync now**. The app stores a JSON snapshot for this signed-in account.

No account exists in the Supabase Auth project yet; the first owner account must be created through the app. Never send the password to anyone or paste it into ChatGPT.

## Existing local data
- Existing local records remain in the browser that already contains them.
- Sign in on that same browser to upload its current snapshot.
- On another device, sign in and use **Restore cloud backup** after taking a local backup first.
- Data stored in a different browser profile/device is not automatically discoverable. Export it from that device before moving it.

## Stock and billing
- Excel import accepts the app's import template columns: Product Name, Brand, Category, Quantity, Unit Cost, Selling Price, SKU and Notes.
- If Selling Price is blank, the import calculates Unit Cost × 2 (100% above cost).
- Blank or invalid quantities/costs are skipped for review rather than silently treated as zero.
- Stock invoice records use the atomic database function when the user is signed in. Without sign-in, the stock invoice is saved locally and deducted locally only.
- Stock-linked invoices are protected from direct edit/delete in the UI; use a return/adjustment workflow to preserve the stock ledger.

## Supabase Data API note
New public-schema tables may not be exposed to the Data API automatically. The migration grants the required authenticated privileges and enables RLS. If the app's REST calls return a schema-cache or table-not-found error, check Supabase Dashboard > Integrations > Data API and expose the required `public` tables/functions. Keep RLS enabled. See the official [RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security).

## PWA installation
- iPhone: open the deployed HTTPS URL in Safari > Share > Add to Home Screen.
- Windows: open the deployed HTTPS URL in Edge or Chrome and use the browser's Install App option when offered.
- The current development branch is not the live website. Do not change the production branch until the app has been reviewed and tested.

## Current limitations / next work
- The first multilingual pass translates main navigation and section headings; full form, invoice and report translation still needs completion.
- The stock invoice screen currently supports one stock product per invoice. Multi-line invoices, returns, discounts, tax, and stock adjustment screens need a later pass.
- The app has not yet been deployed to a public HTTPS app URL or tested end-to-end with a newly created Auth user.
- The stock workbook's currency is not explicitly stated, and one product has a blank quantity. Confirm these before loading the 794 rows into the live cloud catalogue.
