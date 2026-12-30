const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const BUNDLED_DATA_DIR = path.join(__dirname, "data");
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? path.join(os.tmpdir(), "ember-plate-data") : BUNDLED_DATA_DIR;
const MENU_FILE = path.join(DATA_DIR, "menu.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

const TAX_RATE = 0.05;
const BASE_DELIVERY_FEE = 49;
const FREE_DELIVERY_THRESHOLD = 499;

const PROMO_CODES = {
  EMBER15: {
    code: "EMBER15",
    type: "percent",
    value: 15,
    minSubtotal: 399,
    description: "15% off orders over ₹399",
  },
  WELCOME10: {
    code: "WELCOME10",
    type: "percent",
    value: 10,
    minSubtotal: 0,
    description: "10% off your order",
  },
  FREESHIP: {
    code: "FREESHIP",
    type: "free_delivery",
    value: 0,
    minSubtotal: 299,
    description: "Free delivery on orders over ₹299",
  },
};

const VALID_STATUSES = [
  "Received",
  "Preparing",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(MENU_FILE)) {
    const bundledMenu = path.join(BUNDLED_DATA_DIR, "menu.json");
    if (IS_VERCEL && fs.existsSync(bundledMenu)) {
      fs.copyFileSync(bundledMenu, MENU_FILE);
    } else {
      fs.writeFileSync(MENU_FILE, "[]", "utf8");
    }
  }
  if (!fs.existsSync(ORDERS_FILE)) {
    const bundledOrders = path.join(BUNDLED_DATA_DIR, "orders.json");
    if (IS_VERCEL && fs.existsSync(bundledOrders)) {
      fs.copyFileSync(bundledOrders, ORDERS_FILE);
      return;
    }
    const sampleOrder = [
      {
        id: "EP-1001",
        customer: {
          name: "Aarav Mehta",
          phone: "+91 98201 44512",
          address: "Flat 402, Lotus Heights, Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038",
          instructions: "Call at the main gate; leave with security if unavailable",
        },
        paymentMethod: "UPI",
        items: [
          {
            id: "paneer-tikka-masala",
            name: "Paneer Tikka Masala",
            price: 329,
            quantity: 1,
            image: "/images/paneer-tikka.jpg",
            artTheme: "paneer-tikka",
            artIcon: "🧈",
            lineTotal: 329,
          },
          {
            id: "hyderabadi-dum-biryani",
            name: "Hyderabadi Dum Biryani",
            price: 389,
            quantity: 1,
            image: "/images/hyderabadi-biryani.jpg",
            artTheme: "biryani",
            artIcon: "🍚",
            lineTotal: 389,
          },
        ],
        promoCode: "WELCOME10",
        pricing: {
          subtotal: 718,
          discount: 71.8,
          deliveryFee: 0,
          tax: 32.31,
          total: 678.51,
        },
        status: "Preparing",
        etaMinutes: 25,
        createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
      },
      {
        id: "EP-1002",
        customer: {
          name: "Priya Sharma",
          phone: "+91 98112 77834",
          address: "B-24, Hauz Khas Enclave, Near Deer Park, New Delhi, Delhi 110016",
          instructions: "Please include extra mint chutney and green chilies",
        },
        paymentMethod: "Card on Delivery",
        items: [
          {
            id: "charred-paneer-bowl",
            name: "Charred Paneer Tikka Bowl",
            price: 319,
            quantity: 2,
            image: "/images/veggie-bowl.jpg",
            lineTotal: 638,
          },
          {
            id: "peri-peri-chicken-burger",
            name: "Peri-Peri Chicken Tikka Burger",
            price: 299,
            quantity: 1,
            image: "/images/crispy-chicken.jpg",
            lineTotal: 299,
          },
        ],
        promoCode: "EMBER15",
        pricing: {
          subtotal: 937,
          discount: 140.55,
          deliveryFee: 0,
          tax: 39.82,
          total: 836.27,
        },
        status: "Delivered",
        etaMinutes: 0,
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 85 * 60 * 1000).toISOString(),
      },
    ];
    atomicWriteJson(ORDERS_FILE, sampleOrder);
  }
}

function readJson(filePath, fallback = []) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    return fallback;
  }
}

function atomicWriteJson(filePath, data) {
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, filePath);
}

function roundMoney(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readRequestBody(req, maxBytes = 1024 * 1024) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "object") return Promise.resolve(req.body);
    if (typeof req.body === "string") {
      try {
        return Promise.resolve(req.body ? JSON.parse(req.body) : {});
      } catch {
        return Promise.reject(Object.assign(new Error("Invalid JSON body"), { statusCode: 400 }));
      }
    }
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(text));
      } catch (err) {
        reject(Object.assign(new Error("Invalid JSON body"), { statusCode: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function evaluatePromo(rawCode, subtotal) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, code: "", discount: 0, freeDelivery: false, message: "Enter a promo code" };
  }
  const promo = PROMO_CODES[code];
  if (!promo) {
    return { valid: false, code, discount: 0, freeDelivery: false, message: "Promo code not recognized" };
  }
  if (subtotal < promo.minSubtotal) {
    return {
      valid: false,
      code,
      discount: 0,
      freeDelivery: false,
      message: `${code} requires a minimum subtotal of ₹${promo.minSubtotal}`,
    };
  }
  if (promo.type === "percent") {
    return {
      valid: true,
      code,
      type: promo.type,
      value: promo.value,
      minSubtotal: promo.minSubtotal,
      discount: roundMoney((subtotal * promo.value) / 100),
      freeDelivery: false,
      description: promo.description,
      message: `${promo.description} applied!`,
    };
  }
  if (promo.type === "free_delivery") {
    return {
      valid: true,
      code,
      type: promo.type,
      value: 0,
      minSubtotal: promo.minSubtotal,
      discount: 0,
      freeDelivery: true,
      description: promo.description,
      message: `${promo.description} applied!`,
    };
  }
  return { valid: false, code, discount: 0, freeDelivery: false, message: "Invalid promo configuration" };
}

function calculatePricing(subtotal, rawPromoCode) {
  const safeSubtotal = roundMoney(subtotal);
  const promoResult = rawPromoCode ? evaluatePromo(rawPromoCode, safeSubtotal) : null;
  const discount = promoResult && promoResult.valid ? promoResult.discount : 0;
  const waivedByThreshold = safeSubtotal >= FREE_DELIVERY_THRESHOLD;
  const waivedByPromo = Boolean(promoResult && promoResult.valid && promoResult.freeDelivery);
  const deliveryFee = safeSubtotal === 0 || waivedByThreshold || waivedByPromo ? 0 : BASE_DELIVERY_FEE;
  const taxable = Math.max(0, roundMoney(safeSubtotal - discount));
  const tax = roundMoney(taxable * TAX_RATE);
  const total = roundMoney(taxable + deliveryFee + tax);

  return {
    promoCode: promoResult && promoResult.valid ? promoResult.code : "",
    pricing: {
      subtotal: safeSubtotal,
      discount,
      deliveryFee,
      tax,
      total,
    },
  };
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function generateOrderId(orders) {
  const existing = new Set(orders.map((o) => o.id));
  let maxNum = 1000;
  for (const order of orders) {
    const match = /^EP-(\d+)$/.exec(order.id);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  let candidate = `EP-${maxNum + 1}`;
  while (existing.has(candidate)) {
    candidate = `EP-${crypto.randomInt(1000, 9999)}`;
  }
  return candidate;
}

function serveStaticFile(res, pathname) {
  let relativePath = pathname === "/" ? "/index.html" : pathname;
  if (relativePath === "/admin") relativePath = "/admin.html";

  const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const isMedia = [".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico"].includes(ext);

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": isMedia ? "public, max-age=86400" : "no-cache",
    });
    fs.createReadStream(fullPath).pipe(res);
  });
}

async function handleApi(req, res, url) {
  const { pathname, searchParams } = url;
  const method = req.method.toUpperCase();

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  // GET /api/health
  if (method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, { status: "ok", service: "Kitchen & Plate API" });
  }

  // GET /api/menu
  if (method === "GET" && pathname === "/api/menu") {
    let menu = readJson(MENU_FILE, []);
    const category = (searchParams.get("category") || "").trim();
    const query = (searchParams.get("q") || "").trim().toLowerCase();
    const veg = searchParams.get("veg");
    const available = searchParams.get("available");
    const sort = searchParams.get("sort") || "popular";

    if (category && category !== "All") {
      menu = menu.filter((item) => item.category.toLowerCase() === category.toLowerCase());
    }
    if (query) {
      menu = menu.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.description.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query)
      );
    }
    if (veg === "true") {
      menu = menu.filter((item) => Boolean(item.veg));
    }
    if (available === "true") {
      menu = menu.filter((item) => item.available !== false);
    }

    if (sort === "price_asc") {
      menu = [...menu].sort((a, b) => a.price - b.price);
    } else if (sort === "price_desc") {
      menu = [...menu].sort((a, b) => b.price - a.price);
    } else if (sort === "rating") {
      menu = [...menu].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else {
      menu = [...menu].sort(
        (a, b) => Number(Boolean(b.bestseller)) - Number(Boolean(a.bestseller)) || (b.reviews || 0) - (a.reviews || 0)
      );
    }

    return sendJson(res, 200, { items: menu, count: menu.length });
  }

  // GET /api/menu/:id
  const menuIdMatch = pathname.match(/^\/api\/menu\/([^/]+)$/);
  if (method === "GET" && menuIdMatch) {
    const id = decodeURIComponent(menuIdMatch[1]);
    const menu = readJson(MENU_FILE, []);
    const item = menu.find((entry) => entry.id === id);
    if (!item) return sendJson(res, 404, { error: "Menu item not found" });
    return sendJson(res, 200, item);
  }

  // POST /api/menu
  if (method === "POST" && pathname === "/api/menu") {
    const body = await readRequestBody(req);
    const name = String(body.name || "").trim();
    const category = String(body.category || "").trim();
    const description = String(body.description || "").trim();
    const price = roundMoney(body.price);

    if (!name || !category || !Number.isFinite(price) || price <= 0) {
      return sendJson(res, 400, {
        error: "Valid name, category, and positive price are required.",
      });
    }

    const menu = readJson(MENU_FILE, []);
    const baseId = slugify(name) || `dish-${Date.now()}`;
    let id = baseId;
    let suffix = 2;
    while (menu.some((entry) => entry.id === id)) {
      id = `${baseId}-${suffix++}`;
    }

    const imageInput = String(body.image || "").trim();
    const safeImage =
      !imageInput
        ? ""
        : imageInput.startsWith("/") || imageInput.startsWith("https://") || imageInput.startsWith("http://")
          ? imageInput
          : "";

    const newItem = {
      id,
      name,
      category,
      price,
      description: description || "Freshly prepared to order in our kitchen.",
      image: safeImage,
      artTheme: String(body.artTheme || "saffron-spice").trim(),
      artIcon: String(body.artIcon || "🍽️").trim(),
      artLabel: String(body.artLabel || category).trim(),
      veg: Boolean(body.veg),
      spicy: Boolean(body.spicy),
      bestseller: Boolean(body.bestseller),
      rating: 5.0,
      reviews: 1,
      prepTime: String(body.prepTime || "15 min").trim(),
      calories: Number.isFinite(Number(body.calories)) ? Math.max(0, Math.round(Number(body.calories))) : 520,
      available: body.available !== false,
    };

    menu.push(newItem);
    atomicWriteJson(MENU_FILE, menu);
    return sendJson(res, 201, newItem);
  }

  // PATCH /api/menu/:id
  if (method === "PATCH" && menuIdMatch) {
    const id = decodeURIComponent(menuIdMatch[1]);
    const body = await readRequestBody(req);
    const menu = readJson(MENU_FILE, []);
    const index = menu.findIndex((entry) => entry.id === id);
    if (index === -1) return sendJson(res, 404, { error: "Menu item not found" });

    const current = menu[index];
    const updated = { ...current };

    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return sendJson(res, 400, { error: "Dish name cannot be empty." });
      updated.name = name;
    }
    if (body.category !== undefined) {
      const category = String(body.category).trim();
      if (!category) return sendJson(res, 400, { error: "Category cannot be empty." });
      updated.category = category;
    }
    if (body.description !== undefined) {
      updated.description = String(body.description).trim();
    }
    if (body.price !== undefined) {
      const price = roundMoney(body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return sendJson(res, 400, { error: "Price must be greater than zero." });
      }
      updated.price = price;
    }
    if (body.prepTime !== undefined) updated.prepTime = String(body.prepTime).trim() || "15 min";
    if (body.image !== undefined) {
      const img = String(body.image).trim();
      if (!img) {
        updated.image = "";
      } else if (img.startsWith("/") || img.startsWith("https://") || img.startsWith("http://")) {
        updated.image = img;
      }
    }
    if (body.veg !== undefined) updated.veg = Boolean(body.veg);
    if (body.spicy !== undefined) updated.spicy = Boolean(body.spicy);
    if (body.bestseller !== undefined) updated.bestseller = Boolean(body.bestseller);
    if (body.available !== undefined) updated.available = Boolean(body.available);

    menu[index] = updated;
    atomicWriteJson(MENU_FILE, menu);
    return sendJson(res, 200, updated);
  }

  // DELETE /api/menu/:id
  if (method === "DELETE" && menuIdMatch) {
    const id = decodeURIComponent(menuIdMatch[1]);
    const menu = readJson(MENU_FILE, []);
    const nextMenu = menu.filter((entry) => entry.id !== id);
    if (nextMenu.length === menu.length) {
      return sendJson(res, 404, { error: "Menu item not found" });
    }
    atomicWriteJson(MENU_FILE, nextMenu);
    return sendJson(res, 200, { deleted: true, id });
  }

  // POST /api/promo/validate
  if (method === "POST" && pathname === "/api/promo/validate") {
    const body = await readRequestBody(req);
    const subtotal = Math.max(0, roundMoney(body.subtotal || 0));
    const result = evaluatePromo(body.code, subtotal);
    if (!result.valid) {
      return sendJson(res, 400, result);
    }
    return sendJson(res, 200, result);
  }

  // GET /api/orders
  if (method === "GET" && pathname === "/api/orders") {
    let orders = readJson(ORDERS_FILE, []);
    const status = (searchParams.get("status") || "").trim();
    if (status && status !== "All") {
      orders = orders.filter((order) => order.status.toLowerCase() === status.toLowerCase());
    }
    orders = [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return sendJson(res, 200, { orders, count: orders.length });
  }

  // GET /api/orders/:id
  const orderIdMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (method === "GET" && orderIdMatch) {
    const id = decodeURIComponent(orderIdMatch[1]).toUpperCase();
    const orders = readJson(ORDERS_FILE, []);
    const order = orders.find((entry) => entry.id.toUpperCase() === id);
    if (!order) return sendJson(res, 404, { error: `Order ${id} not found.` });
    return sendJson(res, 200, order);
  }

  // POST /api/orders
  if (method === "POST" && pathname === "/api/orders") {
    const body = await readRequestBody(req);
    const customer = body.customer || {};
    const name = String(customer.name || "").trim();
    const phone = String(customer.phone || "").trim();
    const address = String(customer.address || "").trim();
    const instructions = String(customer.instructions || "").trim();
    const paymentMethod = ["Cash on Delivery", "Card on Delivery", "UPI"].includes(body.paymentMethod)
      ? body.paymentMethod
      : "Card on Delivery";

    if (!name || !phone || !address) {
      return sendJson(res, 400, {
        error: "Please provide customer name, phone number, and delivery address.",
      });
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return sendJson(res, 400, { error: "Your cart is empty." });
    }

    const menu = readJson(MENU_FILE, []);
    const menuMap = new Map(menu.map((item) => [item.id, item]));

    const verifiedItems = [];
    let subtotal = 0;

    for (const rawItem of body.items) {
      const id = String(rawItem.id || "").trim();
      const quantity = Math.floor(Number(rawItem.quantity));
      if (!id || !Number.isFinite(quantity) || quantity < 1 || quantity > 30) {
        return sendJson(res, 400, { error: "Invalid cart item quantity." });
      }
      const dish = menuMap.get(id);
      if (!dish) {
        return sendJson(res, 400, { error: `Item "${id}" is no longer on the menu.` });
      }
      if (dish.available === false) {
        return sendJson(res, 400, { error: `"${dish.name}" is currently sold out.` });
      }
      const lineTotal = roundMoney(dish.price * quantity);
      subtotal = roundMoney(subtotal + lineTotal);
      verifiedItems.push({
        id: dish.id,
        name: dish.name,
        price: dish.price,
        quantity,
        image: dish.image || "",
        artTheme: dish.artTheme || "saffron-spice",
        artIcon: dish.artIcon || "🍽️",
        lineTotal,
      });
    }

    const { promoCode, pricing } = calculatePricing(subtotal, body.promoCode);
    const orders = readJson(ORDERS_FILE, []);
    const now = new Date().toISOString();

    const newOrder = {
      id: generateOrderId(orders),
      customer: { name, phone, address, instructions },
      paymentMethod,
      items: verifiedItems,
      promoCode,
      pricing,
      status: "Received",
      etaMinutes: 25 + Math.min(15, verifiedItems.reduce((sum, i) => sum + i.quantity, 0) * 2),
      createdAt: now,
      updatedAt: now,
    };

    orders.unshift(newOrder);
    atomicWriteJson(ORDERS_FILE, orders);
    return sendJson(res, 201, newOrder);
  }

  // PATCH /api/orders/:id/status
  const orderStatusMatch = pathname.match(/^\/api\/orders\/([^/]+)\/status$/);
  if (method === "PATCH" && orderStatusMatch) {
    const id = decodeURIComponent(orderStatusMatch[1]).toUpperCase();
    const body = await readRequestBody(req);
    const status = String(body.status || "").trim();

    if (!VALID_STATUSES.includes(status)) {
      return sendJson(res, 400, {
        error: `Invalid status. Allowed: ${VALID_STATUSES.join(", ")}`,
      });
    }

    const orders = readJson(ORDERS_FILE, []);
    const index = orders.findIndex((entry) => entry.id.toUpperCase() === id);
    if (index === -1) return sendJson(res, 404, { error: `Order ${id} not found.` });

    const etaByStatus = {
      Received: 30,
      Preparing: 20,
      "Out for Delivery": 10,
      Delivered: 0,
      Cancelled: 0,
    };

    orders[index] = {
      ...orders[index],
      status,
      etaMinutes: etaByStatus[status],
      updatedAt: new Date().toISOString(),
    };

    atomicWriteJson(ORDERS_FILE, orders);
    return sendJson(res, 200, orders[index]);
  }

  // DELETE /api/orders/:id
  if (method === "DELETE" && orderIdMatch) {
    const id = decodeURIComponent(orderIdMatch[1]).toUpperCase();
    const orders = readJson(ORDERS_FILE, []);
    const nextOrders = orders.filter((entry) => entry.id.toUpperCase() !== id);
    if (nextOrders.length === orders.length) {
      return sendJson(res, 404, { error: `Order ${id} not found.` });
    }
    atomicWriteJson(ORDERS_FILE, nextOrders);
    return sendJson(res, 200, { deleted: true, id });
  }

  // GET /api/stats
  if (method === "GET" && pathname === "/api/stats") {
    const orders = readJson(ORDERS_FILE, []);
    const menu = readJson(MENU_FILE, []);

    const activeOrders = orders.filter(
      (o) => o.status !== "Delivered" && o.status !== "Cancelled"
    ).length;
    const revenue = roundMoney(
      orders
        .filter((o) => o.status !== "Cancelled")
        .reduce((sum, o) => sum + Number(o.pricing?.total || 0), 0)
    );

    const dishCounts = {};
    for (const order of orders) {
      if (order.status === "Cancelled") continue;
      for (const item of order.items || []) {
        dishCounts[item.name] = (dishCounts[item.name] || 0) + Number(item.quantity || 0);
      }
    }
    let topDish = "—";
    let topCount = 0;
    for (const [dishName, count] of Object.entries(dishCounts)) {
      if (count > topCount) {
        topDish = dishName;
        topCount = count;
      }
    }

    return sendJson(res, 200, {
      totalOrders: orders.length,
      activeOrders,
      revenue,
      menuCount: menu.length,
      availableMenuCount: menu.filter((m) => m.available !== false).length,
      topDish,
      topDishCount: topCount,
    });
  }

  return sendJson(res, 404, { error: `API route not found: ${method} ${pathname}` });
}

ensureDataFiles();

if (require.main === module) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || `localhost:${PORT}`}`);
      if (url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url);
      } else {
        serveStaticFile(res, url.pathname);
      }
    } catch (err) {
      console.error("Server error:", err);
      if (!res.headersSent) {
        sendJson(res, err.statusCode || 500, {
          error: err.message || "Internal server error",
        });
      }
    }
  });

  server.listen(PORT, () => {
    console.log(`\n  Kitchen & Plate — Full-Stack Food Ordering App`);
    console.log(`  Storefront: http://localhost:${PORT}`);
    console.log(`  Admin Desk: http://localhost:${PORT}/admin\n`);
  });
}

module.exports = { handleApi, ensureDataFiles, sendJson };
