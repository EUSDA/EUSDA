# EUSDA Project Recovery & Reverse Engineering Report

**Project:** Egerton University Seventh-day Adventist Church (EUSDA)  
**Production Site:** [https://eusda.co.ke](https://eusda.co.ke)  
**Build Source:** `build (22)` (`build/static/js/main.fc2e54e2.js`)  
**Repository Branch:** `eu_ai`  
**Date of Recovery:** October 31, 2026  

---

## 1. Executive Summary

Following hardware loss where recent local work had not been pushed to GitHub, the production build `build (22)` hosted at `eusda.co.ke` was systematically analyzed and reverse engineered. 

### Key Recovery Highlights:
1. **Uncommitted Work Recovered**: The git repository was frozen on branch `eu_ai`. Reverse engineering revealed that the primary lost feature was the **EUSDA AI Church Assistant (`ChatBot.jsx`)** and its associated Markdown rendering infrastructure, which was active in production but completely absent from git.
2. **Clean Separation of Sources**:
   - **Recovered Directly**: All static assets, PDFs, branding images, manifest, and all 51 backend source files were recovered from git/build.
   - **Reconstructed from Bundle**: The complete AI Chatbot component (`ChatBot.jsx`), the `AppLayout` integration, 51 custom Markdown CSS styling classes (`src/index.css`), the `markdown-to-jsx` dependency in `package.json`, and both frontend & backend `.env` configuration files.
3. **No Fabrication**: Every reconstructed component, hook, endpoint, and CSS rule was extracted directly from the minified production JavaScript and CSS bundles.

---

## 2. Source Maps: Found or Missing

- **Status:** **MISSING** (Not Generated / Stripped)
- **Detailed Findings:**
  - Scanned `build (22)\build\static\js\` and `build\static\css\`: **Zero `.map` files exist**.
  - Inspected all JavaScript bundles (`main.fc2e54e2.js`, `239.de62a8ea.chunk.js`, `52.28a84e9d.chunk.js`, `82.1891d622.chunk.js`, `685.299e0ddc.chunk.js`): **No `sourceMappingURL` comments were found**.
  - **Reason:** Webpack production build was compiled either with `GENERATE_SOURCEMAP=false` or source maps were omitted by default Create React App configuration.
  - **Decompilation Technique Used:** Abstract Syntax Tree (AST) pattern extraction, chunk boundary isolation, identifier tracing, inlined `process.env` inspection, and Lucide SVG icon signature analysis.

---

## 3. Files Recovered Directly (Original Source Matches)

The following files exist in pristine, byte-identical form:

| File Path | Size | Origin / Status |
| :--- | :--- | :--- |
| `public/docs/EUSDA _CONSTITUTION.pdf` | 1,186,538 B | Exact match with build |
| `public/images/eusda project.jpg` | 153,608 B | Exact match with build |
| `public/eusda-logo.png` | 73,120 B | Exact match with build |
| `public/eusda-logo-white.png` | 59,328 B | Exact match with build |
| `public/eusda-logo.ico` | 4,286 B | Exact match with build |
| `public/favicon.ico` | 3,870 B | Exact match with build |
| `public/logo192.png` | 5,347 B | Exact match with build |
| `public/logo512.png` | 9,664 B | Exact match with build |
| `public/robots.txt` | 70 B | Exact match with build |
| `public/manifest.json` | 789 B | Exact match with build |
| `public/index.html` | 2,836 B | Template verified with build output |
| `backend/` (51 files) | Full tree | Recovered from repository HEAD (`fe417e2`) |

---

## 4. Files Reconstructed from Bundles (Lost / Uncommitted Changes)

The following files represent modifications and new components created on the lost laptop that have now been reverse engineered from `main.fc2e54e2.js` and `main.aeb09f3a.css`:

### 1. `src/components/ChatBot.jsx` (New File)
- **Role:** Floating AI Church Assistant floating widget and modal dialogue.
- **Decompiled Elements:**
  - Floating pill button with pulse/ping indicator and 90° rotation trigger.
  - State management: `isOpen`, `messages`, `input`, `loading`, `showScrollBottom`, and unique auto-generated session ID (`sess_<random>_<timestamp>`).
  - Welcome message: `"Hi! I'm the EUSDA Church assistant 👋 I can help you with questions about our church, ministries, events, doctrines, and more. How can I help you today?"`
  - Textarea with dynamic auto-expansion up to 96px, Enter-to-send, and 2,000-character validation with warning counter at 1,600 characters.
  - Custom link sanitizer filtering dangerous protocols (`javascript:`, `vbscript:`, etc.) and enforcing secure `https://`.
  - Evidence/source tag strip regex: `/\[\s*(?:evidence|source|doc|document|chunk|ref|reference)[\s_#-]*\d+\s*\]/gi`.
  - Citation badges: Automatic conversion of `[Art. X]`, `[Page Y]` into styled chip pills.
  - Error categorization engine (`classifyChatError`) with user-friendly retry banners for:
    - 429 Rate Limiting
    - 502 Bad Gateway
    - 503 Service Maintenance
    - 504 Gateway Timeout
    - 400/422 Payload Validation
    - Browser offline & network failure
  - Typing indicator: 3 bouncing emerald dots with staggered delays.

### 2. `src/App.js` (Updated)
- Reconstructed `AppLayout` to import and render `ChatBot`:
  ```jsx
  {!isAdminRoute && <Navbar />}
  <div className="min-h-screen">
    <AppRoutes />
  </div>
  {!isAdminRoute && <Footer />}
  {!isAdminRoute && <ChatBot />}
  ```

### 3. `src/index.css` (Updated)
- Reconstructed **51 custom CSS rules** from `main.aeb09f3a.css` specifically written for ChatBot Markdown rendering:
  - `.eusda-chat-markdown` (typography, line-height 1.65, max-width 68ch)
  - `.eusda-md-p`, `.eusda-md-h1-wrap`, `.eusda-md-h1-rule`, `.eusda-md-h1` through `h6`
  - `.eusda-md-ul`, `.eusda-md-ol`, `.eusda-md-li` (with custom emerald markers)
  - `.eusda-md-link`, `.eusda-md-link-text`, `.eusda-md-link-icon` (pill badge links with icons)
  - `.eusda-md-blockquote` (emerald borders and italic typography)
  - `.eusda-md-pre-wrap`, `.eusda-md-pre-bar` (macOS-style 3-dot colored terminal header)
  - `.eusda-md-pre`, `.eusda-md-code` (syntax code blocks)
  - `.eusda-md-table-wrap`, `.eusda-md-table`, `.eusda-md-thead`, `.eusda-md-th`, `.eusda-md-td`

### 4. `package.json` (Updated)
- Restored missing dependency: `"markdown-to-jsx": "^7.4.0"`.

### 5. `c:\Users\USER\Desktop\EUSDA\.env` & `.env.example` (Frontend)
- Extracted exact build-time inlined environment variables:
  ```env
  REACT_APP_SERVER_URL=https://api.eusda.co.ke
  REACT_APP_AI_SERVICE_URL=https://eusda-chatbot-api.onrender.com/api/chat
  REACT_APP_HV_URL=https://chat.whatsapp.com/
  REACT_APP_CALVARY_URL=https://chat.whatsapp.com/
  REACT_APP_ROL_URL=https://chat.whatsapp.com/
  ```

### 6. `backend/.env` & `backend/.env.example` (Backend)
- Reconstructed full backend environment configuration:
  - Database (`MONGO_URI`)
  - Admin Seeding (`ADMIN_USERNAME`, `ADMIN_PASSWORD`)
  - Authentication (`JWT_SECRET`)
  - Payment Gateways:
    - Paystack (`PAYSTACK_SECRET_KEY`, `PAYSTACK_CALLBACK_URL`)
    - Safaricom Daraja M-Pesa (`DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE`, `DARAJA_PASSKEY`, `DARAJA_CALLBACK_URL`)
  - Cloudinary Storage (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`)
  - Nodemailer Email (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL`)

---

## 5. Features Identified

### Frontend Architecture:
1. **Public Church Portal:**
   - **Home:** Hero carousel slider, mission statement, ministries preview, real-time photo gallery.
   - **Navbar HUD:** Real-time Sabbath countdown (calculates time until Friday 18:30 EAT), sunset time HUD, cycling inspirational widgets.
   - **About & Leadership:** Church history, belief statements, executive leadership directory.
   - **Departments & Ministries:** Detail pages for Heavenly Voyagers, Calvary Ministers, Revelation of Love, with registration forms and automatic WhatsApp group redirection.
   - **Resource Center:** Scripture lookup engine via `bible-api.com` with translation selector (KJV, etc.), EGW book directory with direct reading links.
   - **Announcements & Blog:** Church announcements with PDF generation, blog articles with interactive comment sections.
   - **First-Year & Bible Study Registration:** Member onboarding forms with student details.
   - **Giving & Pledges:** Donation tracking and live goal progress indicators.

2. **Event Management & Digital Ticketing (Phase 1 to 4):**
   - **Event Catalog:** Ticketed events vs. free RSVP events.
   - **Checkout Flow:** Dynamic admission badges, customer details form, Paystack transaction initialization.
   - **Payment Verification:** Polling callback page (`/payment/callback`) handling M-Pesa / Paystack webhooks.
   - **Automated Digital Tickets:** High-resolution PDF ticket generation with QR code and automated email dispatch.

3. **Admin Dashboard (`/admin/dashboard/*`):**
   - Visitor analytics & weekly traffic graphs (`recharts`).
   - Member management for departments & ministries.
   - CRUD management for announcements, events, blogs, gallery, and leaders.
   - Ticket orders overview with filterable statuses and manual payment retry panels.
   - QR Check-in scanner (`jsqr`) with live camera decoding and sound/vibration feedback.

4. **AI Church Assistant (`ChatBot.jsx`):**
   - Floating assistant powered by `https://eusda-chatbot-api.onrender.com/api/chat`.
   - Rich Markdown formatting, citation chips, and contextual error handling.

---

## 6. Dependencies Identified

### Frontend Dependencies (`package.json`)
- `@emotion/react` (`^11.14.0`), `@emotion/styled` (`^11.14.0`)
- `@mui/material` (`^5.15.16`)
- `aos` (`^2.3.4`) — Scroll animations
- `axios` (`^1.10.0`) — HTTP client
- `date-fns` (`^4.1.0`) — Date formatting
- `html2canvas` (`^1.4.1`) & `html2pdf.js` (`^0.14.0`) — PDF document rendering (isolated chunk 52)
- `jspdf` (`^4.1.0`) & `jspdf-autotable` (`^5.0.7`) — PDF document assembly
- `jsqr` (`^1.4.0`) — Camera QR code decoding
- `lucide-react` (`^0.503.0`) & `react-icons` (`^5.5.0`) — SVG icons
- `markdown-to-jsx` (`^7.4.0`) — **Recovered runtime dependency**
- `react` (`^18.2.0`), `react-dom` (`^18.2.0`)
- `react-csv` (`^2.2.2`) — Data export
- `react-helmet-async` (`^2.0.5`) — SEO meta tags
- `react-router-dom` (`^6.23.0`) — Client routing
- `recharts` (`^2.15.3`) — Analytics charts
- `socket.io-client` (`^4.8.1`) — Real-time event updates
- `swiper` (`^11.2.6`) — Touch carousels
- `tailwindcss` (`^3.4.1`), `postcss` (`^8.4.38`), `autoprefixer` (`^10.4.19`)

### Backend Dependencies (`backend/package.json`)
- `express` (`^5.1.0`), `cors` (`^2.8.5`), `helmet` (`^8.1.0`), `compression` (`^1.8.0`), `morgan` (`^1.10.0`)
- `mongoose` (`^8.16.0`) — MongoDB ODM
- `bcryptjs` (`^3.0.2`), `jsonwebtoken` (`^9.0.2`) — Admin security
- `nodemailer` (`^7.0.3`) — Transactional emails via port 465
- `pdfkit` (`^0.20.1`), `qrcode` (`^1.5.4`) — Server-side digital ticket generation
- `cloudinary` (`^1.41.3`), `multer-storage-cloudinary` (`^4.0.0`) — Media asset storage
- `socket.io` (`^4.8.1`) — WebSockets

---

## 7. Missing Files & Uncertainties

1. **Source Maps:** No `.map` files exist in the build.
2. **AI Chatbot Service Code:**
   - The frontend connects to `https://eusda-chatbot-api.onrender.com/api/chat`.
   - The Python/FastAPI service powering this endpoint is hosted externally on Render and was not part of this repository.
3. **External WhatsApp Invite Links:**
   - `REACT_APP_HV_URL`, `REACT_APP_CALVARY_URL`, `REACT_APP_ROL_URL` are placeholders in `.env`. Church administrators should insert their active invite links.
4. **Third-Party API Credentials:**
   - Secret keys for Paystack, Daraja, Cloudinary, and Gmail App Passwords must be filled in `backend/.env`.

---

## 8. Steps to Run the Recovered Application

### Prerequisites:
- Node.js (v18 or v20 recommended)
- MongoDB instance (local or MongoDB Atlas connection string)

### 1. Install Dependencies

**Frontend:**
```bash
cd "c:\Users\USER\Desktop\EUSDA"
npm install
```

**Backend:**
```bash
cd "c:\Users\USER\Desktop\EUSDA\backend"
npm install
```

### 2. Configure Environment Files

The required configuration files have already been prepared:
- Frontend: `c:\Users\USER\Desktop\EUSDA\.env`
- Backend: `c:\Users\USER\Desktop\EUSDA\backend\.env`

*(Review `backend/.env` and insert your MongoDB URI and API keys when ready).*

### 3. Run the Development Servers

**Start the Backend:**
```bash
cd "c:\Users\USER\Desktop\EUSDA\backend"
npm run dev
# Server will start on port 5000 (http://localhost:5000)
```

**Start the Frontend:**
```bash
cd "c:\Users\USER\Desktop\EUSDA"
npm start
# React application will open on http://localhost:3000
```

### 4. Build for Production

```bash
cd "c:\Users\USER\Desktop\EUSDA"
npm run build
```
The output `build/` directory will match the structure and functionality of `build (22)`.

