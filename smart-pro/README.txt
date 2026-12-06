ABF SMART PRO v1.3 — iPhone 15 Pro Edition

INSTALL ON IPHONE 15 PRO
1. Publish this folder to an HTTPS website.
2. On iPhone, open the HTTPS URL in Safari (not an in-app browser).
3. Tap Share > Add to Home Screen > Add.
4. Open ABF SMART PRO from the Home Screen.
5. Use normal Safari mode, not Private Browsing.

GOOGLE DRIVE SETUP
1. Create a Google Cloud project and enable Google Drive API.
2. Create an OAuth Client ID of type Web application.
3. Add the deployed HTTPS origin to Authorized JavaScript origins.
4. In ABF SMART PRO > Settings, enter the OAuth Web Client ID and tap Connect Google Drive.
5. Reconnect if the Google access token expires.
6. The app writes a JSON backup file named ABF-SMART-PRO-auto-backup.json in the connected Drive.

SUPABASE SETUP
1. Create/use a Supabase project and enable Email/Password authentication.
2. Create the owner user in Supabase Authentication.
3. Run supabase_setup.sql in the Supabase SQL Editor.
4. In app Settings, enter Project URL, publishable key, owner email and password, then tap Sign in & enable cloud sync.
5. Local browser storage is the immediate save location; Supabase syncs a JSON backup snapshot.
6. Never use a service_role/secret key in the browser.

IMPORTANT
- Cloud services are not pre-connected; configure Google OAuth and Supabase first.
- The cloud copy is a backup snapshot, not a live multi-user database.
- Internet is required for cloud backup and restore.
- Keep a separate export before restoring cloud data.
- Do not publish private keys, service_role keys, Google client secrets or passwords.
- The hosted app is placed under /smart-pro/ so the ABF storefront homepage is not replaced.
