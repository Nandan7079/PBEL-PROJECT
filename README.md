# Kitchen & Plate — Full-Stack Food Ordering Website

A full-stack Indian food ordering web app built with **HTML, CSS, vanilla JavaScript**, and a **zero-dependency Node.js REST API backend** with JSON file persistence.

## Live Demo
- **Customer Storefront:** https://kitchen-and-plate.vercel.app
- **Kitchen Admin Dashboard:** https://kitchen-and-plate.vercel.app/admin

## Features

### Customer Storefront (`/`)
- Responsive editorial menu grid with locally generated food photography
- Live category filtering (`All`, `Indian Mains`, `Biryani`, `Tandoor & Pizzas`, `Bowls & Burgers`, `Desserts & Drinks`), search, vegetarian toggle, and sorting (`Popular`, `Top Rated`, `Price`)
- Slide-over shopping cart drawer with `localStorage` persistence and quantity steppers
- Indian Rupee (`₹`) pricing, `5% GST`, free delivery threshold (`₹499+`), and server-validated promo codes: `EMBER15` (15% off ₹399+), `WELCOME10` (10% off), `FREESHIP` (free delivery ₹299+)
- Delivery checkout modal sending orders to `POST /api/orders` with server-side price verification
- Live order tracker (`EP-1001`, etc.) with 4-stage visual progress bar that auto-refreshes every 5 seconds

### Kitchen & Menu Admin Dashboard (`/admin`)
- Real-time KPI summary cards (Revenue, Active Orders, Menu Availability, Top Dish)
- Live orders queue with one-tap status workflow (`Received` → `Preparing` → `Out for Delivery` → `Delivered` / `Cancelled`)
- Full Menu Manager CRUD: Add new dishes, Edit existing dishes, Delete items, and toggle `In Stock / Sold Out`
- Optional 5-second auto-refresh toggle

## Project Structure

```
food-ordering-app/
├── server.js          # Zero-dependency Node.js HTTP server & REST API
├── data/
│   ├── menu.json      # Seeded menu items
│   └── orders.json    # Persisted orders (auto-created on startup)
├── public/
│   ├── index.html     # Customer storefront
│   ├── admin.html     # Kitchen / Admin dashboard
│   ├── styles.css     # Warm culinary design system
│   ├── app.js         # Storefront frontend logic
│   ├── admin.js       # Admin dashboard frontend logic
│   └── images/        # Cohesive local food photography
└── README.md
```

## Quick Start

Requires **Node.js** (no `npm install` needed!).

```bash
node server.js
```

Then open:
- **Customer Storefront:** http://localhost:3000
- **Kitchen Admin:** http://localhost:3000/admin

## REST API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `/api/health` | Server health check |
| `GET` | `/api/menu` | List/filter menu items (`?category=&q=&veg=true&sort=`) |
| `GET` | `/api/menu/:id` | Get a single menu item |
| `POST` | `/api/menu` | Add a new dish |
| `PATCH` | `/api/menu/:id` | Update dish details or availability |
| `DELETE` | `/api/menu/:id` | Delete a dish |
| `POST` | `/api/promo/validate` | Validate a promo code against subtotal |
| `GET` | `/api/orders` | List orders (`?status=`) |
| `GET` | `/api/orders/:id` | Fetch single order for live tracking |
| `POST` | `/api/orders` | Create an order (recalculates prices server-side) |
| `PATCH` | `/api/orders/:id/status` | Update order kitchen/delivery status |
| `DELETE` | `/api/orders/:id` | Remove an order |
| `GET` | `/api/stats` | Dashboard revenue & order metrics |
