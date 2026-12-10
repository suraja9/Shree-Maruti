# Shree-Maruti

React Native (Expo) Android Invoice Management Application for **Shree Maruti** (`frontend/`), plus starter Node.js Express backend (`backend/`).

## Features (`frontend/`)
- Animated startup truck loader (`0%`–`100%`) and Shree Maruti branded login
- Business dashboard with invoiced revenue KPIs, SVG charts, and recent invoices
- Dynamic multi-shipment invoice creation with precise paise GST math (CGST/SGST & IGST), preview, draft editing, and invoice duplication
- Invoice numbers are given when an invoice is finalized (drafts have none and can be deleted); finalized invoices are locked and can be cancelled
- Searchable invoice history, PDF generation and preview (`expo-print`), and sharing or saving to Files/Drive via the Android share sheet (`expo-sharing`)
- Customer management (GSTIN validation, active/inactive status)
- Financial & GST reports with PDF and Excel-compatible CSV export
- Configurable Company, Bank, Invoice Tax, and Hostinger backend URL settings

## Run Frontend Locally
```bash
cd frontend
npm install
npx expo start
```

## Run Tests
Money/GST math, invoice numbering and status rules, and reports (Node's built-in test runner, Node 22.13+):
```bash
cd frontend
npm test
```

## Build Android APK (EAS)
`frontend/app.json` (`com.shreemaruti.invoices`) and `frontend/eas.json` (`preview` profile with `buildType: "apk"`) are configured:
```bash
cd frontend
npx eas-cli@latest build -p android --profile preview
```
