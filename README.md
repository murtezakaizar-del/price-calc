# Arcadia Selling Price Calculator PWA

A lightweight Progressive Web App for calculating e-commerce selling prices and tracking item landing costs in SGD.

## Features

- Main selling price calculator
- Automatic selling price calculation, no calculate button needed
- Platform dropdown for different e-commerce fee structures
- Add/edit/delete platform fees
- Platform-specific shipping cost
- All platform fees are percentage-based except shipping cost
- Profit input uses profit percentage based on landing cost
- Item landing cost tracker
- Items entered in the calculator are automatically saved or updated in the item tracker
- Existing item names can be selected from the calculator and cost will auto-fill
- Offline support through a service worker
- Installable PWA on supported browsers
- Data is stored locally in the browser with `localStorage`

## Selling Price Formula

The app assumes platform fees are calculated from the final selling price, while profit percentage is calculated from the landing cost.

```text
Target Profit = Landing Cost × Profit %

Selling Price = (Landing Cost + Platform Shipping Cost + Target Profit)
                / (1 - Platform Fee %)
```

Where:

```text
Platform Fee % = Commission % + Transaction % + Other Fee %
```

## GitHub Pages Setup

1. Create a new GitHub repository.
2. Upload all files in this folder to the repository.
3. Go to **Settings > Pages**.
4. Under **Build and deployment**, select:
   - Source: **Deploy from a branch**
   - Branch: **main**
   - Folder: **/root**
5. Save the settings.
6. Open the GitHub Pages URL after deployment.

## File Structure

```text
selling-price-pwa/
├── index.html
├── styles.css
├── app.js
├── manifest.json
├── service-worker.js
├── icons/
│   ├── icon-192.png
│   └── icon-512.png
└── README.md
```

## Notes

- This version does not use a backend database.
- Data is saved only in the current browser/device.
- For multi-device syncing later, connect it to Firebase, Supabase, or a simple backend API.
