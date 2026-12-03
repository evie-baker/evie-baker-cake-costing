(function () {
  const INGREDIENTS_KEY = "evieBakerIngredients";
  const RECIPES_KEY = "evieBakerRecipes";
  // Reuse the existing key so frosting recipes already saved in the browser are retained.
  const STORAGE_KEY = "evieBakerFrostingRecipes";
  const UNITS = ["g", "kg", "ml", "L", "pcs", "each", "tablespoon", "teaspoon", "cup"];
  const DIAMETERS = [4, 5, 6, 7, 8, 9, 10, 12];
  const $ = id => document.getElementById(id);
  const el = {
    editor: $("frostingEditor"), form: $("frostingForm"), id: $("frostingId"), name: $("frostingName"),
    lines: $("frostingLines"), yieldQuantity: $("frostingYieldQuantity"), yieldUnit: $("frostingYieldUnit"),
    usages: $("frostingUsages"), error: $("frostingFormError"), list: $("frostingList"), empty: $("frostingEmpty"),
    search: $("frostingSearch"), detail: $("frostingDetail"), cakeSelect: $("pricingCakeSelect"), cakeNote: $("cakeMatchNote"),
    fillingRows: $("cakeFillingRows"), frostingRows: $("cakeFrostingRows"), fillingTotal: $("cakeFillingTotal"), frostingTotal: $("cakeFrostingTotal")
  };
  let ingredients = readArray(INGREDIENTS_KEY), cakeRecipes = readArray(RECIPES_KEY), recipes = readArray(STORAGE_KEY);

  function readArray(key) { try { const result = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(result) ? result : []; } catch { return []; } }
  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes)); }
  function uid() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
  function normalize(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
  function label(unit) { return ({ g: "g", kg: "kg", ml: "ml", L: "L", pcs: "pcs", each: "each", tablespoon: "tablespoon", teaspoon: "teaspoon", cup: "cup" })[normalize(unit)] || unit; }
  function dimension(unit) { unit = normalize(unit); if (["g", "kg"].includes(unit)) return "mass"; if (["ml", "L", "tablespoon", "teaspoon", "cup"].includes(unit)) return "volume"; if (["pcs", "each"].includes(unit)) return "count"; return null; }
  function toBase(quantity, unit) { const factor = { g: 1, kg: 1000, ml: 1, L: 1000, tablespoon: 15, teaspoon: 5, cup: 240, pcs: 1, each: 1 }[normalize(unit)]; return Number(quantity) * factor; }
  function money(value) { return `GHS ${Number(value || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  function number(value) { return Number(value || 0).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
  function addOption(select, text, value) { select.add(new Option(text, value)); }
  function setUnits(select, selected = "ml") { select.replaceChildren(); UNITS.forEach(unit => addOption(select, label(unit), unit)); select.value = UNITS.includes(normalize(selected)) ? normalize(selected) : "ml"; }
  function field(title, control) { const wrap = document.createElement("div"); wrap.className = "field"; const caption = document.createElement("label"); caption.textContent = title; caption.htmlFor = control.id; wrap.append(caption, control); return wrap; }
  function input(className, value = "", type = "number") { const control = document.createElement("input"); control.type = type; control.className = className; control.value = value; if (type === "number") { control.min = "0.0001"; control.step = "any"; } return control; }
  function makeRecipeIngredient(line = {}) {
    const row = document.createElement("div"); row.className = "recipe-line";
    const ingredient = document.createElement("select"); ingredient.className = "frosting-ingredient"; addOption(ingredient, "Choose ingredient", "");
    ingredients.forEach(item => addOption(ingredient, item.name, item.id)); ingredient.value = line.ingredientId || "";
    const amount = input("frosting-quantity", line.quantity ?? ""); amount.placeholder = "Quantity";
    const unit = document.createElement("select"); unit.className = "frosting-unit"; setUnits(unit, line.unit || "g");
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete recipe-remove"; remove.textContent = "×"; remove.title = "Remove ingredient"; remove.setAttribute("aria-label", "Remove ingredient"); remove.addEventListener("click", () => row.remove());
    ingredient.id = `frosting-ing-${uid()}`; amount.id = `frosting-qty-${uid()}`; unit.id = `frosting-unit-${uid()}`;
    row.append(field("Ingredient", ingredient), field("Amount", amount), field("Unit", unit), remove); return row;
  }
  function makeUsage(usage = {}) {
    const row = document.createElement("div"); row.className = "frosting-usage-row";
    const category = document.createElement("select"); category.className = "usage-category"; addOption(category, "Filling", "filling"); addOption(category, "Frosting", "frosting");
    // Existing usage entries predate categories and are treated as frosting without changing stored data until saved.
    category.value = usage.category === "filling" ? "filling" : "frosting";
    const diameter = document.createElement("select"); diameter.className = "usage-diameter"; addOption(diameter, "Diameter", ""); DIAMETERS.forEach(size => addOption(diameter, `${size} inches`, String(size))); diameter.value = usage.diameterInches ? String(usage.diameterInches) : "";
    const layers = input("usage-layers", usage.layers ?? ""); layers.min = "1"; layers.step = "1"; layers.placeholder = "Layers";
    const quantity = input("usage-quantity", usage.quantity ?? ""); quantity.placeholder = "Amount";
    const unit = document.createElement("select"); unit.className = "usage-unit"; setUnits(unit, usage.unit || el.yieldUnit.value || "ml");
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = "Remove size usage"; remove.setAttribute("aria-label", "Remove size usage"); remove.addEventListener("click", () => row.remove());
    row.append(field("Use as", category), field("Cake diameter", diameter), field("Layers", layers), field("Amount used", quantity), field("Unit", unit), remove); return row;
  }
  function resetEditor() { el.form.reset(); el.id.value = ""; el.lines.replaceChildren(); el.usages.replaceChildren(); el.error.textContent = ""; setUnits(el.yieldUnit, "ml"); $("frostingFormTitle").textContent = "Create filling or frosting recipe"; $("saveFrostingButton").textContent = "Save recipe"; }
  function openEditor(recipe = null) {
    if (!ingredients.length) { alert("Please add ingredients in the Ingredients section first."); return; }
    resetEditor(); el.editor.hidden = false; el.detail.hidden = true;
    if (recipe) {
      el.id.value = recipe.id; el.name.value = recipe.name || ""; el.yieldQuantity.value = recipe.yield?.quantity ?? ""; setUnits(el.yieldUnit, recipe.yield?.unit || "ml");
      (recipe.lines || []).forEach(line => el.lines.append(makeRecipeIngredient(line)));
      (recipe.usages || []).forEach(usage => el.usages.append(makeUsage(usage)));
      $("frostingFormTitle").textContent = "Edit filling or frosting recipe"; $("saveFrostingButton").textContent = "Update recipe";
    } else el.lines.append(makeRecipeIngredient());
    el.editor.scrollIntoView({ behavior: "smooth", block: "start" }); el.name.focus();
  }
  function batchCost(recipe) {
    return (recipe.lines || []).reduce((total, line) => {
      const ingredient = ingredients.find(entry => entry.id === line.ingredientId);
      if (!ingredient || dimension(ingredient.unit) !== dimension(line.unit)) return total;
      const purchased = toBase(ingredient.quantity, ingredient.unit);
      return total + (purchased > 0 ? Number(ingredient.price) / purchased * toBase(line.quantity, line.unit) : 0);
    }, 0);
  }
  function renderLibrary() {
    const query = el.search.value.trim().toLowerCase(); const shown = recipes.filter(recipe => (recipe.name || "").toLowerCase().includes(query)); el.list.replaceChildren();
    shown.forEach(recipe => {
      const card = document.createElement("article"); card.className = "recipe-card frosting-card";
      const info = document.createElement("div"); info.className = "recipe-card-info"; const title = document.createElement("h4"); title.textContent = recipe.name;
      const usages = recipe.usages || []; const summary = document.createElement("p"); summary.textContent = `${(recipe.lines || []).length} ingredients · Yield ${number(recipe.yield?.quantity)} ${label(recipe.yield?.unit || "ml")} · ${usages.filter(item => item.category === "filling").length} filling use(s), ${usages.filter(item => item.category !== "filling").length} frosting use(s)`; info.append(title, summary);
      const total = document.createElement("div"); total.className = "recipe-total"; const caption = document.createElement("span"); caption.className = "detail-label"; caption.textContent = "BATCH COST"; const cost = document.createElement("strong"); cost.textContent = money(batchCost(recipe)); total.append(caption, cost);
      const actions = document.createElement("div"); actions.className = "card-actions"; const view = document.createElement("button"); view.type = "button"; view.className = "button button-secondary button-small"; view.textContent = "Open"; view.addEventListener("click", () => showDetail(recipe));
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "icon-button"; edit.textContent = "✎"; edit.title = `Edit ${recipe.name}`; edit.setAttribute("aria-label", `Edit ${recipe.name}`); edit.addEventListener("click", () => openEditor(recipe));
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = `Delete ${recipe.name}`; remove.setAttribute("aria-label", `Delete ${recipe.name}`); remove.addEventListener("click", () => { if (!confirm(`Delete recipe “${recipe.name}”?`)) return; recipes = recipes.filter(item => item.id !== recipe.id); save(); renderLibrary(); refreshCakeChoices(); el.detail.hidden = true; });
      actions.append(view, edit, remove); card.append(info, total, actions); el.list.append(card);
    });
    el.empty.hidden = shown.length > 0;
  }
  function showDetail(recipe) {
    el.detail.replaceChildren(); el.detail.hidden = false;
    const heading = document.createElement("div"); heading.className = "recipe-detail-heading"; const title = document.createElement("h3"); title.textContent = recipe.name; const close = document.createElement("button"); close.type = "button"; close.className = "button button-secondary button-small"; close.textContent = "Close"; close.addEventListener("click", () => { el.detail.hidden = true; }); heading.append(title, close);
    const summary = document.createElement("p"); summary.className = "cake-size-detail"; summary.textContent = `Finished quantity: ${number(recipe.yield?.quantity)} ${label(recipe.yield?.unit || "ml")} · Total ingredient cost: ${money(batchCost(recipe))}`;
    const table = document.createElement("div"); table.className = "recipe-cost-table";
    (recipe.lines || []).forEach(line => { const row = document.createElement("div"); row.className = "recipe-cost-row"; const ingredient = ingredients.find(item => item.id === line.ingredientId); const name = document.createElement("span"); name.textContent = ingredient?.name || "Ingredient unavailable"; const amount = document.createElement("span"); amount.textContent = `${number(line.quantity)} ${label(line.unit)}`; const cost = document.createElement("span"); cost.textContent = ingredient && dimension(ingredient.unit) === dimension(line.unit) ? money(Number(ingredient.price) / toBase(ingredient.quantity, ingredient.unit) * toBase(line.quantity, line.unit)) : "Unavailable"; row.append(name, amount, cost); table.append(row); });
    const usageTitle = document.createElement("h4"); usageTitle.className = "usage-heading"; usageTitle.textContent = "Recorded use"; const usageList = document.createElement("div"); usageList.className = "usage-summary";
    if (!(recipe.usages || []).length) { const note = document.createElement("p"); note.className = "helper-text"; note.textContent = "No size-specific usage amounts recorded."; usageList.append(note); }
    (recipe.usages || []).forEach(use => { const line = document.createElement("p"); const category = use.category === "filling" ? "Filling" : "Frosting"; line.textContent = `${category} · ${use.diameterInches}-inch · ${use.layers} ${Number(use.layers) === 1 ? "layer" : "layers"}: ${number(use.quantity)} ${label(use.unit)}`; usageList.append(line); });
    el.detail.append(heading, summary, table, usageTitle, usageList); el.detail.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function currentLines() { return [...el.lines.querySelectorAll(".recipe-line")].map(row => ({ ingredientId: row.querySelector(".frosting-ingredient").value, quantity: Number(row.querySelector(".frosting-quantity").value), unit: row.querySelector(".frosting-unit").value })); }
  function currentUsages() { return [...el.usages.querySelectorAll(".frosting-usage-row")].map(row => ({ category: row.querySelector(".usage-category").value, diameterInches: Number(row.querySelector(".usage-diameter").value), layers: Number(row.querySelector(".usage-layers").value), quantity: Number(row.querySelector(".usage-quantity").value), unit: row.querySelector(".usage-unit").value })); }
  el.form.addEventListener("submit", event => {
    event.preventDefault(); el.error.textContent = "";
    const name = el.name.value.trim(), lines = currentLines(), usages = currentUsages();
    if (!name) { el.error.textContent = "Enter a recipe name."; return; }
    if (!lines.length || lines.some(line => !line.ingredientId || !Number.isFinite(line.quantity) || line.quantity <= 0)) { el.error.textContent = "Add at least one ingredient with a valid amount."; return; }
    for (const line of lines) { const ingredient = ingredients.find(item => item.id === line.ingredientId); if (!ingredient || dimension(ingredient.unit) !== dimension(line.unit)) { el.error.textContent = "Ingredient units must match their saved price type (weight, volume or count)."; return; } }
    const yieldQuantity = Number(el.yieldQuantity.value), yieldUnit = el.yieldUnit.value;
    if (!(yieldQuantity > 0) || !yieldUnit) { el.error.textContent = "Enter the finished quantity produced and its unit."; return; }
    if (usages.some(use => !(use.diameterInches > 0) || !(use.layers > 0) || !Number.isInteger(use.layers) || !(use.quantity > 0) || dimension(use.unit) !== dimension(yieldUnit))) { el.error.textContent = "Complete each usage row and use a unit compatible with the finished quantity."; return; }
    const id = el.id.value || uid(); const updated = { id, name, lines, yield: { quantity: yieldQuantity, unit: yieldUnit }, usages };
    if (el.id.value) recipes = recipes.map(old => old.id === id ? { ...old, ...updated } : old); else recipes.unshift(updated);
    save(); el.editor.hidden = true; resetEditor(); renderLibrary(); refreshCakeChoices();
  });
  $("newFrostingButton").addEventListener("click", () => openEditor());
  $("addFrostingIngredient").addEventListener("click", () => el.lines.append(makeRecipeIngredient()));
  $("addFrostingUsage").addEventListener("click", () => el.usages.append(makeUsage()));
  $("cancelFrostingButton").addEventListener("click", () => { el.editor.hidden = true; resetEditor(); });
  el.search.addEventListener("input", renderLibrary); setUnits(el.yieldUnit, "ml");

  function getCakeSize() { const recipe = cakeRecipes.find(item => item.id === el.cakeSelect.value); const size = recipe?.cakeSize || recipe?.sizeConfiguration; return size && Number(size.diameterInches) > 0 && Number(size.layers) > 0 ? size : null; }
  function refreshCakeChoices() {
    ingredients = readArray(INGREDIENTS_KEY); cakeRecipes = readArray(RECIPES_KEY); recipes = readArray(STORAGE_KEY);
    const selected = el.cakeSelect.value; el.cakeSelect.replaceChildren(); addOption(el.cakeSelect, "Choose a cake recipe", "");
    cakeRecipes.forEach(recipe => { const size = recipe.cakeSize || recipe.sizeConfiguration; addOption(el.cakeSelect, `${recipe.name}${size ? ` · ${size.diameterInches}-inch, ${size.layers} layer${Number(size.layers) === 1 ? "" : "s"}` : " · size not set"}`, recipe.id); });
    if (cakeRecipes.some(recipe => recipe.id === selected)) el.cakeSelect.value = selected;
    renderLibrary(); updateCakeNote();
  }
  function matchingUsage(recipe, category, size) {
    return size ? (recipe.usages || []).filter(use => (use.category === "filling" ? "filling" : "frosting") === category && Number(use.diameterInches) === Number(size.diameterInches) && Number(use.layers) === Number(size.layers)) : [];
  }
  function makeCakeRow(category) {
    const row = document.createElement("div"); row.className = "cake-frosting-row"; row.dataset.category = category;
    const recipeSelect = document.createElement("select"); recipeSelect.className = "cake-frosting-select"; addOption(recipeSelect, `Choose ${category} recipe`, ""); recipes.forEach(recipe => addOption(recipeSelect, recipe.name, recipe.id));
    const savedUse = document.createElement("select"); savedUse.className = "cake-usage-select";
    const amount = input("cake-frosting-amount"); amount.placeholder = "Amount used";
    const unit = document.createElement("select"); unit.className = "cake-frosting-unit";
    const suggestion = document.createElement("p"); suggestion.className = "usage-suggestion";
    const cost = document.createElement("strong"); cost.className = "cake-frosting-cost"; cost.textContent = money(0);
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×"; remove.title = `Remove ${category}`; remove.setAttribute("aria-label", `Remove ${category}`);
    function updateCost() {
      const recipe = recipes.find(item => item.id === recipeSelect.value), quantity = Number(amount.value);
      if (!recipe || !(quantity > 0) || dimension(unit.value) !== dimension(recipe.yield?.unit)) { cost.textContent = money(0); updateTotals(); return; }
      const output = toBase(recipe.yield.quantity, recipe.yield.unit);
      cost.textContent = money(output > 0 ? batchCost(recipe) / output * toBase(quantity, unit.value) : 0); updateTotals();
    }
    function updateSavedUses(keepAmount = false) {
      const recipe = recipes.find(item => item.id === recipeSelect.value), size = getCakeSize(), uses = matchingUsage(recipe || {}, category, size);
      savedUse.replaceChildren(); addOption(savedUse, size ? "Choose recorded amount (optional)" : "Cake size not set", "");
      uses.forEach((use, index) => addOption(savedUse, `${number(use.quantity)} ${label(use.unit)}`, String(index)));
      setUnits(unit, recipe?.yield?.unit || "ml"); unit.disabled = !recipe;
      if (!keepAmount) amount.value = "";
      suggestion.textContent = !recipe ? "Select a saved recipe." : !size ? "The cake recipe has no reference diameter and layer count. Enter the amount manually." : !uses.length ? `No saved ${category} amount for this exact size and layer count. Enter an amount; none is assumed.` : `Choose a recorded ${category} quantity or enter a different amount.`;
      updateCost();
    }
    recipeSelect.addEventListener("change", () => updateSavedUses());
    savedUse.addEventListener("change", () => { const recipe = recipes.find(item => item.id === recipeSelect.value); const uses = matchingUsage(recipe || {}, category, getCakeSize()); const usage = uses[Number(savedUse.value)]; if (usage) { amount.value = usage.quantity; unit.value = normalize(usage.unit); } updateCost(); });
    amount.addEventListener("input", updateCost); unit.addEventListener("change", updateCost);
    remove.addEventListener("click", () => row.remove());
    row.append(field(`${category === "filling" ? "Filling" : "Frosting recipe"}`, recipeSelect), field("Saved size usage", savedUse), field("Amount used", amount), field("Unit", unit), field("Cost", cost), remove, suggestion);
    updateSavedUses(); return row;
  }
  function updateTotals() {
    for (const [category, container, output] of [["filling", el.fillingRows, el.fillingTotal], ["frosting", el.frostingRows, el.frostingTotal]]) {
      let total = 0;
      container.querySelectorAll(".cake-frosting-row").forEach(row => {
        const recipe = recipes.find(item => item.id === row.querySelector(".cake-frosting-select").value), quantity = Number(row.querySelector(".cake-frosting-amount").value), unit = row.querySelector(".cake-frosting-unit").value;
        if (recipe && quantity > 0 && dimension(unit) === dimension(recipe.yield?.unit)) { const outputBase = toBase(recipe.yield.quantity, recipe.yield.unit); if (outputBase > 0) total += batchCost(recipe) / outputBase * toBase(quantity, unit); }
      });
      output.textContent = `${category === "filling" ? "Filling" : "Frosting"} total: ${money(total)}`;
    }
  }
  function updateCakeNote() {
    const size = getCakeSize();
    el.cakeNote.textContent = !el.cakeSelect.value ? "Choose a cake recipe. If its size is not recorded, enter quantities manually." : size ? `Selected cake: ${size.diameterInches}-inch · ${size.layers} layer${Number(size.layers) === 1 ? "" : "s"}. Suggestions are only exact matches from your saved usage records.` : "This cake recipe has no saved diameter and layer count. Enter quantities manually; no estimates are assumed.";
    [el.fillingRows, el.frostingRows].forEach(container => container.querySelectorAll(".cake-frosting-row").forEach(row => row.querySelector(".cake-frosting-select").dispatchEvent(new Event("change"))));
  }
  el.cakeSelect.addEventListener("change", updateCakeNote);
  $("addCakeFilling").addEventListener("click", () => el.fillingRows.append(makeCakeRow("filling")));
  $("addCakeFrosting").addEventListener("click", () => el.frostingRows.append(makeCakeRow("frosting")));
  refreshCakeChoices();
})();
