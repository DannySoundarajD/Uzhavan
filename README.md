# Ulavan Rice

A React rice-shop storefront and JavaScript API for product management, free-gift tiers, checkout, and farmer-welfare certificates.

## Run locally

```powershell
npm install
npm run dev
```

Open the Uzhavan homepage at `http://localhost:5173/`, its retail shop at `http://localhost:5173/shop` or the Ulavan storefront at `http://localhost:5173/demo`. To open the admin page, enter `http://localhost:5173/admin` in the address bar and sign in with the access code `Admin123$1`. The API listens on `http://localhost:4000`.

The backend creates `backend/data/store.json` on first launch and stores catalog edits and orders there. This is a lightweight development store, not a database; the data layer can be replaced when the production database is chosen.

## Store behavior

- The protected admin page can add, edit, and remove rice products and free gifts.
- Each active gift has its own minimum rice spend. An order receives the highest qualifying active gift.
- The admin can set the minimum rice total for a farmer-welfare certificate. Customer-facing pages describe the farmer-welfare share without stating a percentage or contribution amount.
- Customers provide their name, phone number, and delivery address at checkout. An eligible order returns a printable certificate that can be saved as a PDF from the browser's print dialog.
- Checkout currently records an order and reduces inventory. It does not collect payment; connect a payment provider before accepting real payments.
- Storefront sections and products reveal as they enter the viewport and fade out as they leave. Reduced-motion preferences disable these effects.

## Before production

The admin API requires a server-side session issued after a valid access code; repeated incorrect attempts are temporarily rate-limited. The development fallback access code is `Admin123$1`; set `ADMIN_ACCESS_CODE` to a new secret before deployment and use HTTPS so the secure session cookie is enabled. The access code is intentionally not included in the frontend.

Add payment processing and the selected database before accepting real payments or deploying the shop.

## Company site preview

The root and public information pages use the static templates in `frontend/src/company` and assets in `frontend/public/rice`. Configure your production host to serve `index.html` for frontend routes and proxy `/api` to the existing backend. Quote, newsletter and contact forms validate locally without storing or sending data. Shop Online uses the local product inventory and checkout API. Messaging, maps, videos and documents use third-party destinations.

The templates, photography, branding and theme are adapted from [Ramajeyam Rice](https://ramajeyamrice.com/). Its WordPress theme declares GPL v2 or later in the stylesheet. The local adaptation changes routing, styling, media loading and forms, and removes tracking. See `frontend/src/company/COPYING`. Confirm permission for the branding, images and editorial material before publishing.

