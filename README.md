# Ulavan Rice

A React rice-shop storefront and JavaScript API for product management, free-gift tiers, checkout, and farmer-welfare certificates.

## Run locally

```powershell
npm install
npm run dev
```

Open the Uzhavan homepage at `http://localhost:5173/`, its retail shop at `http://localhost:5173/shop` or the Ulavan storefront at `http://localhost:5173/demo`. To open the admin page, enter `http://localhost:5173/admin` in the address bar and sign in with the access code `Admin123$1`. The API listens on `http://localhost:4000`.

To run the client-preview frontend without starting the API:

```powershell
$env:VITE_DEMO_MODE = "true"
npm run dev --workspace frontend
```

Open the frontend URL printed by Vite. Its demo catalog and admin actions are simulated and saved only in the current browser.

The backend creates `backend/data/store.json` on first launch and stores catalog edits and orders there. This is a lightweight development store, not a database; the data layer can be replaced when the production database is chosen.

## Store behavior

- The protected admin page can add, edit, and remove rice products and free gifts.
- Each active gift has its own minimum rice spend. An order receives the highest qualifying active gift.
- Checkout uses MSS pickup counters. Customers can grant location access, enter a PIN, or select a counter manually. GPS coordinates stay in the browser. PIN suggestions use exact matches and the nearby PINs assigned by the admin.
- Every confirmed purchase includes a printable farmer-welfare certificate in the receiver’s name. The customer can save it as a PDF from the print dialog.
- Checkout collects only the rice total online. The pickup counter collects freight separately. Demo checkout simulates payment and does not send messages.
- Storefront sections and products reveal as they enter the viewport and fade out as they leave. Reduced-motion preferences disable these effects.

## Deploy a client preview

This setup is for an interactive client demonstration, not a production launch. The frontend and demo API run entirely in the visitor's browser: catalog edits, test orders, and homepage edits are saved in that browser's local storage. They are not shared across browsers or devices and can be cleared by the visitor. Do not enter real customer information or use real payments.

1. Push these changes to a non-production Git branch, such as `client-preview`.
2. Import the repository into Vercel and set **Root Directory** to `frontend`.
3. Keep the build command as `npm run build` and the output directory as `dist`; these are configured in `frontend/vercel.json`. Do not commit `dist`: Vercel checks out the source and generates it during the build. Its `.gitignore` entry only keeps generated files out of Git.
4. No API or `VITE_DEMO_MODE` environment variable is needed on Vercel: production builds automatically use the browser demo API. Optionally add `VITE_DEMO_ADMIN_CODE` with a temporary demo code; `VITE_` values are included in browser code and are not secrets.
5. Deploy the `client-preview` branch as a Vercel Preview and share its URL. The preview notice explains that edits and orders stay in the current browser.
6. To open the demo admin, visit `/admin` and enter the demo access code. If `VITE_DEMO_ADMIN_CODE` is unset, it defaults to `Admin123$1`.

The demo API adapter is `frontend/src/demoApi.js`. It simulates the shop endpoints locally; no backend service or `API_ORIGIN` is needed. In development, set `VITE_DEMO_MODE=true` to enable it. The admin access code is only a UI gate in this mode and must not be used to protect real data. A real production launch requires a server API with durable data storage and server-side authentication.

## MSS checkout setup

1. Open **Admin → Pickup hubs** to set counter addresses, phone numbers, coordinates, service PINs, freight and availability. Seven Chennai counters are seeded from the [MSS directory](https://www.metturtransports.com/locations.php). Verify each counter, its PIN and the initial ₹109 per bag tariff with the carrier before accepting orders. Inactive hubs disappear from checkout. Existing orders retain their original counter and rate.
2. To go live, build from the repository root with **VITE_DEMO_MODE=false** in the frontend build environment. Route same-origin **/api/** requests to the Express backend through a reverse proxy. The frontend preview and production API must use separate settings. Backend secrets never belong in the frontend. Use HTTPS, NODE_ENV=production, ADMIN_ACCESS_CODE, and a persistent STORE_DATA_DIR. Use a single API instance with the current JSON storage. Set TRUST_PROXY=1 only behind one trusted proxy. A production API without Razorpay credentials blocks checkout.
3. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET on the API. Use [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/), enable automatic capture, and configure payment.captured at /api/razorpay/webhook. Test keys suppress WhatsApp. The backend verifies the payment signature, amount, currency, order and captured status. If the browser closes, the signed webhook can still complete the order. Abandoned payment drafts are pruned on new payment starts after seven days. Stock is deducted on capture. Check orders flagged for stock review if inventory changed during payment.
4. For opted-in confirmations, set WHATSAPP_PHONE_ID (the Meta phone number ID for +91 99524 99582), WHATSAPP_TOKEN, WHATSAPP_GRAPH_VERSION (including the v prefix), WHATSAPP_TEMPLATE, and WHATSAPP_LANGUAGE (defaults to en). The token must be able to read display_phone_number for that ID and send messages. The backend blocks sends if the lookup fails or the number differs. Use an approved utility template with four positional body parameters, in order — receiver, order ID, rupee amount including the currency symbol, and counter name. Example template text is “Hello {{1}}, Uzhavan order {{2}} for {{3}} is confirmed. Your MSS pickup counter is {{4}}. Freight is payable at pickup.” Approval and customer consent are required. Admin → Orders shows the submission status. Accepted means Meta accepted the request. It does not confirm delivery. Failed or unconfigured notifications need manual follow-up.
5. After booking with MSS, enter the GC/LR number in **Admin → Orders**. The receipt and shop tracking link open the [official MSS tracker](https://www.metturtransports.com/tracking/) where the customer enters their GC/LR and booking mobile number. The shop remembers only the latest tracking token in this browser. MSS booking and live tracking take place on the carrier side.
6. Run `node --test backend/checkout.test.js` for an isolated payment, webhook, WhatsApp and tracking test. It uses local mocks and temporary storage.

## Before production

The admin API requires a server-side session issued after a valid access code; repeated incorrect attempts are temporarily rate-limited. The development fallback access code is `Admin123$1`; production startup fails unless `ADMIN_ACCESS_CODE` is set. Use HTTPS so the secure session cookie is enabled. The access code is intentionally not included in the frontend.

For larger or multi-instance production use, move the catalog, orders, admin sessions, and site content from JSON files and in-memory maps into a managed database and shared session store.

## Company site

The root and public information pages use the static templates in `frontend/src/company` and assets in `frontend/public/rice`. In client-preview mode, quote, newsletter and contact forms validate locally without storing or sending data. Shop Online uses the browser demo catalog and basket. Messaging, maps, videos and documents use third-party destinations.

The templates, photography, branding and theme are adapted from [Ramajeyam Rice](https://ramajeyamrice.com/). Its WordPress theme declares GPL v2 or later in the stylesheet. The local adaptation changes routing, styling, media loading and forms, and removes tracking. See `frontend/src/company/COPYING`. Confirm permission for the branding, images and editorial material before publishing.

