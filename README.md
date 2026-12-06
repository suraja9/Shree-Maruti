# Shree-Maruti

React Native (Expo) Android Invoice Management Application for **Shree Maruti** (`frontend/`), plus starter Node.js Express backend (`backend/`).

## Features (`frontend/`)
- Animated startup truck loader (`0%`–`100%`) and Shree Maruti branded login
- Business dashboard with invoiced revenue KPIs, SVG charts, and recent invoices
- Dynamic multi-shipment invoice creation with precise paise GST math (CGST/SGST & IGST), preview, draft editing, and invoice duplication
- Searchable invoice history, PDF generation/download (`expo-print` / `expo-file-system`), and native Android sharing (`expo-sharing`)
- Customer management (GSTIN validation, active/inactive status)
- Financial & GST reports with PDF and Excel-compatible CSV export
- Configurable Company, Bank, Invoice Tax, and Hostinger backend URL settings

## Run Frontend Locally
```bash
cd frontend
npm install
npx expo start
```

## Build Android APK (EAS)
`frontend/app.json` (`com.shreemaruti.invoices`) and `frontend/eas.json` (`preview` profile with `buildType: "apk"`) are configured:
```bash
cd frontend
npx eas-cli@latest build -p android --profile preview
```
