const state = {
  tab: "orders",
  orders: [],
  menu: [],
  statusFilter: "All",
  refreshTimer: null,
};

const els = {
  statRevenue: document.getElementById("statRevenue"),
  statActive: document.getElementById("statActive"),
  statTotalOrders: document.getElementById("statTotalOrders"),
  statMenu: document.getElementById("statMenu"),
  statTopDish: document.getElementById("statTopDish"),
  statTopDishCount: document.getElementById("statTopDishCount"),
  ordersPanel: document.getElementById("ordersPanel"),
  menuPanel: document.getElementById("menuPanel"),
  ordersFilterBar: document.getElementById("ordersFilterBar"),
  orderStatusFilter: document.getElementById("orderStatusFilter"),
  ordersList: document.getElementById("ordersList"),
  menuTableBody: document.getElementById("menuTableBody"),
  refreshBtn: document.getElementById("refreshBtn"),
  autoRefreshToggle: document.getElementById("autoRefreshToggle"),
  addDishBtn: document.getElementById("addDishBtn"),
  overlay: document.getElementById("overlay"),
  dishModal: document.getElementById("dishModal"),
  dishModalTitle: document.getElementById("dishModalTitle"),
  closeDishModalBtn: document.getElementById("closeDishModalBtn"),
  dishForm: document.getElementById("dishForm"),
  saveDishBtn: document.getElementById("saveDishBtn"),
  toastContainer: document.getElementById("toastContainer"),
};

function formatMoney(val) {
  const num = Math.round((Number(val || 0) + Number.EPSILON) * 100) / 100;
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

function renderDishThumb(dish) {
  if (dish.image) {
    return `<img src="${escapeHtml(dish.image)}" alt="${escapeHtml(dish.name)}" />`;
  }
  const theme = escapeHtml(dish.artTheme || "saffron-spice");
  const icon = escapeHtml(dish.artIcon || "🍽️");
  return `<div class="thumb-art sm theme-${theme}" aria-hidden="true">${icon}</div>`;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTime(iso) {
  try {
    const date = new Date(iso);
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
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

function getStatusClass(status) {
  if (status === "Received") return "status-received";
  if (status === "Preparing") return "status-preparing";
  if (status === "Out for Delivery") return "status-out";
  if (status === "Delivered") return "status-delivered";
  return "status-cancelled";
}

async function refreshAll() {
  try {
    const [statsRes, ordersRes, menuRes] = await Promise.all([
      fetch("/api/stats"),
      fetch(
        `/api/orders${state.statusFilter !== "All" ? `?status=${encodeURIComponent(state.statusFilter)}` : ""}`
      ),
      fetch("/api/menu?sort=popular"),
    ]);

    const stats = await statsRes.json();
    const ordersData = await ordersRes.json();
    const menuData = await menuRes.json();

    state.orders = ordersData.orders || [];
    state.menu = menuData.items || [];

    els.statRevenue.textContent = formatMoney(stats.revenue);
    els.statActive.textContent = String(stats.activeOrders || 0);
    els.statTotalOrders.textContent = `${stats.totalOrders || 0} total orders`;
    els.statMenu.textContent = `${stats.availableMenuCount || 0} / ${stats.menuCount || 0}`;
    els.statTopDish.textContent = stats.topDish || "—";
    els.statTopDishCount.textContent = stats.topDishCount ? `${stats.topDishCount} ordered` : "No orders yet";

    renderOrders();
    renderMenuTable();
  } catch {
    showToast("Failed to sync with backend API", "error");
  }
}

function renderOrders() {
  if (state.orders.length === 0) {
    els.ordersList.innerHTML = `
      <div class="empty-state">
        <h3>No orders found</h3>
        <p>Orders placed on the customer storefront will appear here in real time.</p>
      </div>
    `;
    return;
  }

  els.ordersList.innerHTML = state.orders
    .map((order) => {
      const itemsHtml = (order.items || [])
        .map(
          (item) => `
          <div>
            <span>${item.quantity}× ${escapeHtml(item.name)}</span>
            <strong>${formatMoney(item.lineTotal)}</strong>
          </div>
        `
        )
        .join("");

      const actionButtons = [];
      if (order.status === "Received") {
        actionButtons.push(
          `<button type="button" class="btn btn-primary btn-sm" data-status-btn="Preparing" data-id="${escapeHtml(order.id)}">Start Preparing</button>`
        );
      }
      if (order.status === "Preparing") {
        actionButtons.push(
          `<button type="button" class="btn btn-primary btn-sm" data-status-btn="Out for Delivery" data-id="${escapeHtml(order.id)}">Out for Delivery</button>`
        );
      }
      if (order.status === "Out for Delivery") {
        actionButtons.push(
          `<button type="button" class="btn btn-dark btn-sm" data-status-btn="Delivered" data-id="${escapeHtml(order.id)}">Mark Delivered</button>`
        );
      }
      if (order.status !== "Delivered" && order.status !== "Cancelled") {
        actionButtons.push(
          `<button type="button" class="btn btn-danger btn-sm" data-status-btn="Cancelled" data-id="${escapeHtml(order.id)}">Cancel</button>`
        );
      }

      return `
        <article class="order-card">
          <div class="order-card-head">
            <div>
              <span class="order-id-text">${escapeHtml(order.id)}</span>
              <span class="order-meta"> · ${formatTime(order.createdAt)} · ${escapeHtml(order.paymentMethod)}</span>
            </div>
            <span class="status-badge ${getStatusClass(order.status)}">${escapeHtml(order.status)}</span>
          </div>

          <div class="order-grid">
            <div>
              <div style="font-weight: 700; margin-bottom: 2px">${escapeHtml(order.customer?.name)}</div>
              <div class="order-meta">${escapeHtml(order.customer?.phone)}</div>
              <div style="font-size: 0.9rem; margin-top: 4px">${escapeHtml(order.customer?.address)}</div>
              ${
                order.customer?.instructions
                  ? `<div class="order-meta" style="margin-top: 4px; font-style: italic">Note: "${escapeHtml(order.customer.instructions)}"</div>`
                  : ""
              }
            </div>

            <div class="order-items-mini">
              ${itemsHtml}
              ${
                order.promoCode
                  ? `<div style="color: var(--green); font-size: 0.82rem; margin-top: 4px"><span>Promo (${escapeHtml(order.promoCode)})</span><span>-${formatMoney(order.pricing?.discount)}</span></div>`
                  : ""
              }
              <div style="border-top: 1px solid #f0e8de; padding-top: 6px; margin-top: 4px">
                <strong>Order Total</strong>
                <strong>${formatMoney(order.pricing?.total)}</strong>
              </div>
            </div>
          </div>

          <div class="order-actions">
            <div style="display: flex; flex-wrap: wrap; gap: 8px">
              ${actionButtons.join("") || `<span class="order-meta">Completed order</span>`}
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-delete-order="${escapeHtml(order.id)}">Remove</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderMenuTable() {
  if (state.menu.length === 0) {
    els.menuTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:28px">No menu items yet. Add your first dish!</td></tr>`;
    return;
  }

  els.menuTableBody.innerHTML = state.menu
    .map((dish) => {
      const inStock = dish.available !== false;
      const tags = [
        dish.veg ? "Veg" : "Non-veg",
        dish.spicy ? "Spicy" : "",
        dish.bestseller ? "Bestseller" : "",
      ]
        .filter(Boolean)
        .join(" · ");

      return `
        <tr>
          <td>
            <div class="dish-cell">
              ${renderDishThumb(dish)}
              <div>
                <div style="font-weight: 600">${escapeHtml(dish.name)}</div>
                <div class="order-meta">${escapeHtml(dish.prepTime || "15 min")}</div>
              </div>
            </div>
          </td>
          <td>${escapeHtml(dish.category)}</td>
          <td><strong>${formatMoney(dish.price)}</strong></td>
          <td style="font-size: 0.84rem; color: var(--muted)">${tags}</td>
          <td>
            <button
              type="button"
              class="stock-toggle ${inStock ? "in" : "out"}"
              data-toggle-stock="${escapeHtml(dish.id)}"
              data-next-available="${inStock ? "false" : "true"}"
            >
              ${inStock ? "In Stock" : "Sold Out"}
            </button>
          </td>
          <td style="text-align: right; white-space: nowrap">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-dish="${escapeHtml(dish.id)}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-delete-dish="${escapeHtml(dish.id)}">Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function openDishModal(dish = null) {
  els.dishForm.reset();
  if (dish) {
    els.dishModalTitle.textContent = "Edit Dish";
    document.getElementById("dishId").value = dish.id;
    document.getElementById("dishName").value = dish.name;
    document.getElementById("dishCategory").value = dish.category;
    document.getElementById("dishPrice").value = dish.price;
    document.getElementById("dishPrepTime").value = dish.prepTime || "15 min";
    document.getElementById("dishDescription").value = dish.description || "";
    document.getElementById("dishImage").value = dish.image || "";
    document.getElementById("dishVeg").checked = Boolean(dish.veg);
    document.getElementById("dishSpicy").checked = Boolean(dish.spicy);
    document.getElementById("dishBestseller").checked = Boolean(dish.bestseller);
    document.getElementById("dishAvailable").checked = dish.available !== false;
  } else {
    els.dishModalTitle.textContent = "Add New Dish";
    document.getElementById("dishId").value = "";
    document.getElementById("dishImage").value = "";
    document.getElementById("dishAvailable").checked = true;
  }
  els.overlay.classList.add("open");
  els.dishModal.classList.add("open");
}

function closeDishModal() {
  els.overlay.classList.remove("open");
  els.dishModal.classList.remove("open");
}

async function handleSaveDish(event) {
  event.preventDefault();
  const id = document.getElementById("dishId").value.trim();
  const payload = {
    name: document.getElementById("dishName").value.trim(),
    category: document.getElementById("dishCategory").value,
    price: Number(document.getElementById("dishPrice").value),
    prepTime: document.getElementById("dishPrepTime").value.trim() || "15 min",
    description: document.getElementById("dishDescription").value.trim(),
    image: document.getElementById("dishImage").value.trim(),
    veg: document.getElementById("dishVeg").checked,
    spicy: document.getElementById("dishSpicy").checked,
    bestseller: document.getElementById("dishBestseller").checked,
    available: document.getElementById("dishAvailable").checked,
  };

  els.saveDishBtn.disabled = true;
  try {
    const res = await fetch(id ? `/api/menu/${encodeURIComponent(id)}` : "/api/menu", {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not save dish");

    closeDishModal();
    showToast(id ? `Updated ${data.name}` : `Added ${data.name}`, "success");
    await refreshAll();
  } catch (err) {
    showToast(err.message || "Error saving dish", "error");
  } finally {
    els.saveDishBtn.disabled = false;
  }
}

function setupAutoRefresh() {
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  if (els.autoRefreshToggle.checked) {
    state.refreshTimer = setInterval(refreshAll, 5000);
  }
}

// Events
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.tab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    els.ordersPanel.classList.toggle("hidden", state.tab !== "orders");
    els.ordersFilterBar.classList.toggle("hidden", state.tab !== "orders");
    els.menuPanel.classList.toggle("hidden", state.tab !== "menu");
  });
});

els.orderStatusFilter.addEventListener("change", () => {
  state.statusFilter = els.orderStatusFilter.value;
  refreshAll();
});

els.refreshBtn.addEventListener("click", refreshAll);
els.autoRefreshToggle.addEventListener("change", setupAutoRefresh);
els.addDishBtn.addEventListener("click", () => openDishModal());
els.closeDishModalBtn.addEventListener("click", closeDishModal);
els.overlay.addEventListener("click", closeDishModal);
els.dishForm.addEventListener("submit", handleSaveDish);

els.ordersList.addEventListener("click", async (event) => {
  const statusBtn = event.target.closest("button[data-status-btn]");
  if (statusBtn) {
    const id = statusBtn.dataset.id;
    const status = statusBtn.dataset.statusBtn;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Update failed");
      showToast(`Order ${id} → ${status}`, "success");
      await refreshAll();
    } catch {
      showToast("Failed to update order status", "error");
    }
    return;
  }

  const delBtn = event.target.closest("button[data-delete-order]");
  if (delBtn) {
    const id = delBtn.dataset.deleteOrder;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      showToast(`Removed ${id}`);
      await refreshAll();
    } catch {
      showToast("Failed to delete order", "error");
    }
  }
});

els.menuTableBody.addEventListener("click", async (event) => {
  const stockBtn = event.target.closest("button[data-toggle-stock]");
  if (stockBtn) {
    const id = stockBtn.dataset.toggleStock;
    const available = stockBtn.dataset.nextAvailable === "true";
    try {
      const res = await fetch(`/api/menu/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ available }),
      });
      if (!res.ok) throw new Error("Failed");
      showToast(available ? "Marked In Stock" : "Marked Sold Out", "success");
      await refreshAll();
    } catch {
      showToast("Failed to toggle availability", "error");
    }
    return;
  }

  const editBtn = event.target.closest("button[data-edit-dish]");
  if (editBtn) {
    const dish = state.menu.find((item) => item.id === editBtn.dataset.editDish);
    if (dish) openDishModal(dish);
    return;
  }

  const delBtn = event.target.closest("button[data-delete-dish]");
  if (delBtn) {
    const id = delBtn.dataset.deleteDish;
    const dish = state.menu.find((item) => item.id === id);
    try {
      const res = await fetch(`/api/menu/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      showToast(`Deleted ${dish?.name || id}`);
      await refreshAll();
    } catch {
      showToast("Failed to delete dish", "error");
    }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeDishModal();
});

refreshAll();
setupAutoRefresh();
