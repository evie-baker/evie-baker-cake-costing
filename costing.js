(function () {
  const KEYS = { ingredients: "evieBakerIngredients", recipes: "evieBakerRecipes", fillings: "evieBakerFrostingRecipes", accessories: "evieBakerAccessories", costings: "evieBakerCostings" };
  const $ = id => document.getElementById(id);
  const el = {
    builder: $("costingBuilder"), name: $("costingName"), diameter: $("costingDiameter"), layers: $("costingLayers"), height: $("costingHeight"), spongeRecipe: $("costingSpongeRecipe"), spongeLines: $("costingSpongeLines"), spongeHint: $("spongeCostingHint"),
    fillingLines: $("costingFillingLines"), frostingLines: $("costingFrostingLines"), accessoryLines: $("costingAccessoryLines"), accessoryLibrary: $("accessoryLibrary"), overhead: $("overheadAmount"), labour: $("labourAmount"), margin: $("profitMargin"), error: $("costingError"), search: $("costingSearch"), saved: $("savedCostings"), empty: $("noCostings")
  };
  let ingredients = read(KEYS.ingredients), recipes = read(KEYS.recipes), fillings = read(KEYS.fillings), accessories = read(KEYS.accessories), savedCostings = read(KEYS.costings);
  let currentSnapshot = null;

  function read(key) { try { const val = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(val) ? val : []; } catch { return []; } }
  function write(key, data) { localStorage.setItem(key, JSON.stringify(data)); }
  function id() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
  function normalize(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function dimension(unit) { unit = normalize(unit); if (["g", "kg"].includes(unit)) return "mass"; if (["ml", "L", "tablespoon", "teaspoon", "cup"].includes(unit)) return "volume"; if (["pcs", "each"].includes(unit)) return "count"; return null; }
  function toBase(quantity, unit) { const factor = { g: 1, kg: 1000, ml: 1, L: 1000, tablespoon: 15, teaspoon: 5, cup: 240, pcs: 1, each: 1 }[normalize(unit)]; return Number(quantity) * factor; }
  function unitLabel(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function money(value) { return `GHS ${Number(value || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  function qtyText(value) { return Number(value || 0).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
  function option(select, title, value) { select.add(new Option(title, value)); }
  function sizeOf(recipe) { return recipe?.cakeSize || recipe?.sizeConfiguration || null; }
  function completeSize(size) { return size && Number(size.diameterInches) > 0 && Number(size.layers) > 0 && Number(size.finishedHeightInches) > 0; }
  function refreshData() { ingredients = read(KEYS.ingredients); recipes = read(KEYS.recipes); fillings = read(KEYS.fillings); accessories = read(KEYS.accessories); }
  function selectedSize() { return { diameterInches: Number(el.diameter.value), layers: Number(el.layers.value), finishedHeightInches: Number(el.height.value) }; }
  function volumeFactor(source, target) {
    // Finished height represents total cake height. Layer count is validated and
    // used for selecting usage records, not multiplied into volume a second time.
    const areaRatio = (target.diameterInches / source.diameterInches) ** 2;
    return areaRatio * (target.finishedHeightInches / source.finishedHeightInches);
  }
  function ingredientCost(line, quantity) {
    const ingredient = ingredients.find(item => item.id === line.ingredientId);
    if (!ingredient || dimension(ingredient.unit) !== dimension(line.unit)) return null;
    const stockBase = toBase(ingredient.quantity, ingredient.unit);
    return stockBase > 0 ? Number(ingredient.price) / stockBase * toBase(quantity, line.unit) : null;
  }
  function batchCost(recipe) {
    return (recipe.lines || []).reduce((sum, line) => sum + (ingredientCost(line, line.quantity) || 0), 0);
  }
  function buildSelect(select, placeholder, entries, titleFn) {
    const old = select.value; select.replaceChildren(); option(select, placeholder, "");
    entries.forEach(entry => option(select, titleFn(entry), entry.id));
    if (entries.some(entry => entry.id === old)) select.value = old;
  }
  function setup() {
    refreshData();
    buildSelect(el.spongeRecipe, "Choose a sponge recipe", recipes, recipe => recipe.name);
    accessoryRowsRefresh(); renderAccessoryLibrary(); updateAll();
  }
  function startNew() {
    refreshData(); currentSnapshot = null; el.name.value = ""; el.diameter.value = ""; el.layers.value = ""; el.height.value = ""; el.spongeRecipe.value = "";
    el.spongeLines.replaceChildren(); el.fillingLines.replaceChildren(); el.frostingLines.replaceChildren(); el.accessoryLines.replaceChildren(); el.overhead.value = "0"; el.labour.value = "0"; el.margin.value = "30"; el.error.textContent = ""; el.builder.hidden = false;
    buildSelect(el.spongeRecipe, "Choose a sponge recipe", recipes, recipe => recipe.name); updateAll(); el.builder.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function makeEditableRow({ name, quantity, unit, cost, kind, sourceId, sourceLine, category }) {
    const row = document.createElement("div"); row.className = "cost-line"; row.dataset.kind = kind; row.dataset.sourceId = sourceId || ""; row.dataset.category = category || "";
    const label = document.createElement("span"); label.className = "cost-line-name"; label.textContent = name;
    const amount = document.createElement("input"); amount.type = "number"; amount.min = "0"; amount.step = "any"; amount.value = quantity; amount.className = "cost-line-quantity"; amount.setAttribute("aria-label", `${name} quantity`);
    const unitText = document.createElement("span"); unitText.className = "cost-line-unit"; unitText.textContent = unitLabel(unit);
    const price = document.createElement("input"); price.type = "number"; price.min = "0"; price.step = "any"; price.value = Number(cost || 0).toFixed(2); price.className = "cost-line-price"; price.setAttribute("aria-label", `${name} cost in GHS`);
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete cost-line-remove"; remove.textContent = "×"; remove.title = `Remove ${name}`; remove.setAttribute("aria-label", `Remove ${name}`);
    row._sourceLine = sourceLine || null; row.append(label, amount, unitText, price, remove);
    amount.addEventListener("input", () => { if (row._costUpdater) row._costUpdater(); updateAll(); });
    price.addEventListener("input", updateAll); remove.addEventListener("click", () => { row.remove(); updateAll(); });
    return row;
  }
  function renderSponge() {
    refreshData();
    const recipe = recipes.find(item => item.id === el.spongeRecipe.value);
    el.spongeLines.replaceChildren();
    if (!recipe) { el.spongeHint.textContent = "Choose a sponge recipe. Size-scaled quantities will be estimated from its saved base size."; updateAll(); return; }
    const baseSize = sizeOf(recipe), target = selectedSize();
    const hasTarget = completeSize(target) && Number.isInteger(target.layers);
    const factor = completeSize(baseSize) && hasTarget ? volumeFactor(baseSize, target) : 1;
    el.spongeHint.textContent = completeSize(baseSize) && hasTarget
      ? `Base: ${baseSize.diameterInches} in · ${baseSize.layers} layer(s) · ${baseSize.finishedHeightInches} in high. New size: ${target.diameterInches} in · ${target.layers} layer(s) · ${target.finishedHeightInches} in high. Estimated volume multiplier ${factor.toLocaleString("en-GH", { maximumFractionDigits: 4 })}×. Adjust amounts and costs below; the saved recipe will not change.`
      : !completeSize(baseSize) ? "This sponge recipe has no complete base size. Original recipe quantities are shown (1×); add a base size to use automatic size estimation." : "Enter diameter, a whole layer count and finished height to calculate a size estimate.";
    const header = document.createElement("div"); header.className = "cost-line cost-line-header"; ["Ingredient", "Quantity used", "Unit", "Cost (GHS)", ""].forEach(text => { const span = document.createElement("span"); span.textContent = text; header.append(span); }); el.spongeLines.append(header);
    (recipe.lines || []).forEach(line => {
      const ingredient = ingredients.find(item => item.id === line.ingredientId);
      const suggested = Number(line.quantity) * factor;
      const row = makeEditableRow({ name: ingredient?.name || "Ingredient unavailable", quantity: suggested, unit: line.unit, cost: ingredientCost(line, suggested) || 0, kind: "sponge", sourceId: recipe.id, sourceLine: line });
      row._costUpdater = () => { const current = ingredientCost(line, Number(row.querySelector(".cost-line-quantity").value)); row.querySelector(".cost-line-price").value = current === null ? "0.00" : current.toFixed(2); };
      el.spongeLines.append(row);
    }); updateAll();
  }
  function recipeUsage(recipe, category, target) {
    if (!completeSize(target)) return [];
    return (recipe.usages || []).filter(use => (use.category === "filling" ? "filling" : "frosting") === category && Number(use.diameterInches) === target.diameterInches && Number(use.layers) === target.layers);
  }
  function addUsageRow(category) {
    refreshData();
    const container = category === "filling" ? el.fillingLines : el.frostingLines;
    const row = document.createElement("div"); row.className = "costing-usage-row"; row.dataset.category = category;
    const recipeSelect = document.createElement("select"); recipeSelect.className = "usage-recipe"; option(recipeSelect, `Choose ${category} recipe`, ""); fillings.forEach(recipe => option(recipeSelect, recipe.name, recipe.id));
    const recorded = document.createElement("select"); recorded.className = "usage-recorded";
    const quantity = document.createElement("input"); quantity.type = "number"; quantity.min = "0"; quantity.step = "any"; quantity.placeholder = "Amount used"; quantity.className = "usage-quantity";
    const unit = document.createElement("select"); unit.className = "usage-unit";
    const cost = document.createElement("input"); cost.type = "number"; cost.min = "0"; cost.step = "any"; cost.className = "usage-cost"; cost.setAttribute("aria-label", "Usage cost in GHS");
    const hint = document.createElement("p"); hint.className = "costing-hint usage-hint";
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = `Remove ${category}`; remove.setAttribute("aria-label", `Remove ${category}`);
    function calc() {
      const recipe = fillings.find(item => item.id === recipeSelect.value); const q = Number(quantity.value);
      if (!recipe || !(q >= 0) || dimension(unit.value) !== dimension(recipe.yield?.unit)) { cost.value = "0.00"; updateAll(); return; }
      const yieldBase = toBase(recipe.yield.quantity, recipe.yield.unit);
      cost.value = yieldBase > 0 ? (batchCost(recipe) / yieldBase * toBase(q, unit.value)).toFixed(2) : "0.00"; updateAll();
    }
    function updateOptions() {
      const recipe = fillings.find(item => item.id === recipeSelect.value), target = selectedSize(); const matches = recipeUsage(recipe || {}, category, target);
      recorded.replaceChildren(); option(recorded, matches.length ? "Choose a saved amount (optional)" : "No exact saved usage", "");
      matches.forEach((use, i) => option(recorded, `${use.quantity} ${unitLabel(use.unit)}`, String(i)));
      unit.replaceChildren(); ["g", "kg", "ml", "L", "pcs", "each", "tablespoon", "teaspoon", "cup"].forEach(value => option(unit, unitLabel(value), value));
      if (recipe?.yield?.unit) unit.value = normalize(recipe.yield.unit);
      unit.disabled = !recipe; quantity.value = ""; cost.value = "0.00";
      hint.textContent = !recipe ? `Choose a saved ${category} recipe.` : !completeSize(target) ? "Enter cake size and layers for matching usage, or enter the amount manually." : !matches.length ? `No saved ${category} usage for this exact size and layer count. No quantity is assumed; enter your actual amount.` : "Select a recorded amount or enter your actual amount.";
      calc();
    }
    recipeSelect.addEventListener("change", updateOptions);
    recorded.addEventListener("change", () => { const recipe = fillings.find(item => item.id === recipeSelect.value), matches = recipeUsage(recipe || {}, category, selectedSize()), use = matches[Number(recorded.value)]; if (use) { quantity.value = use.quantity; unit.value = normalize(use.unit); } calc(); });
    quantity.addEventListener("input", calc); unit.addEventListener("change", calc); cost.addEventListener("input", updateAll);
    remove.addEventListener("click", () => { row.remove(); updateAll(); });
    const wrap = document.createElement("div"); wrap.className = "usage-fields";
    [["Saved recipe", recipeSelect], ["Recorded usage", recorded], ["Quantity used", quantity], ["Unit", unit], ["Cost (GHS)", cost]].forEach(([title, control]) => { const box = document.createElement("label"); box.className = "field"; box.append(document.createTextNode(title), control); wrap.append(box); });
    row.append(wrap, remove, hint); container.append(row); updateOptions();
  }
  function accessoryRowsRefresh() { /* saved accessory choices are rendered in each new costing row */ }
  function renderAccessoryLibrary() {
    accessories = read(KEYS.accessories); el.accessoryLibrary.replaceChildren();
    accessories.forEach(item => {
      const row = document.createElement("div"); row.className = "accessory-library-row"; const text = document.createElement("span"); text.textContent = `${item.name} · ${money(item.price)} per ${item.unit}`;
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = `Delete ${item.name}`; remove.setAttribute("aria-label", `Delete ${item.name}`);
      remove.addEventListener("click", () => { accessories = accessories.filter(entry => entry.id !== item.id); write(KEYS.accessories, accessories); renderAccessoryLibrary(); refreshAccessorySelects(); }); row.append(text, remove); el.accessoryLibrary.append(row);
    });
  }
  function makeAccessoryRow() {
    const row = document.createElement("div"); row.className = "costing-accessory-row";
    const select = document.createElement("select"); select.className = "accessory-select"; option(select, "Choose item", ""); accessories.forEach(item => option(select, item.name, item.id));
    const quantity = document.createElement("input"); quantity.type = "number"; quantity.min = "0"; quantity.step = "any"; quantity.value = "1"; quantity.className = "accessory-quantity";
    const unitText = document.createElement("span"); unitText.className = "accessory-unit";
    const cost = document.createElement("input"); cost.type = "number"; cost.min = "0"; cost.step = "any"; cost.value = "0.00"; cost.className = "accessory-cost";
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.setAttribute("aria-label", "Remove accessory");
    function calculate() { const item = accessories.find(entry => entry.id === select.value); unitText.textContent = item?.unit || "—"; cost.value = item ? (Number(item.price) * Number(quantity.value || 0)).toFixed(2) : "0.00"; updateAll(); }
    select.addEventListener("change", calculate); quantity.addEventListener("input", calculate); cost.addEventListener("input", updateAll); remove.addEventListener("click", () => { row.remove(); updateAll(); });
    [["Accessory / packaging item", select], ["Quantity", quantity], ["Unit", unitText], ["Cost (GHS)", cost]].forEach(([title, control]) => { const box = document.createElement("label"); box.className = "field"; box.append(document.createTextNode(title), control); row.append(box); }); row.append(remove); el.accessoryLines.append(row); return row;
  }
  function refreshAccessorySelects() {
    el.accessoryLines.querySelectorAll(".costing-accessory-row").forEach(row => { const select = row.querySelector(".accessory-select"), selected = select.value; select.replaceChildren(); option(select, "Choose item", ""); accessories.forEach(item => option(select, item.name, item.id)); if (accessories.some(item => item.id === selected)) select.value = selected; });
  }
  function categoryTotals() {
    const sum = selector => [...document.querySelectorAll(selector)].reduce((acc, input) => acc + (Number(input.value) || 0), 0);
    const sponge = sum("#costingSpongeLines .cost-line-price"), filling = sum("#costingFillingLines .usage-cost"), frosting = sum("#costingFrostingLines .usage-cost"), accessory = sum("#costingAccessoryLines .accessory-cost");
    const overhead = Math.max(0, Number(el.overhead.value) || 0), labour = Math.max(0, Number(el.labour.value) || 0), production = sponge + filling + frosting + accessory + overhead + labour;
    const margin = Number(el.margin.value); const selling = Number.isFinite(margin) && margin >= 0 && margin < 100 ? production / (1 - margin / 100) : null; const profit = selling === null ? null : selling - production;
    $("spongeSubtotal").textContent = `Sponge cost: ${money(sponge)}`; $("fillingSubtotal").textContent = `Filling cost: ${money(filling)}`; $("frostingSubtotal").textContent = `Frosting cost: ${money(frosting)}`; $("accessorySubtotal").textContent = `Accessories & packaging: ${money(accessory)}`;
    $("summarySponge").textContent = money(sponge); $("summaryFilling").textContent = money(filling); $("summaryFrosting").textContent = money(frosting); $("summaryAccessory").textContent = money(accessory); $("summaryOverhead").textContent = money(overhead); $("summaryLabour").textContent = money(labour); $("summaryProduction").textContent = money(production);
    $("summarySelling").textContent = selling === null ? "Enter margin below 100%" : money(selling); $("summaryProfit").textContent = profit === null ? "—" : money(profit);
    return { sponge, filling, frosting, accessory, overhead, labour, production, margin, selling, profit };
  }
  function updateAll() { categoryTotals(); }
  function addAccessory() {
    const name = $("accessoryName").value.trim(), unit = $("accessoryUnit").value.trim() || "each", price = Number($("accessoryPrice").value);
    if (!name || !Number.isFinite(price) || price <= 0) { alert("Enter an item name and a valid price in GHS."); return; }
    accessories = read(KEYS.accessories); accessories.push({ id: id(), name, unit, price }); write(KEYS.accessories, accessories);
    $("accessoryName").value = ""; $("accessoryUnit").value = ""; $("accessoryPrice").value = ""; renderAccessoryLibrary(); refreshAccessorySelects();
  }
  function snapshot() {
    const totals = categoryTotals();
    if (totals.selling === null) { el.error.textContent = "Profit margin must be less than 100%."; return null; }
    const target = selectedSize();
    const rows = selector => [...document.querySelectorAll(selector)].map(row => ({ name: row.querySelector(".cost-line-name")?.textContent || row.querySelector(".usage-recipe")?.selectedOptions[0]?.textContent || row.querySelector(".accessory-select")?.selectedOptions[0]?.textContent || "Item", quantity: Number(row.querySelector(".cost-line-quantity, .usage-quantity, .accessory-quantity")?.value || 0), unit: row.querySelector(".cost-line-unit")?.textContent || row.querySelector(".usage-unit")?.value || row.querySelector(".accessory-unit")?.textContent || "", cost: Number(row.querySelector(".cost-line-price, .usage-cost, .accessory-cost")?.value || 0) }));
    const recipe = recipes.find(item => item.id === el.spongeRecipe.value); const name = el.name.value.trim() || `${target.diameterInches || "Cake"}-inch cake costing`;
    return { id: id(), name, createdAt: new Date().toISOString(), cake: target, spongeRecipeName: recipe?.name || "", lines: { sponge: rows("#costingSpongeLines .cost-line:not(.cost-line-header)"), filling: rows("#costingFillingLines .costing-usage-row"), frosting: rows("#costingFrostingLines .costing-usage-row"), accessories: rows("#costingAccessoryLines .costing-accessory-row") }, totals: { ...totals } };
  }
  function saveCosting() {
    const record = snapshot(); if (!record) return;
    savedCostings = read(KEYS.costings); savedCostings.unshift(record); write(KEYS.costings, savedCostings); el.error.textContent = "Saved. These figures are now a snapshot and will not change when prices or recipes are edited."; renderSaved();
  }
  function renderSaved() {
    savedCostings = read(KEYS.costings); const query = $("costingSearch").value.trim().toLowerCase(); const shown = savedCostings.filter(item => item.name.toLowerCase().includes(query)); const host = $("savedCostings"); host.replaceChildren();
    shown.forEach(item => { const card = document.createElement("article"); card.className = "saved-costing-card"; const info = document.createElement("div"); const title = document.createElement("h4"); title.textContent = item.name; const detail = document.createElement("p"); detail.textContent = `${item.cake.diameterInches || "—"}-inch · ${item.cake.layers || "—"} layer(s) · ${item.spongeRecipeName || "No sponge"} · Saved ${new Date(item.createdAt).toLocaleDateString()}`; info.append(title, detail); const price = document.createElement("strong"); price.textContent = money(item.totals.selling); const actions = document.createElement("div"); actions.className = "card-actions"; const view = document.createElement("button"); view.type = "button"; view.className = "button button-secondary button-small"; view.textContent = "View snapshot"; view.addEventListener("click", () => showSnapshot(item)); const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = "Delete saved costing"; remove.addEventListener("click", () => { if (!confirm(`Delete saved costing “${item.name}”?`)) return; savedCostings = savedCostings.filter(entry => entry.id !== item.id); write(KEYS.costings, savedCostings); renderSaved(); }); actions.append(view, remove); card.append(info, price, actions); host.append(card); }); $("noCostings").hidden = shown.length > 0;
  }
  function showSnapshot(item) {
    const moneyValue = n => money(n); const parts = [["Sponge", item.totals.sponge], ["Filling", item.totals.filling], ["Frosting", item.totals.frosting], ["Accessories & packaging", item.totals.accessory], ["Overhead", item.totals.overhead], ["Labour", item.totals.labour]];
    const detail = parts.map(([label, amount]) => `${label}: ${moneyValue(amount)}`).join("\n");
    alert(`${item.name}\n${item.cake.diameterInches}-inch · ${item.cake.layers} layer(s) · ${item.cake.finishedHeightInches}-inch high\n\n${detail}\n\nTotal production: ${moneyValue(item.totals.production)}\nProfit margin: ${item.totals.margin}%\nSelling price: ${moneyValue(item.totals.selling)}\nProfit: ${moneyValue(item.totals.profit)}`);
  }
  $("startCosting").addEventListener("click", startNew);
  $("saveAccessory").addEventListener("click", addAccessory);
  $("addCostAccessory").addEventListener("click", makeAccessoryRow);
  $("addCostFilling").addEventListener("click", () => addUsageRow("filling"));
  $("addCostFrosting").addEventListener("click", () => addUsageRow("frosting"));
  $("saveCosting").addEventListener("click", saveCosting);
  $("cancelCosting").addEventListener("click", () => { el.builder.hidden = true; currentSnapshot = null; });
  el.spongeRecipe.addEventListener("change", renderSponge);
  [el.diameter, el.layers, el.height].forEach(control => control.addEventListener("input", () => { renderSponge(); document.querySelectorAll(".costing-usage-row").forEach(row => row.querySelector(".usage-recipe").dispatchEvent(new Event("change"))); }));
  [el.overhead, el.labour, el.margin].forEach(control => control.addEventListener("input", updateAll));
  $("costingSearch").addEventListener("input", renderSaved);
  renderAccessoryLibrary(); renderSaved(); setup();
})();
