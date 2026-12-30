const FREE_DELIVERY_THRESHOLD = 499;
const BASE_DELIVERY_FEE = 49;
const TAX_RATE = 0.05;

const state = {
  menu: [],
  cart: loadCart(),
  category: "All",
  search: "",
  vegOnly: false,
  sort: "popular",
  promo: null, // { code, discount, freeDelivery, description }
  recentOrders: loadRecentOrders(),
  activeTrackId: "",
  trackTimer: null,
};

const els = {
  menuGrid: document.getElementById("menuGrid"),
  menuCountText: document.getElementById("menuCountText"),
  menuEmptyState: document.getElementById("menuEmptyState"),
  categoryPills: document.getElementById("categoryPills"),
  searchInput: document.getElementById("searchInput"),
  vegOnlyCheckbox: document.getElementById("vegOnlyCheckbox"),
  sortSelect: document.getElementById("sortSelect"),
  resetFiltersBtn: document.getElementById("resetFiltersBtn"),
  cartBadge: document.getElementById("cartBadge"),
  openCartBtn: document.getElementById("openCartBtn"),
  closeCartBtn: document.getElementById("closeCartBtn"),
  cartDrawer: document.getElementById("cartDrawer"),
  cartItemsList: document.getElementById("cartItemsList"),
  cartFooterContent: document.getElementById("cartFooterContent"),
  freeShipNote: document.getElementById("freeShipNote"),
  promoInput: document.getElementById("promoInput"),
  applyPromoBtn: document.getElementById("applyPromoBtn"),
  promoFeedback: document.getElementById("promoFeedback"),
  cartSubtotal: document.getElementById("cartSubtotal"),
  cartDiscountRow: document.getElementById("cartDiscountRow"),
  appliedPromoLabel: document.getElementById("appliedPromoLabel"),
  cartDiscount: document.getElementById("cartDiscount"),
  cartDelivery: document.getElementById("cartDelivery"),
  cartTax: document.getElementById("cartTax"),
  cartTotal: document.getElementById("cartTotal"),
  openCheckoutBtn: document.getElementById("openCheckoutBtn"),
  checkoutModal: document.getElementById("checkoutModal"),
  checkoutForm: document.getElementById("checkoutForm"),
  checkoutItemCount: document.getElementById("checkoutItemCount"),
  checkoutTotal: document.getElementById("checkoutTotal"),
  placeOrderBtn: document.getElementById("placeOrderBtn"),
  orderConfirmation: document.getElementById("orderConfirmation"),
  confirmOrderId: document.getElementById("confirmOrderId"),
  confirmMeta: document.getElementById("confirmMeta"),
  trackNewOrderBtn: document.getElementById("trackNewOrderBtn"),
  trackModal: document.getElementById("trackModal"),
  trackForm: document.getElementById("trackForm"),
  trackInput: document.getElementById("trackInput"),
  recentOrderChips: document.getElementById("recentOrderChips"),
  trackResult: document.getElementById("trackResult"),
  overlay: document.getElementById("overlay"),
  toastContainer: document.getElementById("toastContainer"),
};

function formatMoney(value) {
  const num = Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

function renderDishVisual(dish) {
  if (dish.image) {
    return `<img src="${escapeHtml(dish.image)}" alt="${escapeHtml(dish.name)}" loading="lazy" />`;
  }
  const theme = escapeHtml(dish.artTheme || "saffron-spice");
  const icon = escapeHtml(dish.artIcon || "🍽️");
  const label = escapeHtml(dish.artLabel || dish.category || "Signature Dish");
  return `
    <div class="dish-art theme-${theme}" aria-label="${escapeHtml(dish.name)}">
      <span class="dish-art-icon" aria-hidden="true">${icon}</span>
      <span class="dish-art-title">${escapeHtml(dish.name)}</span>
      <span class="dish-art-label">${label}</span>
    </div>
  `;
}

function renderThumbVisual(item) {
  if (item.image) {
    return `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />`;
  }
  const theme = escapeHtml(item.artTheme || "saffron-spice");
  const icon = escapeHtml(item.artIcon || "🍽️");
  return `<div class="thumb-art theme-${theme}" aria-hidden="true">${icon}</div>`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function loadCart() {
  try {
    const raw = localStorage.getItem("ember_cart");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCart() {
  localStorage.setItem("ember_cart", JSON.stringify(state.cart));
}

function loadRecentOrders() {
  try {
    const raw = localStorage.getItem("ember_recent_orders");
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRecentOrder(orderId) {
  const clean = String(orderId || "").toUpperCase();
  if (!clean) return;
  state.recentOrders = [clean, ...state.recentOrders.filter((id) => id !== clean)].slice(0, 5);
  localStorage.setItem("ember_recent_orders", JSON.stringify(state.recentOrders));
}

function showToast(message, type = "") {
  while (els.toastContainer.children.length >= 2) {
    els.toastContainer.firstElementChild.remove();
  }
  const el = document.createElement("div");
  el.className = `toast ${type}`.trim();
  el.textContent = message;
  els.toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.2s ease";
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

async function fetchMenu() {
  const params = new URLSearchParams();
  if (state.category !== "All") params.set("category", state.category);
  if (state.search.trim()) params.set("q", state.search.trim());
  if (state.vegOnly) params.set("veg", "true");
  params.set("sort", state.sort);

  try {
    const res = await fetch(`/api/menu?${params.toString()}`);
    if (!res.ok) throw new Error("Failed to load menu");
    const data = await res.json();
    state.menu = data.items || [];
    syncCartWithMenu(state.category === "All" && !state.search && !state.vegOnly);
    renderMenu();
    renderCart();
  } catch (err) {
    els.menuCountText.textContent = "Could not connect to the backend server.";
    showToast("Failed to load menu from server", "error");
  }
}

function syncCartWithMenu(isFullMenu) {
  if (!isFullMenu) return;
  const map = new Map(state.menu.map((item) => [item.id, item]));
  state.cart = state.cart
    .filter((entry) => {
      const dish = map.get(entry.id);
      return dish && dish.available !== false;
    })
    .map((entry) => {
      const dish = map.get(entry.id);
      return {
        id: dish.id,
        name: dish.name,
        price: dish.price,
        image: dish.image || "",
        artTheme: dish.artTheme || "saffron-spice",
        artIcon: dish.artIcon || "🍽️",
        quantity: entry.quantity,
      };
    });
  saveCart();
}

function getCartQty(id) {
  const item = state.cart.find((entry) => entry.id === id);
  return item ? item.quantity : 0;
}

function renderMenu() {
  const count = state.menu.length;
  els.menuCountText.textContent =
    count === 1 ? "1 dish ready to order" : `${count} dishes freshly made to order`;

  if (count === 0) {
    els.menuGrid.innerHTML = "";
    els.menuEmptyState.classList.remove("hidden");
    return;
  }

  els.menuEmptyState.classList.add("hidden");
  els.menuGrid.innerHTML = state.menu
    .map((dish) => {
      const qty = getCartQty(dish.id);
      const soldOut = dish.available === false;
      const badges = [];
      if (soldOut) {
        badges.push(`<span class="badge badge-soldout">Sold Out</span>`);
      } else {
        if (dish.bestseller) badges.push(`<span class="badge badge-bestseller">Bestseller</span>`);
        if (dish.veg) badges.push(`<span class="badge badge-veg">● Veg</span>`);
        if (dish.spicy) badges.push(`<span class="badge badge-spicy">🌶 Spicy</span>`);
      }

      const actionHtml = soldOut
        ? `<button type="button" class="add-btn" disabled>Unavailable</button>`
        : qty > 0
          ? `<div class="stepper" aria-label="Quantity for ${escapeHtml(dish.name)}">
               <button type="button" data-action="dec" data-id="${escapeHtml(dish.id)}" aria-label="Decrease quantity">−</button>
               <span>${qty}</span>
               <button type="button" data-action="inc" data-id="${escapeHtml(dish.id)}" aria-label="Increase quantity">+</button>
             </div>`
          : `<button type="button" class="add-btn" data-action="add" data-id="${escapeHtml(dish.id)}">+ Add</button>`;

      return `
        <article class="dish-card ${soldOut ? "sold-out" : ""}">
          <div class="dish-image-wrap">
            ${renderDishVisual(dish)}
            <div class="dish-badges">${badges.join("")}</div>
          </div>
          <div class="dish-body">
            <div class="dish-top">
              <span class="dish-rating"><span>★</span> ${Number(dish.rating || 4.8).toFixed(1)} (${dish.reviews || 1})</span>
              <span>${escapeHtml(dish.prepTime || "15 min")}</span>
            </div>
            <h3 class="dish-title">${escapeHtml(dish.name)}</h3>
            <p class="dish-desc">${escapeHtml(dish.description)}</p>
            <div class="dish-footer">
              <div>
                <span class="dish-price">${formatMoney(dish.price)}</span>
                <span class="dish-calories">${dish.calories || 550} kcal</span>
              </div>
              ${actionHtml}
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function addToCart(id) {
  const dish = state.menu.find((item) => item.id === id);
  if (!dish || dish.available === false) return;

  const existing = state.cart.find((entry) => entry.id === id);
  if (existing) {
    existing.quantity = Math.min(30, existing.quantity + 1);
  } else {
    state.cart.push({
      id: dish.id,
      name: dish.name,
      price: dish.price,
      image: dish.image || "",
      artTheme: dish.artTheme || "saffron-spice",
      artIcon: dish.artIcon || "🍽️",
      quantity: 1,
    });
  }
  saveCart();
  renderMenu();
  renderCart();
  pulseBadge();
  showToast(`Added ${dish.name} to cart`, "success");
}

function updateCartQty(id, delta) {
  const idx = state.cart.findIndex((entry) => entry.id === id);
  if (idx === -1) return;
  const nextQty = state.cart[idx].quantity + delta;
  if (nextQty <= 0) {
    state.cart.splice(idx, 1);
    if (state.cart.length === 0) {
      state.promo = null;
      els.promoInput.value = "";
      els.promoFeedback.textContent = "";
      els.promoFeedback.className = "promo-feedback";
    }
  } else {
    state.cart[idx].quantity = Math.min(30, nextQty);
  }
  saveCart();
  renderMenu();
  renderCart();
  if (delta > 0) pulseBadge();
}

function pulseBadge() {
  els.cartBadge.classList.remove("bump");
  void els.cartBadge.offsetWidth;
  els.cartBadge.classList.add("bump");
}

function getCartTotals() {
  const subtotal =
    Math.round(
      (state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0) + Number.EPSILON) * 100
    ) / 100;

  let discount = 0;
  let waivedByPromo = false;
  if (state.promo && subtotal > 0) {
    if (subtotal < (state.promo.minSubtotal || 0)) {
      state.promo = null;
      els.promoFeedback.textContent = "Subtotal dropped below promo minimum; code removed.";
      els.promoFeedback.className = "promo-feedback err";
    } else if (state.promo.type === "percent") {
      discount = Math.round(((subtotal * state.promo.value) / 100 + Number.EPSILON) * 100) / 100;
    } else if (state.promo.type === "free_delivery") {
      waivedByPromo = true;
    }
  }

  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD || waivedByPromo ? 0 : BASE_DELIVERY_FEE;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round((taxable * TAX_RATE + Number.EPSILON) * 100) / 100;
  const total = Math.round((taxable + deliveryFee + tax + Number.EPSILON) * 100) / 100;
  const itemCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);

  return { subtotal, discount, deliveryFee, tax, total, itemCount };
}

function renderCart() {
  const totals = getCartTotals();
  els.cartBadge.textContent = String(totals.itemCount);

  if (state.cart.length === 0) {
    els.freeShipNote.classList.add("hidden");
    els.cartFooterContent.classList.add("hidden");
    els.cartItemsList.innerHTML = `
      <div class="empty-state" style="padding: 36px 18px">
        <h3 style="margin-bottom: 6px">Your cart is empty</h3>
        <p style="margin: 0; font-size: 0.9rem">Add something warm from the kitchen to get started.</p>
      </div>
    `;
    return;
  }

  els.cartFooterContent.classList.remove("hidden");
  els.freeShipNote.classList.remove("hidden");
  if (totals.subtotal >= FREE_DELIVERY_THRESHOLD || (state.promo && state.promo.type === "free_delivery")) {
    els.freeShipNote.className = "free-ship-note";
    els.freeShipNote.textContent = "Free delivery unlocked on this order!";
  } else {
    const remaining = FREE_DELIVERY_THRESHOLD - totals.subtotal;
    els.freeShipNote.className = "free-ship-note pending";
    els.freeShipNote.textContent = `Add ${formatMoney(remaining)} more for free delivery.`;
  }

  els.cartItemsList.innerHTML = state.cart
    .map(
      (item) => `
      <div class="cart-item">
        ${renderThumbVisual(item)}
        <div class="cart-item-info">
          <div class="cart-item-name">${escapeHtml(item.name)}</div>
          <div class="cart-item-unit">${formatMoney(item.price)} each</div>
          <div class="cart-item-actions">
            <div class="stepper-light">
              <button type="button" data-cart-action="dec" data-id="${escapeHtml(item.id)}" aria-label="Remove one">−</button>
              <span>${item.quantity}</span>
              <button type="button" data-cart-action="inc" data-id="${escapeHtml(item.id)}" aria-label="Add one">+</button>
            </div>
            <span class="cart-item-total">${formatMoney(item.price * item.quantity)}</span>
          </div>
        </div>
      </div>
    `
    )
    .join("");

  els.cartSubtotal.textContent = formatMoney(totals.subtotal);
  if (state.promo && (totals.discount > 0 || state.promo.type === "free_delivery")) {
    els.cartDiscountRow.classList.remove("hidden");
    els.appliedPromoLabel.textContent = state.promo.code;
    els.cartDiscount.textContent =
      state.promo.type === "free_delivery" ? "Free ship" : `-${formatMoney(totals.discount)}`;
  } else {
    els.cartDiscountRow.classList.add("hidden");
  }
  els.cartDelivery.textContent = totals.deliveryFee === 0 ? "FREE" : formatMoney(totals.deliveryFee);
  els.cartTax.textContent = formatMoney(totals.tax);
  els.cartTotal.textContent = formatMoney(totals.total);
  els.checkoutItemCount.textContent = `${totals.itemCount} item${totals.itemCount === 1 ? "" : "s"}`;
  els.checkoutTotal.textContent = formatMoney(totals.total);
}

async function applyPromoCode(rawCode) {
  const code = String(rawCode ?? els.promoInput.value).trim().toUpperCase();
  const { subtotal } = getCartTotals();
  if (!code) {
    state.promo = null;
    els.promoFeedback.textContent = "";
    renderCart();
    return;
  }
  try {
    const res = await fetch("/api/promo/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal }),
    });
    const data = await res.json();
    if (!res.ok || !data.valid) {
      state.promo = null;
      els.promoFeedback.textContent = data.message || "Invalid promo code.";
      els.promoFeedback.className = "promo-feedback err";
    } else {
      state.promo = {
        code: data.code,
        type: data.type || (data.freeDelivery ? "free_delivery" : "percent"),
        value: Number(data.value || 0),
        minSubtotal: Number(data.minSubtotal || 0),
        description: data.description,
      };
      els.promoFeedback.textContent = data.message;
      els.promoFeedback.className = "promo-feedback ok";
      showToast(`Promo ${data.code} applied!`, "success");
    }
    renderCart();
  } catch {
    els.promoFeedback.textContent = "Could not verify promo code right now.";
    els.promoFeedback.className = "promo-feedback err";
  }
}

function openOverlay() {
  els.overlay.classList.add("open");
}

function closeAllOverlays() {
  els.overlay.classList.remove("open");
  els.cartDrawer.classList.remove("open");
  els.checkoutModal.classList.remove("open");
  els.trackModal.classList.remove("open");
  stopTrackPolling();
}

function openCart() {
  closeAllOverlays();
  openOverlay();
  els.cartDrawer.classList.add("open");
  renderCart();
}

function openCheckout() {
  if (state.cart.length === 0) return;
  closeAllOverlays();
  openOverlay();
  els.checkoutForm.classList.remove("hidden");
  els.orderConfirmation.classList.add("hidden");
  els.checkoutModal.classList.add("open");
  renderCart();
}

function openTracker(prefillId = "") {
  closeAllOverlays();
  openOverlay();
  els.trackModal.classList.add("open");
  renderRecentChips();
  const idToLoad = prefillId || state.recentOrders[0] || "";
  if (idToLoad) {
    els.trackInput.value = idToLoad;
    lookupOrder(idToLoad);
  }
}

function renderRecentChips() {
  const chips = [...new Set([...state.recentOrders, "EP-1001"])].slice(0, 5);
  els.recentOrderChips.innerHTML = chips
    .map(
      (id) =>
        `<button type="button" class="recent-chip" data-track-id="${escapeHtml(id)}">${escapeHtml(id)}</button>`
    )
    .join("");
}

function getStatusClass(status) {
  if (status === "Received") return "status-received";
  if (status === "Preparing") return "status-preparing";
  if (status === "Out for Delivery") return "status-out";
  if (status === "Delivered") return "status-delivered";
  return "status-cancelled";
}

function stopTrackPolling() {
  if (state.trackTimer) {
    clearInterval(state.trackTimer);
    state.trackTimer = null;
  }
}

async function lookupOrder(orderId, silent = false) {
  const clean = String(orderId || "").trim().toUpperCase();
  if (!clean) return;
  state.activeTrackId = clean;

  if (!silent) {
    els.trackResult.innerHTML = `<div class="empty-state" style="padding: 24px">Checking kitchen status…</div>`;
  }

  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`);
    const data = await res.json();
    if (!res.ok) {
      stopTrackPolling();
      els.trackResult.innerHTML = `
        <div class="empty-state" style="padding: 24px">
          <p style="margin: 0; color: var(--danger)">${escapeHtml(data.error || "Order not found.")}</p>
        </div>
      `;
      return;
    }

    renderTrackedOrder(data);
    stopTrackPolling();
    if (data.status !== "Delivered" && data.status !== "Cancelled") {
      state.trackTimer = setInterval(() => lookupOrder(clean, true), 5000);
    }
  } catch {
    if (!silent) {
      els.trackResult.innerHTML = `<div class="empty-state" style="padding: 24px">Could not reach server.</div>`;
    }
  }
}

function renderTrackedOrder(order) {
  const stages = ["Received", "Preparing", "Out for Delivery", "Delivered"];
  const currentIdx = stages.indexOf(order.status);
  const isCancelled = order.status === "Cancelled";

  const stepsHtml = isCancelled
    ? `<div style="padding: 12px; border-radius: 10px; background: var(--danger-soft); color: var(--danger); font-weight: 600; margin-bottom: 16px">This order has been cancelled by the kitchen.</div>`
    : `<div class="progress-steps">
        ${stages
          .map((stage, idx) => {
            const cls = idx < currentIdx ? "done" : idx === currentIdx ? "current" : "";
            const marker = idx < currentIdx ? "✓" : idx + 1;
            return `
              <div class="step-node ${cls}">
                <div class="step-dot">${marker}</div>
                <div class="step-label">${stage}</div>
              </div>
            `;
          })
          .join("")}
      </div>`;

  const itemsHtml = (order.items || [])
    .map(
      (item) => `
      <div class="tracker-item-row">
        <span>${item.quantity}× ${escapeHtml(item.name)}</span>
        <strong>${formatMoney(item.lineTotal)}</strong>
      </div>
    `
    )
    .join("");

  const etaText =
    order.status === "Delivered"
      ? "Delivered"
      : order.status === "Cancelled"
        ? "Cancelled"
        : `Est. ${order.etaMinutes || 25} min`;

  els.trackResult.innerHTML = `
    <div class="tracker-card">
      <div class="tracker-head">
        <div>
          <strong style="font-family: var(--font-display); font-size: 1.15rem">${escapeHtml(order.id)}</strong>
          <div style="font-size: 0.8rem; color: var(--muted)">${escapeHtml(order.customer?.name || "")} · ${etaText}</div>
        </div>
        <span class="status-badge ${getStatusClass(order.status)}">${escapeHtml(order.status)}</span>
      </div>
      ${stepsHtml}
      <div class="tracker-items">
        ${itemsHtml}
        <div class="tracker-item-row" style="border-top: 1px solid var(--border); padding-top: 8px; margin-top: 4px; font-size: 0.96rem">
          <span><strong>Total</strong> (${escapeHtml(order.paymentMethod)})</span>
          <strong>${formatMoney(order.pricing?.total)}</strong>
        </div>
      </div>
    </div>
  `;
}

async function handlePlaceOrder(event) {
  event.preventDefault();
  if (state.cart.length === 0) return;

  const paymentMethod =
    els.checkoutForm.querySelector('input[name="paymentMethod"]:checked')?.value ||
    "Card on Delivery";

  const payload = {
    customer: {
      name: document.getElementById("custName").value.trim(),
      phone: document.getElementById("custPhone").value.trim(),
      address: document.getElementById("custAddress").value.trim(),
      instructions: document.getElementById("custInstructions").value.trim(),
    },
    paymentMethod,
    promoCode: state.promo ? state.promo.code : "",
    items: state.cart.map((item) => ({ id: item.id, quantity: item.quantity })),
  };

  els.placeOrderBtn.disabled = true;
  els.placeOrderBtn.textContent = "Submitting order…";

  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Could not place order");
    }

    saveRecentOrder(data.id);
    state.cart = [];
    state.promo = null;
    els.promoInput.value = "";
    els.promoFeedback.textContent = "";
    saveCart();
    renderMenu();
    renderCart();

    els.checkoutForm.reset();
    els.checkoutForm.classList.add("hidden");
    els.orderConfirmation.classList.remove("hidden");
    els.confirmOrderId.textContent = data.id;
    els.confirmMeta.textContent = `Total charged: ${formatMoney(data.pricing.total)} · Estimated delivery in ${data.etaMinutes} min.`;
    els.trackNewOrderBtn.dataset.orderId = data.id;
    showToast(`Order ${data.id} confirmed!`, "success");
  } catch (err) {
    showToast(err.message || "Failed to place order", "error");
  } finally {
    els.placeOrderBtn.disabled = false;
    els.placeOrderBtn.textContent = "Place Order";
  }
}

// Event bindings
els.categoryPills.addEventListener("click", (event) => {
  const btn = event.target.closest(".pill-btn");
  if (!btn) return;
  state.category = btn.dataset.category;
  els.categoryPills.querySelectorAll(".pill-btn").forEach((el) => {
    el.classList.toggle("active", el === btn);
  });
  fetchMenu();
});

let searchDebounce = null;
els.searchInput.addEventListener("input", () => {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => {
    state.search = els.searchInput.value;
    fetchMenu();
  }, 180);
});

els.vegOnlyCheckbox.addEventListener("change", () => {
  state.vegOnly = els.vegOnlyCheckbox.checked;
  fetchMenu();
});

els.sortSelect.addEventListener("change", () => {
  state.sort = els.sortSelect.value;
  fetchMenu();
});

els.resetFiltersBtn.addEventListener("click", () => {
  state.category = "All";
  state.search = "";
  state.vegOnly = false;
  state.sort = "popular";
  els.searchInput.value = "";
  els.vegOnlyCheckbox.checked = false;
  els.sortSelect.value = "popular";
  els.categoryPills.querySelectorAll(".pill-btn").forEach((el) => {
    el.classList.toggle("active", el.dataset.category === "All");
  });
  fetchMenu();
});

els.menuGrid.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-action]");
  if (!btn) return;
  const { action, id } = btn.dataset;
  if (action === "add") addToCart(id);
  if (action === "inc") updateCartQty(id, 1);
  if (action === "dec") updateCartQty(id, -1);
});

els.cartItemsList.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-cart-action]");
  if (!btn) return;
  const { cartAction, id } = btn.dataset;
  if (cartAction === "inc") updateCartQty(id, 1);
  if (cartAction === "dec") updateCartQty(id, -1);
});

els.openCartBtn.addEventListener("click", openCart);
els.closeCartBtn.addEventListener("click", closeAllOverlays);
els.overlay.addEventListener("click", closeAllOverlays);
els.openCheckoutBtn.addEventListener("click", openCheckout);
els.checkoutForm.addEventListener("submit", handlePlaceOrder);
els.applyPromoBtn.addEventListener("click", () => applyPromoCode());

els.promoInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    applyPromoCode();
  }
});

document.querySelectorAll(".promo-code-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const code = chip.dataset.promo;
    els.promoInput.value = code;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    if (state.cart.length > 0) {
      openCart();
      applyPromoCode(code);
    } else {
      showToast(`Code ${code} copied — add items to apply!`);
    }
  });
});

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", closeAllOverlays);
});

["openTrackNavBtn", "mobileTrackBtn", "heroTrackBtn"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", () => openTracker());
});

els.trackNewOrderBtn.addEventListener("click", () => {
  const id = els.trackNewOrderBtn.dataset.orderId;
  openTracker(id);
});

els.trackForm.addEventListener("submit", (event) => {
  event.preventDefault();
  lookupOrder(els.trackInput.value);
});

els.recentOrderChips.addEventListener("click", (event) => {
  const chip = event.target.closest(".recent-chip");
  if (!chip) return;
  const id = chip.dataset.trackId;
  els.trackInput.value = id;
  lookupOrder(id);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeAllOverlays();
});

// Hide mobile track button on desktop via quick responsive helper
function handleResponsiveUi() {
  const mobileBtn = document.getElementById("mobileTrackBtn");
  if (mobileBtn) {
    mobileBtn.style.display = window.innerWidth <= 640 ? "inline-flex" : "none";
  }
}
window.addEventListener("resize", handleResponsiveUi);
handleResponsiveUi();

fetchMenu();
