# Shree-Maruti

React Native (Expo) Android Invoice Management Application for **Shree Maruti** (`frontend/`), with a shared Supabase database (`backend/`).

## Features (`frontend/`)
- Shree Maruti app icon and navy splash screen (held until saved data is loaded, then fades out) and branded login
- Business dashboard with invoiced revenue KPIs, outstanding (unpaid) total, SVG charts, and recent invoices
- Dynamic multi-shipment invoice creation with precise paise GST math (CGST/SGST & IGST), preview, draft editing, and invoice duplication
- New shipment rows copy the date, mode and remarks of the row above; a docket number already billed on another invoice is flagged before saving
- Place of supply is filled in as the customer's state from their GSTIN (e.g. `WEST BENGAL (19)`)
- Invoice numbers are given when an invoice is finalized (drafts have none and can be deleted); finalized invoices are locked and can be cancelled
- Mark finalized invoices as paid; the Customers list shows what each customer still owes
- Searchable invoice history, PDF generation and preview (`expo-print`), and sharing or saving to Files/Drive via the Android share sheet (`expo-sharing`)
- Customer management (GSTIN validation, active/inactive status)
- Financial & GST reports with This Month / Last Month / This FY shortcuts, PDF and Excel-compatible CSV export
- Configurable Company, Bank and Invoice Tax settings
- Owner and staff accounts (with Supabase): everyone shares the same customers and invoices; only the owner changes settings and cancels invoices; every change is logged
- Loading placeholders, a no-internet banner, ripple and light vibration, screen transitions, and the phone's "remove animations" setting is followed

## Where Data Is Kept
- **With Supabase** (the two keys set, see [backend/README.md](backend/README.md)): invoices, customers
  and settings are kept online and shared by the owner and staff. Everyone signs in with an email and
  password. The database gives invoice numbers and enforces the invoice rules. The free plan keeps no
  backups, so the owner should use **Settings → Back Up Data** every week.
- **Without Supabase:** everything is saved in one file on the phone (browser storage on web), for one
  phone only. **Settings → Back Up Data** shares that file. Keep copies somewhere safe, because the data
  is gone if the phone is lost or the app is uninstalled. Release builds start empty; development builds
  (`npx expo start`) start with demo data.

The app opens only after the phone's screen lock (fingerprint, PIN or pattern), again after 5 minutes
in the background, and before bank details are changed. The web preview is not locked.

## Run Frontend Locally
```bash
cd frontend
npm install
npx expo start
```

## Run Tests
Money/GST math, invoice numbering and status rules, payments, docket checks, saving data on the phone, reports,
the Supabase database (`backend/schema.sql` on a real Postgres engine, PGlite) and the app running against it
(Node's built-in test runner, Node 22.13+):
```bash
cd frontend
npm test
```

## Build Android APK (EAS)
`frontend/app.json` (`com.shreemaruti.invoices`) and `frontend/eas.json` (`preview` profile with `buildType: "apk"`) are configured.
To share data between phones, first fill the two Supabase keys in `frontend/eas.json` ([backend/README.md](backend/README.md)):
```bash
cd frontend
npx eas-cli@latest build -p android --profile preview
```
