# Draftmark — Freelance Invoice Generator & Tracker

Draftmark is a full-featured freelance invoicing workspace that pairs a **split-screen invoice editor and live print-ready A4 preview** with **vector PDF export** and a **status-driven invoice tracker** (`Draft`, `Sent`, `Paid`). It works immediately in the browser using local storage and optionally syncs your invoices, line items, and business defaults to **Firebase Firestore** via **Google Sign-In**.

---

## Key Features

- **Split-Screen Invoice Generator**: Edit invoice numbers, currencies (`USD`, `EUR`, `GBP`, `CAD`, `AUD`, `JPY`), issue/due dates (`Net 15` / `Net 30` shortcuts), sender details, client billing details, line items (add, reorder, remove), percentage or fixed discounts, tax rate, payment terms, and client notes on the left while watching an A4 print-ready sheet update in real time on the right.
- **Vector PDF Export & Browser Print**: Generates crisp, selectable-text A4 `.pdf` files client-side with `jsPDF` (including multi-page overflow handling) and supports direct printing via `@media print` stylesheets.
- **Invoice Tracker (`Draft` / `Sent` / `Paid`)**: Displays collected, awaiting-payment, and unbilled summary totals with overdue detection, status filter tabs, live search across invoice numbers/clients, one-click status transitions (`Mark Sent`, `Mark Paid`), PDF download, duplication as draft, and two-step delete confirmation.
- **Business Profile Defaults**: Save default studio name, contact info, address, Tax ID/EIN/VAT, default currency, default tax rate, and payment instructions to pre-fill new invoices.
- **Cloud Sync & Hardened Security**: Authenticates with Google (`signInWithPopup`), persists data under owner-scoped Firestore collections (`/users/{uid}/invoices`, `/items` subcollection, `/profile/business`), and supports importing pre-existing local drafts into the cloud on first sign-in.

---

## Languages, Tools & Libraries Used

### Languages
| Language | Purpose |
| :--- | :--- |
| **TypeScript (`^7.0.2`)** | Strict type-safe application logic, schema validation constants, financial math, and React components |
| **HTML5 & CSS3** | Document structure, Tailwind v4 `@theme` font tokens, tabular numeral utilities, and `@media print` A4 page rules |
| **Firestore Security Rules DSL (`rules_version = '2'`)** | Owner isolation, field-level validation blueprints, state transition guards, and subcollection access control |
| **JSON** | Data schema blueprint (`firebase-blueprint.json`), Firebase client config, and project manifests |

### Frameworks, SDKs & Tools
| Tool / Library | Version | Role in App |
| :--- | :--- | :--- |
| **React & React DOM** | `^19.0.1` | Component UI architecture, live reactive preview state, and error boundaries |
| **Vite** | `^8.3.0` | Dev server (port `3000`) and production bundler with `@vitejs/plugin-react` (`^6.1.1`) |
| **Tailwind CSS** | `^4.3.3` | Utility-first styling via `@tailwindcss/vite` (`^4.3.3`) and `autoprefixer` (`^10.4.21`) |
| **Firebase Web SDK** | `^13.5.1` | Google Authentication (`signInWithPopup`, `onAuthStateChanged`) and Cloud Firestore (`writeBatch`, `getDocs`, `updateDoc`, `serverTimestamp`) |
| **jsPDF** | `^4.2.1` | Client-side vector A4 PDF generation matching the live preview layout |
| **Lucide React** | `^0.546.0` | Minimalist UI icons for navigation, status markers, and row actions |
| **ESLint & Firebase Rules Plugin** | `^10.17.0` / `^0.0.2` | Security rules linting via `@firebase/eslint-plugin-security-rules` |
| **Google Fonts** | — | `Plus Jakarta Sans` (display/headings), `DM Sans` (body), and `JetBrains Mono` (tabular currency & invoice codes) |

---

## Application Walkthrough

### 1. Creating & Previewing an Invoice (`Editor` View)
1. Click **New Invoice** in the top navigation bar (or open an existing invoice from the tracker).
2. In the left pane, set the **Invoice number**, **Currency**, **Issue date**, and **Due date** (or click `Net 15` / `Net 30`).
3. Fill in **From** (or click **Use profile defaults**) and **Bill to** client details.
4. Add **Line items** with description, quantity, and unit rate; reorder rows with the up/down arrows or remove rows.
5. Configure **Discount** (`%` or fixed currency amount) and **Tax rate (%)**, plus **Payment terms** and **Notes**.
6. Every edit updates the **Print-ready preview** on the right immediately. Click **Export PDF** to download a vector `.pdf` file or **Print** for native browser printing.
7. Click **Save Invoice** to persist to local storage or your signed-in Firestore account.

### 2. Tracking Statuses (`Invoices` View)
1. Switch to **Invoices** in the top navigation bar.
2. Review the top summary strip for **Collected (Paid)**, **Awaiting payment (Sent)** (with automatic overdue count when `dueDate < today`), and **Unbilled (Draft)** totals.
3. Filter by **All**, **Draft**, **Sent**, or **Paid** tabs, or search by invoice number, client name, company, or email.
4. Advance invoice status directly from row actions (`Mark Sent` -> `Mark Paid`), export PDFs directly from the ledger, duplicate any invoice as a fresh draft, or delete entries.
   - *Note*: Once an invoice reaches `Paid`, financial fields and line items are locked to preserve records; use **Duplicate as Draft** to create a revised version.

### 3. Configuring Studio Defaults (`Profile` View)
1. Open **Profile** in the top bar.
2. Update your default business name, sender name, billing email, phone, address, Tax ID, default currency, default tax rate, and payment instructions.
3. Click **Save Profile** so future invoices automatically inherit these defaults.

### 4. Cloud Sync (Google Sign-In)
1. Click **Sign in with Google** in the workspace strip below the header.
2. If you drafted invoices locally before signing in and your cloud workspace is empty, click **Import N local invoices** to upload them to Firestore.

---

## Screenshots & Video Walkthrough

> **Note on media capture:** This workspace environment does not include a headless browser (`chromium` / `playwright`) to capture live rendered screenshots or record screen video automatically. Once running the app locally (`npm run dev`), capture screenshots and a walkthrough clip into `docs/media/` using the paths below so they render automatically here.

### Screenshots
| View | Preview Path | Description |
| :--- | :--- | :--- |
| **Split-Screen Editor & Live Preview** | `![Invoice Editor and Print Preview](docs/media/editor-preview.png)` | Left-hand structured invoice form paired with the right-hand A4 print-ready sheet |
| **Invoice Tracker Ledger** | `![Invoice Tracker Dashboard](docs/media/invoice-tracker.png)` | Summary totals strip, Draft/Sent/Paid filter tabs, search bar, and action table |
| **Business Profile Settings** | `![Business Profile Settings](docs/media/business-profile.png)` | Default studio details, tax rate, currency, and payment instructions form |

### Video Walkthrough
- **Walkthrough Clip**: [`docs/media/walkthrough.mp4`](docs/media/walkthrough.mp4)
- **Suggested Recording Flow (60–90s)**:
  1. Start on **Invoices** showing Draft, Sent, and Paid summary totals and filter tabs.
  2. Click **New Invoice**, enter client info, add 2–3 line items, apply a discount and tax, and show the live A4 preview updating on the right.
  3. Click **Export PDF** and open the generated `.pdf` file.
  4. Return to **Invoices**, click **Mark Sent** then **Mark Paid**, and demonstrate **Sign in with Google** cloud sync.
- **Convert a screen recording to MP4/GIF** (with `ffmpeg`, pre-installed in this environment):
  ```bash
  ffmpeg -i raw-recording.webm -c:v libx264 -pix_fmt yuv420p -movflags +faststart docs/media/walkthrough.mp4
  ```

---

## Project Structure

```text
├── firebase-blueprint.json        # Firestore entities & collection path schema
├── firebase-applet-config.json    # Provisioned Firebase project & database ID config
├── firestore.rules                # Hardened owner-scoped Firestore security rules
├── firestore.rules.test.ts        # Adversarial ("Dirty Dozen") emulator test suite
├── security_spec.md               # Data invariants & security audit specification
├── eslint.config.mjs              # ESLint config with @firebase/eslint-plugin-security-rules
├── index.html                     # HTML entry point & Google Fonts links
├── metadata.json                  # App manifest
├── package.json                   # Dependencies and npm scripts
└── src/
    ├── App.tsx                    # Top bar navigation, auth gate, and workspace state
    ├── index.css                  # Tailwind v4 setup, font theme tokens, print CSS
    ├── main.tsx                   # React root mount
    ├── types/
    │   └── invoice.ts             # Data interfaces, schema limits, and totals math
    ├── lib/
    │   ├── firebase.ts            # Firebase initialization, testConnection, error wrapper
    │   ├── invoiceService.ts      # Firestore CRUD batches & localStorage fallback
    │   └── pdfExport.ts           # Vector A4 PDF generator via jsPDF
    └── components/
        ├── BusinessProfileView.tsx
        ├── ErrorBoundary.tsx
        ├── InvoiceEditor.tsx
        ├── InvoicePreview.tsx
        ├── InvoiceTracker.tsx
        └── StatusBadge.tsx
```

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Start Vite development server on port 3000
npm run dev

# Type-check with TypeScript
npm run lint

# Build production bundle
npm run build

# Lint Firestore security rules
npx eslint firestore.rules
```
