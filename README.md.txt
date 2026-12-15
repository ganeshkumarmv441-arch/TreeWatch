# TreeWatch — Smart Tree Monitoring, Mapping & QR Registry

TreeWatch is a responsive multi-page web application for registering, mapping, screening, and tracking urban and campus trees using interactive Leaflet maps, parallel reverse-geocoding, printable QR field tags, camera-based QR scanning, and photo-based tree disease screening with Google Lens integration.

---

## 1. Project File Structure

Ensure all 8 files remain in the same root directory:
1. `index.html` — Landing page with feature overview, workflow highlights, and portal navigation.
2. `user-login.html` — Community User sign-in and account registration page.
3. `admin-login.html` — Administrator sign-in and Super Admin access-request page.
4. `user-dashboard.html` — Community dashboard for logging trees, live GPS auto-fill, photo uploads, Google Lens / photo disease screening, map exploration, and QR scanning.
5. `admin-dashboard.html` — Administrator workspace with stat cards, spatial Leaflet map, QR tag generator, Google Lens / photo disease screening, observation history management, and access approvals.
6. `styles.css` — Shared responsive stylesheet with frosted-glass header, botanical gradients, stat cards, disease screening panel, and modal animations.
7. `app.js` — Shared application state, geolocation + parallel reverse geocoding, Leaflet map rendering, QR generation/scanning, image compression, and Google Lens / Google AI photo disease analysis.
8. `README.md.txt` — Setup, browser permission requirements, and usage guide.

---

## 2. How to Run Locally (VS Code Live Server or HTTPS)

Because modern browsers restrict **Camera access (`html5-qrcode`)** and **Geolocation (`navigator.geolocation`)** to secure contexts (`https://` or `http://localhost`), run the app over a local development server rather than double-clicking `file://`:

### Option A: VS Code Live Server (Recommended)
1. Open the project folder in **Visual Studio Code**.
2. Install the **Live Server** extension (by Ritwick Dey).
3. Right-click `index.html` in the Explorer sidebar and select **"Open with Live Server"**.
4. Your browser will open `http://127.0.0.1:5500/index.html` with full Geolocation and Camera API permissions enabled.

### Option B: Python Local HTTP Server
1. Open a terminal inside the project folder.
2. Run: `python -m http.server 8080`
3. Visit `http://localhost:8080/index.html` in Chrome, Edge, Firefox, or Safari.

### Option C: Mobile Testing over HTTPS
- To test camera QR scanning on a smartphone, host the folder on any static HTTPS host (GitHub Pages, Netlify, Vercel) or tunnel `localhost` via `ngrok http 5500`.

---

## 3. Demo Credentials

- **Community User Portal (`user-login.html`):**
  - Email: `user@treewatch.in`
  - Password: `tree123`
  - *(You can also register a new user account directly on the User Login page.)*

- **Admin Portal (`admin-login.html`):**
  - Standard Admin: `admin@treewatch.in` / `admin123`
  - Super Admin (approves new admin requests): `owner@treewatch.in` / `owner123`

---

## 4. Key Features & Technical Architecture

- **Live Location Auto-Fill (`enableHighAccuracy: false` + IP Fallback):**
  - Clicking **Live Location** queries `navigator.geolocation` with `enableHighAccuracy: false` so laptops and desktops over Wi-Fi resolve quickly without timing out.
  - If browser location is blocked or unavailable, it automatically falls back to IP geolocation (`ipapi.co` / `ipwho.is`).
  - Coordinates are reverse-geocoded in parallel (`Promise.allSettled`) across **OpenStreetMap Nominatim**, **Photon (Komoot)**, and **BigDataCloud** to auto-populate Landmark/Site, Street, City, and Pincode.
- **Interactive Leaflet Mapping:**
  - Color-coded markers display tree health status and open interactive inspection popups.
- **QR Tag Generation & Camera Scanning:**
  - Admins click **Generate QR** on any record to create a printable `TREEWATCH:<ID>` label (`qrcodejs`).
  - Users and Admins click **Scan Tree QR** to scan tags via device camera (`html5-qrcode`) or look up IDs manually.
- **Client-Side Persistence & Image Compression:**
  - Uploaded photos are automatically resized and JPEG-compressed on an HTML5 `<canvas>` before saving to `localStorage` so browser storage quotas are preserved.

---

## 5. Google Lens & Photo-Based Disease Screening

- **Automatic Analysis After Photo Upload:**
  - In both `user-dashboard.html` and `admin-dashboard.html`, uploading one or more tree photos automatically opens the **Google Lens & Photo Disease Screening** panel and populates **Detected / Suspected Disease Name**, **Observed Cause**, and **Suggested Solution / Care Steps**.
- **Google Lens Visual Search (`🔍 Search in Google Lens` / `🔍 Lens`):**
  - Clicking **Search in Google Lens** (or the **🔍 Lens** button on any uploaded thumbnail or history photo) copies/downloads the photo and opens `https://lens.google.com/` so you can paste or drop the photo directly into Google Lens to cross-verify disease matches.
- **Optional Live Google AI (Gemini Vision) Mode:**
  - Click **⚙️ Google AI Key** inside the disease screening panel and paste a free Google AI Studio API key (`gemini-2.0-flash`). The key is stored only in your browser's `localStorage` and sends the uploaded photo directly to Google's Vision model for structured Disease Name, Cause, and Solution output.
  - Without an API key, TreeWatch automatically runs an instant on-device visual photo screening fallback so the feature works immediately.
- **Terms & Disclaimer (Not Final):**
  - Every screening panel and saved inspection history entry displays a prominent notice stating that disease names, causes, and solutions are **based only on uploaded photos and visual observations and are NOT final**. Always consult a certified arborist or plant pathologist for final diagnosis and treatment.
  TreeWatch project documentation updated.