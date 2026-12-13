# Dar Wajd Admin

React admin panel and book-fair POS for the Dar Wajd bookstore. Arabic, right-to-left, built on the Dar Wajd design tokens (brand blue `#37558B`, cream `#FFE7AB`, Markazi Text and Readex Pro).

Works with the API in [darwajd-api](https://github.com/Eslamatef1992/darwajd-api).

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173, proxies /api and /uploads to the API on :4000
npm test           # unit tests (formatting, offline POS queue)
npm run build      # type check + production build into dist/
```

Set `VITE_API_URL` only when the admin is served from a different domain than the API (see `.env.example`).

## Screens

| Area | Screens |
| --- | --- |
| Account | Login, forgot password, reset password (from the Mailgun email), change password |
| Overview | Dashboard: today's sales vs yesterday, website vs fair, orders by status, 30-day sales, recent orders, top sellers, low stock |
| Sales | Orders list (status tabs, channel, payment method, dates, search, CSV export), order detail (items, payments, refunds, timeline, notes, status steps, cancel, UPayments refund, print), payments (with "check now" for pending UPayments payments), coupons, POS sessions (admin) |
| Books | Books list (shelf, status, stock filters), add / edit book with cover upload, stock adjustment and stock history, authors, shelves with the 4 shelf colours |
| Customers | Customers list and detail (orders, addresses) |
| Settings | Store and delivery settings, Kuwait governorates and areas, POS settings, UPayments and Mailgun status with a test email, staff accounts and roles (admin) |
| POS | Open session, sell, payment, receipt, session sales, returns, void, close session (at `/pos`) |

Sales staff (`sales` role) go straight to the POS after login and cannot open the admin screens.

## POS for book fairs

Built for a landscape tablet or laptop at a fair stand.

- **Sell**: book grid by shelf, search by title or author, and barcode scanning (scanners type the ISBN and press Enter into the search box). Quantity, line discount, invoice discount, optional customer phone.
- **Payment**: cash with quick amounts and change due, card on the separate K-Net terminal (enter its reference), or cash + card.
- **Receipt**: 80 mm thermal layout, printed with the browser's print dialog.
- **Offline**: the catalogue is kept on the device. When the connection drops, sales are saved locally with an id and sent automatically when it returns (a banner shows how many are waiting). The API ignores a sale sent twice. Sales the API rejects stay in the queue with the reason.
- **Returns and void**: returns from the session sales list or by invoice number, refunded as cash or to card; voiding a whole sale is admin-only.
- **Close session**: shows expected cash (float + cash sales − cash refunds) against the counted cash; a difference over the threshold in settings needs a note. The summary can be printed.

## Screenshots

| | |
| --- | --- |
| ![Dashboard](docs/screenshots/02-dashboard.png) | ![Orders](docs/screenshots/16-orders.png) |
| ![Order detail](docs/screenshots/17-order-detail.png) | ![Book](docs/screenshots/04-book-edit.png) |
| ![POS sell](docs/screenshots/07-pos-cart.png) | ![POS payment](docs/screenshots/08-pos-pay.png) |
| ![POS receipt](docs/screenshots/09-pos-receipt.png) | ![POS close](docs/screenshots/14-pos-close-diff.png) |

## Deploying

The admin is served at `https://admin.darwajd.com` and calls the API at `https://back.darwajd.com` (set in `.env.production`, which holds no secrets). Both point to 187.124.162.239.

**The server already runs another website.** Add a new nginx file for `admin.darwajd.com` only (for example `/etc/nginx/sites-available/admin.darwajd.com`), never edit the existing site's config or the `default` server, put the files in their own folder, run `sudo nginx -t` before `sudo systemctl reload nginx`, and run certbot only with `-d admin.darwajd.com`. The API README has the full checklist.

`npm run build` produces static files in `dist/`. Copy them to the server (for example `/var/www/darwajd-admin`) and serve them with nginx, with HTTPS from Let's Encrypt (`certbot --nginx -d admin.darwajd.com`):

```nginx
server {
  server_name admin.darwajd.com;
  root /var/www/darwajd-admin;
  location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }
  location / { try_files $uri /index.html; }
}
```
