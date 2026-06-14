const STORAGE = {
  platforms: "arcadiaSellingPrice.platforms",
  items: "arcadiaSellingPrice.items"
};

const LEGACY_STORAGE = {
  platforms: "sellingPriceApp.platforms",
  items: "sellingPriceApp.items"
};

let platforms = load(STORAGE.platforms, null) || migratePlatforms(load(LEGACY_STORAGE.platforms, null)) || [
  {
    id: crypto.randomUUID(),
    name: "Example Platform",
    commissionPct: 8,
    transactionPct: 2.18,
    otherPct: 0,
    shippingCost: 2.50,
    notes: "Edit or delete this sample."
  }
];
let items = load(STORAGE.items, null) || load(LEGACY_STORAGE.items, []) || [];
let editingPlatformId = null;
let editingItemId = null;
let deferredPrompt = null;

const $ = (id) => document.getElementById(id);
const money = (value) => `SGD ${Number(value || 0).toFixed(2)}`;

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
function save(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function num(id) { return Number($(id).value || 0); }
function nowDate() { return new Date().toLocaleString(); }

function migratePlatforms(oldPlatforms) {
  if (!Array.isArray(oldPlatforms)) return null;
  return oldPlatforms.map(p => ({
    id: p.id || crypto.randomUUID(),
    name: p.name || "Platform",
    commissionPct: Number(p.commissionPct || 0),
    transactionPct: Number(p.transactionPct || 0),
    otherPct: Number(p.otherPct ?? p.otherFee ?? 0),
    shippingCost: Number(p.shippingCost || 0),
    notes: p.notes || ""
  }));
}

function switchPage(pageId) {
  document.querySelectorAll(".tab").forEach(btn => btn.classList.toggle("active", btn.dataset.page === pageId));
  document.querySelectorAll(".page").forEach(page => page.classList.toggle("active-page", page.id === pageId));
}

document.querySelectorAll(".tab").forEach(btn => btn.addEventListener("click", () => switchPage(btn.dataset.page)));

function renderPlatformOptions() {
  const current = $("platformSelect").value;
  const select = $("platformSelect");
  select.innerHTML = platforms.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join("");
  if (platforms.some(p => p.id === current)) select.value = current;
}

function renderPlatformsTable() {
  const tbody = $("platformsTable");
  if (!platforms.length) {
    tbody.innerHTML = `<tr><td colspan="6">No platforms yet. Add one above.</td></tr>`;
    return;
  }
  tbody.innerHTML = platforms.map(p => `
    <tr>
      <td><strong>${escapeHtml(p.name)}</strong><br><span class="muted">${escapeHtml(p.notes || "")}</span></td>
      <td>${formatPct(p.commissionPct)}</td>
      <td>${formatPct(p.transactionPct)}</td>
      <td>${formatPct(p.otherPct)}</td>
      <td>${money(p.shippingCost)}</td>
      <td><div class="row-actions">
        <button class="small" onclick="editPlatform('${p.id}')">Edit</button>
        <button class="small danger" onclick="deletePlatform('${p.id}')">Delete</button>
      </div></td>
    </tr>
  `).join("");
}

function savePlatform() {
  const name = $("platformName").value.trim();
  if (!name) return alert("Enter a platform name.");
  const totalPct = num("commissionPct") + num("transactionPct") + num("otherPct");
  if (totalPct >= 100) return alert("Total platform percentage fees must be below 100%." );

  const data = {
    id: editingPlatformId || crypto.randomUUID(),
    name,
    commissionPct: num("commissionPct"),
    transactionPct: num("transactionPct"),
    otherPct: num("otherPct"),
    shippingCost: num("shippingCost"),
    notes: $("platformNotes").value.trim()
  };

  platforms = editingPlatformId
    ? platforms.map(p => p.id === editingPlatformId ? data : p)
    : [...platforms, data];
  editingPlatformId = null;
  save(STORAGE.platforms, platforms);
  clearPlatformForm();
  renderAll();
  calculate();
}

window.editPlatform = function(id) {
  const p = platforms.find(x => x.id === id);
  if (!p) return;
  editingPlatformId = id;
  $("platformName").value = p.name;
  $("commissionPct").value = p.commissionPct;
  $("transactionPct").value = p.transactionPct;
  $("otherPct").value = p.otherPct || 0;
  $("shippingCost").value = p.shippingCost || 0;
  $("platformNotes").value = p.notes || "";
  switchPage("platforms");
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.deletePlatform = function(id) {
  if (!confirm("Delete this platform?")) return;
  platforms = platforms.filter(p => p.id !== id);
  save(STORAGE.platforms, platforms);
  renderAll();
  calculate();
};

function clearPlatformForm() {
  editingPlatformId = null;
  ["platformName", "commissionPct", "transactionPct", "otherPct", "shippingCost", "platformNotes"].forEach(id => $(id).value = "");
}

function renderItemDatalist() {
  $("itemNames").innerHTML = items.map(i => `<option value="${escapeHtml(i.name)}"></option>`).join("");
}

function renderItemsTable() {
  const search = $("itemSearch").value.toLowerCase();
  const filtered = items.filter(i => i.name.toLowerCase().includes(search) || (i.notes || "").toLowerCase().includes(search));
  const tbody = $("itemsTable");
  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5">No items found.</td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map(i => `
    <tr>
      <td><strong>${escapeHtml(i.name)}</strong></td>
      <td>${money(i.cost)}</td>
      <td>${escapeHtml(i.notes || "")}</td>
      <td>${escapeHtml(i.updatedAt || "")}</td>
      <td><div class="row-actions">
        <button class="small" onclick="useItem('${i.id}')">Use</button>
        <button class="small" onclick="editItem('${i.id}')">Edit</button>
        <button class="small danger" onclick="deleteItem('${i.id}')">Delete</button>
      </div></td>
    </tr>
  `).join("");
}

function upsertItem(name, cost, notes = "") {
  if (!name || !Number.isFinite(Number(cost))) return;
  const existing = items.find(i => i.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    existing.cost = Number(cost);
    existing.notes = notes || existing.notes || "";
    existing.updatedAt = nowDate();
  } else {
    items.push({ id: crypto.randomUUID(), name, cost: Number(cost), notes, updatedAt: nowDate() });
  }
  items.sort((a,b) => a.name.localeCompare(b.name));
  save(STORAGE.items, items);
  renderItemDatalist();
  renderItemsTable();
}

function addCalculatorItemToList() {
  const name = $("calcItemName").value.trim();
  const cost = num("calcCost");
  if (!name) return alert("Enter an item name before adding it to the item list.");
  if (cost <= 0) return alert("Enter a landing cost greater than 0 before adding it to the item list.");
  upsertItem(name, cost, "Added/updated from calculator");
  alert("Item added to the item list.");
}

function saveItemFromTracker() {
  const name = $("itemName").value.trim();
  if (!name) return alert("Enter an item name.");
  upsertItem(name, num("itemCost"), $("itemNotes").value.trim());
  clearItemForm();
}

window.useItem = function(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  $("calcItemName").value = item.name;
  $("calcCost").value = item.cost;
  switchPage("calculator");
  calculate();
};

window.editItem = function(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  editingItemId = id;
  $("itemName").value = item.name;
  $("itemCost").value = item.cost;
  $("itemNotes").value = item.notes || "";
  switchPage("items");
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.deleteItem = function(id) {
  if (!confirm("Delete this item?")) return;
  items = items.filter(i => i.id !== id);
  save(STORAGE.items, items);
  renderAll();
};

function clearItemForm() {
  editingItemId = null;
  ["itemName", "itemCost", "itemNotes"].forEach(id => $(id).value = "");
}

function calculate() {
  if (!platforms.length) {
    showEmptyResult("Add at least one platform first.");
    return;
  }

  const platform = platforms.find(p => p.id === $("platformSelect").value) || platforms[0];
  const landingCost = num("calcCost");
  const profitPct = num("calcProfitPct") / 100;
  const platformPct = (Number(platform.commissionPct || 0) + Number(platform.transactionPct || 0) + Number(platform.otherPct || 0)) / 100;
  const shippingCost = Number(platform.shippingCost || 0);
  if (platformPct >= 1) {
    showEmptyResult("Platform percentage fees must be below 100%.");
    return;
  }

  if (landingCost <= 0) {
    showEmptyResult("");
    return;
  }

  const targetProfitAmount = landingCost * profitPct;
  const sellingPrice = (landingCost + shippingCost + targetProfitAmount) / (1 - platformPct);
  const platformFeeAmount = sellingPrice * platformPct;
  const actualProfit = sellingPrice - landingCost - shippingCost - platformFeeAmount;

  $("sellingPrice").textContent = money(sellingPrice);
  $("profitCheck").textContent = `Estimated profit: ${money(actualProfit)} (${formatPct(profitPct * 100)} of landing cost)`;
  $("breakdown").innerHTML = `
    <div><span>Landing cost</span><strong>${money(landingCost)}</strong></div>
    <div><span>${escapeHtml(platform.name)} shipping cost</span><strong>${money(shippingCost)}</strong></div>
    <div><span>${escapeHtml(platform.name)} percentage fees (${formatPct(platformPct * 100)} of selling price)</span><strong>${money(platformFeeAmount)}</strong></div>
    <div><span>Target profit (${formatPct(profitPct * 100)} of landing cost)</span><strong>${money(targetProfitAmount)}</strong></div>
  `;

}

function showEmptyResult(message) {
  $("sellingPrice").textContent = "—";
  $("profitCheck").textContent = message || "";
  $("breakdown").innerHTML = "";
}

function clearCalc() {
  ["calcItemName", "calcCost", "calcProfitPct"].forEach(id => $(id).value = "");
  showEmptyResult("");
}

function formatPct(value) {
  return `${Number(value || 0).toFixed(2)}%`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
}

function renderAll() {
  renderPlatformOptions();
  renderPlatformsTable();
  renderItemDatalist();
  renderItemsTable();
}

$("savePlatformBtn").addEventListener("click", savePlatform);
$("clearPlatformBtn").addEventListener("click", clearPlatformForm);
$("saveItemBtn").addEventListener("click", saveItemFromTracker);
$("clearItemBtn").addEventListener("click", clearItemForm);
$("addCalcItemBtn").addEventListener("click", addCalculatorItemToList);
$("clearCalcBtn").addEventListener("click", clearCalc);
$("itemSearch").addEventListener("input", renderItemsTable);

["calcItemName", "calcCost", "calcProfitPct", "platformSelect"].forEach(id => {
  $(id).addEventListener("input", calculate);
  $(id).addEventListener("change", calculate);
});

$("calcItemName").addEventListener("change", () => {
  const item = items.find(i => i.name.toLowerCase() === $("calcItemName").value.trim().toLowerCase());
  if (item) $("calcCost").value = item.cost;
  calculate();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  $("installBtn").classList.remove("hidden");
});
$("installBtn").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $("installBtn").classList.add("hidden");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("service-worker.js"));
}

save(STORAGE.platforms, platforms);
save(STORAGE.items, items);
renderAll();
calculate();
