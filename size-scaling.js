(function () {
  const RECIPES_KEY = "evieBakerRecipes";
  const INGREDIENTS_KEY = "evieBakerIngredients";
  const ACCESSORIES_KEY = "evieBakerAccessories";
  const $ = id => document.getElementById(id);
  const recipeSelect = $("sizerRecipe");
  const targetDiameter = $("targetDiameter");
  const targetLayers = $("targetLayers");
  const targetHeight = $("targetHeight");
  const note = $("sizerNote");
  const results = $("sizerResults");
  const factorText = $("sizerFactor");
  const rows = $("sizerIngredientRows");
  const totalText = $("sizerGrandTotal");
  let recipes = readArray(RECIPES_KEY);
  let ingredients = readArray(INGREDIENTS_KEY);
  let currentRecipe = null;

  function readArray(key) {
    try { const value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; }
    catch { return []; }
  }
  function norm(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function dimension(unit) {
    unit = norm(unit);
    if (["g", "kg"].includes(unit)) return "mass";
    if (["ml", "L", "tablespoon", "teaspoon", "cup"].includes(unit)) return "volume";
    if (["pcs", "each"].includes(unit)) return "count";
    return null;
  }
  function base(quantity, unit) {
    const factor = { g: 1, kg: 1000, ml: 1, L: 1000, tablespoon: 15, teaspoon: 5, cup: 240, pcs: 1, each: 1 }[norm(unit)];
    return Number(quantity) * factor;
  }
  function unitLabel(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function number(value) { return Number(value).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
  function money(value) { return `GHS ${Number(value || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  function sizeOf(recipe) { return recipe?.cakeSize || recipe?.sizeConfiguration || null; }
  function completeSize(size) { return size && Number(size.diameterInches) > 0 && Number(size.layers) > 0 && Number(size.finishedHeightInches) > 0; }

  // The separate stock page shares the existing accessory storage key consumed by costing.js.
  function addAccessoryPage() {
    const nav = document.querySelector(".main-nav");
    const costing = $("costing");
    if (!nav || !costing || $("accessories")) return;

    const links = [...nav.querySelectorAll("[data-view-link]")];
    const costingLink = links.find(link => link.dataset.viewLink === "costing") || links.at(-1);
    if (!costingLink) return;
    const accessoryLink = document.createElement("a");
    accessoryLink.className = "nav-link";
    accessoryLink.href = "#accessories";
    accessoryLink.dataset.viewLink = "accessories";
    accessoryLink.textContent = "▧ Accessories & packaging";
    nav.insertBefore(accessoryLink, costingLink);
    const costingNavLink = links.find(link => link.dataset.viewLink === "costing");
    if (costingNavLink) costingNavLink.textContent = "▤ Final Cake Costing & Pricing";

    const page = document.createElement("main");
    page.id = "accessories";
    page.className = "page-container app-view";
    page.hidden = true;
    page.innerHTML = `
      <section class="page-heading"><div><p class="eyebrow">REUSABLE ITEM DATABASE</p><h2>Accessories & packaging</h2></div><div class="ingredient-count" id="accessoryCount">0 items</div></section>
      <p class="accessory-page-intro">Add packaging and decorations once. Their saved unit costs are available for each new cake costing.</p>
      <section class="form-card accessory-manager" aria-labelledby="accessoryFormTitle">
        <h3 id="accessoryFormTitle">Add an item</h3>
        <form id="accessoryForm" novalidate>
          <input type="hidden" id="accessoryId">
          <div class="accessory-form-grid">
            <div class="field"><label for="accessoryItemName">Item name</label><input id="accessoryItemName" maxlength="100" placeholder="e.g. Cake box" required></div>
            <div class="field"><label for="accessoryPurchasePrice">Total purchase price (GHS)</label><input id="accessoryPurchasePrice" type="number" min="0.01" step="any" placeholder="120.00" required></div>
            <div class="field"><label for="accessoryPurchaseQuantity">Quantity purchased</label><input id="accessoryPurchaseQuantity" type="number" min="0.0001" step="any" placeholder="10" required></div>
            <div class="field"><label for="accessoryPurchaseUnit">Purchase unit</label><select id="accessoryPurchaseUnit"><option value="pcs">pcs</option><option value="pack">pack</option><option value="roll">roll</option><option value="set">set</option><option value="each">each</option><option value="other">Other…</option></select><input id="accessoryOtherUnit" maxlength="24" placeholder="Enter unit" hidden></div>
          </div>
          <p class="accessory-unit-preview" id="accessoryUnitPreview">Cost per unit: GHS 0.00</p>
          <p class="form-error" id="accessoryFormError" role="alert"></p>
          <div class="form-actions"><button class="button button-primary" id="accessorySaveButton" type="submit">Save item</button><button class="button button-secondary" id="accessoryCancelButton" type="button" hidden>Cancel edit</button></div>
        </form>
      </section>
      <section class="database-section"><div class="database-heading"><h3>Saved accessories & packaging</h3><label class="search-box" for="accessorySearch"><span aria-hidden="true">⌕</span><input id="accessorySearch" type="search" placeholder="Search items"></label></div><div class="accessory-items" id="accessoryItems"></div><div class="empty-state" id="accessoryEmpty"><div class="empty-icon" aria-hidden="true">▧</div><h3>No saved items yet</h3><p>Add cake boxes, boards, dowels, toppers, ribbons, candles and decorations.</p></div></section>`;
    costing.parentNode.insertBefore(page, costing);

    const form = $("accessoryForm"), idInput = $("accessoryId"), itemName = $("accessoryItemName"), purchasePrice = $("accessoryPurchasePrice"), purchaseQty = $("accessoryPurchaseQuantity"), unitSelect = $("accessoryPurchaseUnit"), otherUnit = $("accessoryOtherUnit");
    const error = $("accessoryFormError"), preview = $("accessoryUnitPreview"), saveButton = $("accessorySaveButton"), cancelButton = $("accessoryCancelButton"), host = $("accessoryItems"), search = $("accessorySearch");
    const currency = amount => money(amount);
    function records() { return readArray(ACCESSORIES_KEY); }
    function writeRecords(items) { localStorage.setItem(ACCESSORIES_KEY, JSON.stringify(items)); }
    function effectiveUnit() { return unitSelect.value === "other" ? otherUnit.value.trim() : unitSelect.value; }
    function updatePreview() {
      const total = Number(purchasePrice.value), quantity = Number(purchaseQty.value);
      preview.textContent = `Cost per unit: ${currency(total > 0 && quantity > 0 ? total / quantity : 0)}`;
    }
    function resetForm() {
      form.reset(); idInput.value = ""; otherUnit.hidden = true; error.textContent = "";
      $("accessoryFormTitle").textContent = "Add an item"; saveButton.textContent = "Save item"; cancelButton.hidden = true; updatePreview();
    }
    function render() {
      const items = records(), query = search.value.trim().toLowerCase();
      host.replaceChildren();
      items.filter(item => (item.name || "").toLowerCase().includes(query)).forEach(item => {
        // Legacy entries stored price as the unit cost; new entries retain that same property for costing.js compatibility.
        const unitCost = Number(item.price ?? (Number(item.purchasePrice) / Number(item.purchaseQuantity)) ?? 0);
        const quantity = Number(item.purchaseQuantity) > 0 ? Number(item.purchaseQuantity) : 1;
        const totalPrice = Number(item.purchasePrice) > 0 ? Number(item.purchasePrice) : Number(item.price || 0);
        const unit = item.unit || "each";
        const card = document.createElement("article"); card.className = "accessory-item-card";
        const details = document.createElement("div"); details.className = "accessory-item-info";
        const title = document.createElement("h4"); title.textContent = item.name;
        const description = document.createElement("p"); description.textContent = `Purchase: ${currency(totalPrice)} for ${number(quantity)} ${unit} · ${currency(unitCost)} per ${unit}`;
        details.append(title, description);
        const actions = document.createElement("div"); actions.className = "card-actions";
        const edit = document.createElement("button"); edit.type = "button"; edit.className = "icon-button"; edit.textContent = "✎"; edit.title = `Edit ${item.name}`; edit.setAttribute("aria-label", `Edit ${item.name}`);
        edit.addEventListener("click", () => {
          idInput.value = item.id; itemName.value = item.name;
          purchasePrice.value = item.purchasePrice ?? item.price ?? ""; purchaseQty.value = item.purchaseQuantity ?? 1;
          const knownUnits = ["pcs", "pack", "roll", "set", "each"];
          if (knownUnits.includes(unit)) { unitSelect.value = unit; otherUnit.hidden = true; }
          else { unitSelect.value = "other"; otherUnit.hidden = false; otherUnit.value = unit; }
          $("accessoryFormTitle").textContent = "Edit item"; saveButton.textContent = "Update item"; cancelButton.hidden = false; error.textContent = ""; updatePreview();
          form.scrollIntoView({ behavior: "smooth", block: "start" }); itemName.focus();
        });
        const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = `Delete ${item.name}`; remove.setAttribute("aria-label", `Delete ${item.name}`);
        remove.addEventListener("click", () => {
          if (!confirm(`Delete “${item.name}” from accessories and packaging?`)) return;
          writeRecords(records().filter(entry => entry.id !== item.id)); render();
        });
        actions.append(edit, remove); card.append(details, actions); host.append(card);
      });
      const count = items.length; $("accessoryCount").textContent = `${count} ${count === 1 ? "item" : "items"}`;
      $("accessoryEmpty").hidden = host.children.length > 0;
    }
    unitSelect.addEventListener("change", () => { otherUnit.hidden = unitSelect.value !== "other"; updatePreview(); });
    [otherUnit, purchasePrice, purchaseQty].forEach(control => control.addEventListener("input", updatePreview));
    search.addEventListener("input", render); cancelButton.addEventListener("click", resetForm);
    form.addEventListener("submit", event => {
      event.preventDefault(); error.textContent = "";
      const name = itemName.value.trim(), total = Number(purchasePrice.value), quantity = Number(purchaseQty.value), unit = effectiveUnit();
      if (!name || !Number.isFinite(total) || total <= 0 || !Number.isFinite(quantity) || quantity <= 0 || !unit) { error.textContent = "Enter an item name, purchase price, quantity and unit."; return; }
      const items = records(), existingId = idInput.value;
      const record = { id: existingId || (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`), name, purchasePrice: total, purchaseQuantity: quantity, unit, price: total / quantity };
      if (existingId) writeRecords(items.map(item => item.id === existingId ? { ...item, ...record } : item));
      else writeRecords([record, ...items]);
      resetForm(); render();
    });
    render();

    // Keep this catalog page distinct while sharing the same page/navigation behavior as the existing app.
    document.querySelectorAll("[data-view-link]").forEach(link => link.addEventListener("click", event => {
      event.preventDefault(); const target = link.dataset.viewLink;
      document.querySelectorAll(".app-view").forEach(view => { view.hidden = view.id !== target; });
      document.querySelectorAll("[data-view-link]").forEach(navLink => {
        navLink.classList.toggle("active", navLink === link);
        if (navLink === link) navLink.setAttribute("aria-current", "page"); else navLink.removeAttribute("aria-current");
      });
      history.replaceState(null, "", `#${target}`);
    }));
    const initial = location.hash.slice(1);
    if (initial && $(initial)) {
      document.querySelectorAll(".app-view").forEach(view => { view.hidden = view.id !== initial; });
      document.querySelectorAll("[data-view-link]").forEach(link => {
        const active = link.dataset.viewLink === initial; link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
      });
    }

    // The old inline accessory editor would duplicate the new dedicated management page.
    document.querySelectorAll(".accessory-entry, #accessoryLibrary").forEach(element => { element.hidden = true; });
  }

  function renderRecipeChoices() {
    recipes = readArray(RECIPES_KEY);
    const selected = recipeSelect.value;
    recipeSelect.replaceChildren(new Option("Choose a recipe", ""));
    recipes.forEach(recipe => {
      const size = sizeOf(recipe);
      const suffix = completeSize(size) ? ` · base ${size.diameterInches} in, ${size.layers} layer${Number(size.layers) === 1 ? "" : "s"}, ${size.finishedHeightInches} in high` : " · base size incomplete";
      recipeSelect.add(new Option(`${recipe.name}${suffix}`, recipe.id));
    });
    if (recipes.some(recipe => recipe.id === selected)) recipeSelect.value = selected;
    selectRecipe();
  }
  function estimateFactor(original, target) {
    const originalPanArea = Math.PI * (Number(original.diameterInches) / 2) ** 2;
    const targetPanArea = Math.PI * (Number(target.diameterInches) / 2) ** 2;
    const originalLayerHeight = Number(original.finishedHeightInches) / Number(original.layers);
    const targetLayerHeight = Number(target.finishedHeightInches) / Number(target.layers);
    const areaRatio = targetPanArea / originalPanArea;
    const layerVolumeRatio = (Number(target.layers) * targetLayerHeight) / (Number(original.layers) * originalLayerHeight);
    return areaRatio * layerVolumeRatio;
  }
  function selectRecipe() {
    recipes = readArray(RECIPES_KEY); ingredients = readArray(INGREDIENTS_KEY);
    currentRecipe = recipes.find(recipe => recipe.id === recipeSelect.value) || null;
    const original = currentRecipe && sizeOf(currentRecipe);
    if (!currentRecipe) { note.textContent = "Choose a saved recipe with a base cake size to begin."; results.hidden = true; return; }
    if (!completeSize(original)) { note.textContent = "This recipe has no complete saved base diameter, layer count and finished height. Edit the recipe to add all three before estimating its new size."; results.hidden = true; return; }
    targetDiameter.value = String(original.diameterInches); targetLayers.value = String(original.layers); targetHeight.value = String(original.finishedHeightInches);
    note.textContent = `Original saved size: ${original.diameterInches}-inch · ${original.layers} layer${Number(original.layers) === 1 ? "" : "s"} · ${original.finishedHeightInches}-inch finished height.`;
    renderEstimate();
  }
  function ingredientCost(line, quantity) {
    const ingredient = ingredients.find(item => item.id === line.ingredientId);
    if (!ingredient || dimension(ingredient.unit) !== dimension(line.unit)) return null;
    const purchaseBase = base(ingredient.quantity, ingredient.unit);
    return purchaseBase > 0 ? Number(ingredient.price) / purchaseBase * base(quantity, line.unit) : null;
  }
  function renderEstimate() {
    const original = sizeOf(currentRecipe);
    const target = { diameterInches: Number(targetDiameter.value), layers: Number(targetLayers.value), finishedHeightInches: Number(targetHeight.value) };
    if (!completeSize(target)) { note.textContent = "Enter a valid diameter, whole number of layers, and finished height to see the estimate."; results.hidden = true; return; }
    if (!Number.isInteger(target.layers)) { note.textContent = "Layer count must be a whole number."; results.hidden = true; return; }
    const factor = estimateFactor(original, target);
    if (!Number.isFinite(factor) || factor <= 0) { note.textContent = "These cake dimensions cannot be used to calculate an estimate."; results.hidden = true; return; }
    note.textContent = `Original: ${original.diameterInches}-inch · ${original.layers} layer${Number(original.layers) === 1 ? "" : "s"} · ${original.finishedHeightInches}-inch high. New cake: ${target.diameterInches}-inch · ${target.layers} layer${target.layers === 1 ? "" : "s"} · ${target.finishedHeightInches}-inch high.`;
    factorText.textContent = `Estimated ingredient multiplier: ${number(factor)}× · Review and adjust the suggested amounts below.`;
    rows.replaceChildren();
    const header = document.createElement("div"); header.className = "recipe-cost-row recipe-cost-header";
    ["Ingredient", "Original amount", "Suggested / adjusted amount", "Cost"].forEach(text => { const cell = document.createElement("span"); cell.textContent = text; header.appendChild(cell); }); rows.appendChild(header);
    (currentRecipe.lines || []).forEach(line => {
      const row = document.createElement("div"); row.className = "recipe-cost-row sizer-row";
      const ingredient = ingredients.find(item => item.id === line.ingredientId);
      const nameCell = document.createElement("span"); nameCell.textContent = ingredient?.name || "Ingredient unavailable";
      const originalCell = document.createElement("span"); originalCell.textContent = `${number(line.quantity)} ${unitLabel(line.unit)}`;
      const adjusted = document.createElement("input"); adjusted.className = "sizer-adjusted-quantity"; adjusted.type = "number"; adjusted.min = "0.0001"; adjusted.step = "any"; adjusted.value = Number(line.quantity) * factor; adjusted.setAttribute("aria-label", `Adjusted quantity for ${ingredient?.name || "ingredient"}`);
      const amountCell = document.createElement("span"); amountCell.className = "sizer-amount-cell"; amountCell.append(adjusted, document.createTextNode(` ${unitLabel(line.unit)}`));
      const costCell = document.createElement("span"); costCell.className = "sizer-line-cost";
      adjusted.addEventListener("input", () => {
        const amount = Number(adjusted.value), cost = amount > 0 ? ingredientCost(line, amount) : null;
        costCell.textContent = cost === null ? "Unavailable" : money(cost);
        let total = 0, unavailable = false;
        rows.querySelectorAll(".sizer-row").forEach(item => { const text = item.querySelector(".sizer-line-cost").textContent; if (text === "Unavailable") unavailable = true; else total += Number(text.replace("GHS", "").replaceAll(",", "").trim()); });
        totalText.textContent = unavailable ? `Adjusted sponge recipe cost: ${money(total)} · Some ingredient costs are unavailable` : `Adjusted sponge recipe cost: ${money(total)}`;
      });
      row.append(nameCell, originalCell, amountCell, costCell); rows.appendChild(row); adjusted.dispatchEvent(new Event("input"));
    });
    results.hidden = false;
  }

  addAccessoryPage();
  recipeSelect.addEventListener("change", selectRecipe);
  [targetDiameter, targetLayers, targetHeight].forEach(control => control.addEventListener("input", renderEstimate));
  renderRecipeChoices();
})();
