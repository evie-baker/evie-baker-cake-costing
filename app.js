const STORAGE_KEY = "evieBakerIngredients";
const RECIPE_STORAGE_KEY = "evieBakerRecipes";

const form = document.getElementById("ingredientForm");
const nameInput = document.getElementById("ingredientName");
const quantityInput = document.getElementById("purchaseQuantity");
const unitInput = document.getElementById("purchaseUnit");
const priceInput = document.getElementById("purchasePrice");
const idInput = document.getElementById("ingredientId");
const formTitle = document.getElementById("formTitle");
const saveButton = document.getElementById("saveButton");
const cancelButton = document.getElementById("cancelButton");
const formError = document.getElementById("formError");
const costPreview = document.getElementById("costPreview");
const ingredientList = document.getElementById("ingredientList");
const emptyState = document.getElementById("emptyState");
const ingredientCount = document.getElementById("ingredientCount");
const searchInput = document.getElementById("searchInput");

const recipeForm = document.getElementById("recipeForm");
const recipeEditor = document.getElementById("recipeEditor");
const recipeLines = document.getElementById("recipeLines");
const recipeList = document.getElementById("recipeList");
const recipeEmptyState = document.getElementById("recipeEmptyState");
const recipeDetail = document.getElementById("recipeDetail");
const recipeSearch = document.getElementById("recipeSearch");
const recipeNameInput = document.getElementById("recipeName");
const recipeIdInput = document.getElementById("recipeId");
const recipeFormError = document.getElementById("recipeFormError");
const cakeDiameter = document.getElementById("cakeDiameter");
const cakeLayers = document.getElementById("cakeLayers");
const customCakeLayers = document.getElementById("customCakeLayers");
const cakeHeight = document.getElementById("cakeHeight");

let ingredients = loadArray(STORAGE_KEY);
let recipes = loadArray(RECIPE_STORAGE_KEY);
let openedRecipeId = null;
let activeScale = 1;

function loadArray(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
function saveIngredients() { localStorage.setItem(STORAGE_KEY, JSON.stringify(ingredients)); }
function saveRecipes() { localStorage.setItem(RECIPE_STORAGE_KEY, JSON.stringify(recipes)); }
function makeId() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function normalizeUnit(unit) { return ({ litres: "L", pieces: "pcs" })[unit] || unit; }
function unitLabel(unit) {
  return ({ kg: "kg", g: "g", L: "L", litres: "L", ml: "ml", pcs: "pcs", pieces: "pcs", each: "each", tablespoon: "tablespoon", teaspoon: "teaspoon", cup: "cup" })[unit] || unit;
}
function dimension(unit) {
  unit = normalizeUnit(unit);
  if (["kg", "g"].includes(unit)) return "mass";
  if (["L", "ml", "tablespoon", "teaspoon", "cup"].includes(unit)) return "volume";
  if (["pcs", "each"].includes(unit)) return "count";
  return null;
}
function baseUnitLabel(unit) {
  return dimension(unit) === "mass" ? "gram" : dimension(unit) === "volume" ? "ml" : "piece";
}
function toBase(quantity, unit) {
  unit = normalizeUnit(unit);
  const factors = { kg: 1000, g: 1, L: 1000, ml: 1, tablespoon: 15, teaspoon: 5, cup: 240, pcs: 1, each: 1 };
  return factors[unit] * Number(quantity);
}
function formatMoney(amount) {
  return `GHS ${Number(amount || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function formatUnitCost(amount) {
  return `GHS ${Number(amount || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
}
function numberText(value) { return Number(value).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
function costPerBaseUnit(quantity, unit, price) {
  const baseQuantity = toBase(Number(quantity), unit);
  return baseQuantity > 0 ? Number(price) / baseQuantity : 0;
}
function updateCostPreview() {
  const quantity = Number(quantityInput.value), price = Number(priceInput.value), unit = unitInput.value;
  costPreview.textContent = quantity > 0 && price >= 0
    ? `${formatUnitCost(costPerBaseUnit(quantity, unit, price))} per ${baseUnitLabel(unit)}`
    : "GHS 0.00 per unit";
}
function createDetail(label, value, extraClass = "") {
  const wrapper = document.createElement("div");
  wrapper.className = extraClass;
  const labelElement = document.createElement("span");
  labelElement.className = "detail-label";
  labelElement.textContent = label;
  const valueElement = document.createElement("span");
  valueElement.className = "detail-value";
  valueElement.textContent = value;
  wrapper.append(labelElement, valueElement);
  return wrapper;
}

function renderIngredients() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = ingredients.filter(item => item.name.toLowerCase().includes(query));
  ingredientList.replaceChildren();
  visible.forEach(item => {
    const card = document.createElement("article");
    card.className = "ingredient-card";
    const name = document.createElement("div");
    name.className = "ingredient-name";
    name.textContent = item.name;
    const purchase = createDetail("Purchase", `${numberText(item.quantity)} ${unitLabel(item.unit)}`);
    const price = createDetail("Purchase price", formatMoney(item.price));
    const cost = createDetail(`Cost per ${baseUnitLabel(item.unit)}`, formatUnitCost(costPerBaseUnit(item.quantity, item.unit, item.price)), "cost-detail");
    cost.querySelector(".detail-value").classList.add("cost-value");
    const actions = document.createElement("div");
    actions.className = "card-actions";
    const edit = document.createElement("button");
    edit.type = "button"; edit.className = "icon-button"; edit.textContent = "✎";
    edit.title = `Edit ${item.name}`; edit.setAttribute("aria-label", `Edit ${item.name}`);
    edit.addEventListener("click", () => startEditing(item.id));
    const remove = document.createElement("button");
    remove.type = "button"; remove.className = "icon-button delete"; remove.textContent = "×";
    remove.title = `Delete ${item.name}`; remove.setAttribute("aria-label", `Delete ${item.name}`);
    remove.addEventListener("click", () => deleteIngredient(item.id));
    actions.append(edit, remove);
    card.append(name, purchase, price, cost, actions);
    ingredientList.appendChild(card);
  });
  ingredientCount.textContent = `${ingredients.length} ${ingredients.length === 1 ? "ingredient" : "ingredients"}`;
  emptyState.hidden = visible.length > 0;
}
function resetIngredientForm() {
  form.reset(); idInput.value = ""; unitInput.value = "kg";
  formTitle.textContent = "Add ingredient"; saveButton.textContent = "Save ingredient";
  cancelButton.hidden = true; formError.textContent = ""; costPreview.textContent = "GHS 0.00 per unit";
}
function startEditing(ingredientId) {
  const item = ingredients.find(entry => entry.id === ingredientId);
  if (!item) return;
  idInput.value = item.id; nameInput.value = item.name; quantityInput.value = item.quantity;
  unitInput.value = normalizeUnit(item.unit); priceInput.value = item.price;
  formTitle.textContent = "Edit ingredient"; saveButton.textContent = "Update ingredient";
  cancelButton.hidden = false; formError.textContent = ""; updateCostPreview();
  document.querySelector("#ingredients .form-card").scrollIntoView({ behavior: "smooth", block: "start" });
  nameInput.focus();
}
function deleteIngredient(ingredientId) {
  const item = ingredients.find(entry => entry.id === ingredientId);
  if (!item || !confirm(`Delete ${item.name}? Recipes using it will show the ingredient as unavailable.`)) return;
  ingredients = ingredients.filter(entry => entry.id !== ingredientId);
  saveIngredients();
  if (idInput.value === ingredientId) resetIngredientForm();
  renderIngredients(); renderRecipes();
  if (openedRecipeId) renderRecipeDetail();
}
form.addEventListener("submit", event => {
  event.preventDefault();
  const name = nameInput.value.trim(), quantity = Number(quantityInput.value), unit = unitInput.value, price = Number(priceInput.value);
  if (!name) { formError.textContent = "Please enter an ingredient name."; nameInput.focus(); return; }
  if (!Number.isFinite(quantity) || quantity <= 0) { formError.textContent = "Please enter a valid purchase quantity."; quantityInput.focus(); return; }
  if (!Number.isFinite(price) || price <= 0) { formError.textContent = "Please enter a valid purchase price in GHS."; priceInput.focus(); return; }
  const existingId = idInput.value;
  ingredients = existingId
    ? ingredients.map(item => item.id === existingId ? { ...item, name, quantity, unit, price } : item)
    : [{ id: makeId(), name, quantity, unit, price }, ...ingredients];
  saveIngredients(); resetIngredientForm(); renderIngredients(); renderRecipes();
  if (openedRecipeId) renderRecipeDetail();
});
cancelButton.addEventListener("click", resetIngredientForm);
searchInput.addEventListener("input", renderIngredients);
quantityInput.addEventListener("input", updateCostPreview);
unitInput.addEventListener("change", updateCostPreview);
priceInput.addEventListener("input", updateCostPreview);

// Recipe unit selector intentionally offers every supported unit for every ingredient.
const RECIPE_UNITS = ["g", "kg", "ml", "L", "pcs", "each", "tablespoon", "teaspoon", "cup"];
function makeRecipeLine(line = {}) {
  const row = document.createElement("div"); row.className = "recipe-line";
  const ingredientWrap = document.createElement("div"); ingredientWrap.className = "field recipe-ingredient-field";
  const ingredientLabel = document.createElement("label"); ingredientLabel.textContent = "Ingredient";
  const ingredientSelect = document.createElement("select"); ingredientSelect.className = "recipe-ingredient-select";
  ingredientSelect.add(new Option(ingredients.length ? "Choose an ingredient" : "Add ingredients first", ""));
  ingredients.forEach(item => ingredientSelect.add(new Option(item.name, item.id)));
  ingredientSelect.value = line.ingredientId || ""; ingredientSelect.id = `ing-${makeId()}`; ingredientLabel.htmlFor = ingredientSelect.id;
  ingredientWrap.append(ingredientLabel, ingredientSelect);

  const quantityWrap = document.createElement("div"); quantityWrap.className = "field recipe-quantity-field";
  const quantityLabel = document.createElement("label"); quantityLabel.textContent = "Quantity";
  const quantity = document.createElement("input"); quantity.type = "number"; quantity.min = "0.0001"; quantity.step = "any";
  quantity.placeholder = "e.g. 500"; quantity.className = "recipe-quantity"; quantity.value = line.quantity ?? "";
  quantity.id = `qty-${makeId()}`; quantityLabel.htmlFor = quantity.id; quantityWrap.append(quantityLabel, quantity);

  const unitWrap = document.createElement("div"); unitWrap.className = "field recipe-unit-field";
  const unitLabelElement = document.createElement("label"); unitLabelElement.textContent = "Unit";
  const unitSelect = document.createElement("select"); unitSelect.className = "recipe-unit"; unitSelect.id = `unit-${makeId()}`;
  unitLabelElement.htmlFor = unitSelect.id;
  RECIPE_UNITS.forEach(unit => unitSelect.add(new Option(unitLabel(unit), unit)));
  const savedUnit = normalizeUnit(line.unit || "");
  if (RECIPE_UNITS.includes(savedUnit)) unitSelect.value = savedUnit;
  else if (line.ingredientId) {
    const ingredient = ingredients.find(item => item.id === line.ingredientId);
    if (ingredient && RECIPE_UNITS.includes(normalizeUnit(ingredient.unit))) unitSelect.value = normalizeUnit(ingredient.unit);
  }
  unitWrap.append(unitLabelElement, unitSelect);

  const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete recipe-remove";
  remove.textContent = "×"; remove.title = "Remove ingredient"; remove.setAttribute("aria-label", "Remove ingredient");
  remove.addEventListener("click", () => row.remove());
  row.append(ingredientWrap, quantityWrap, unitWrap, remove);
  return row;
}
function currentLayerValue() { return cakeLayers.value === "custom" ? Number(customCakeLayers.value) : Number(cakeLayers.value); }
function syncCustomLayers() { customCakeLayers.hidden = cakeLayers.value !== "custom"; if (cakeLayers.value !== "custom") customCakeLayers.value = ""; }
cakeLayers.addEventListener("change", syncCustomLayers);
function clearRecipeEditor() {
  recipeForm.reset(); recipeIdInput.value = ""; recipeLines.replaceChildren(); recipeFormError.textContent = "";
  document.getElementById("recipeFormTitle").textContent = "Create a recipe";
  document.getElementById("saveRecipeButton").textContent = "Save recipe"; customCakeLayers.hidden = true;
}
function fillCakeSize(recipe) {
  const size = recipe?.cakeSize || recipe?.sizeConfiguration || null;
  if (!size) return;
  cakeDiameter.value = size.diameterInches ?? "";
  const layers = Number(size.layers || 0);
  if ([1, 2, 3, 4].includes(layers)) cakeLayers.value = String(layers);
  else if (layers > 4) { cakeLayers.value = "custom"; customCakeLayers.hidden = false; customCakeLayers.value = layers; }
  cakeHeight.value = size.finishedHeightInches ?? "";
}
function openRecipeEditor(recipe = null) {
  if (!ingredients.length) { alert("Add at least one ingredient in the Ingredients section before creating a recipe."); return; }
  clearRecipeEditor(); recipeEditor.hidden = false; recipeDetail.hidden = true;
  if (recipe) {
    recipeIdInput.value = recipe.id; recipeNameInput.value = recipe.name;
    document.getElementById("recipeFormTitle").textContent = "Edit recipe";
    document.getElementById("saveRecipeButton").textContent = "Update recipe";
    (recipe.lines || []).forEach(line => recipeLines.appendChild(makeRecipeLine(line)));
    fillCakeSize(recipe);
  } else recipeLines.appendChild(makeRecipeLine());
  recipeEditor.scrollIntoView({ behavior: "smooth", block: "start" }); recipeNameInput.focus();
}
document.getElementById("newRecipeButton").addEventListener("click", () => openRecipeEditor());
document.getElementById("addRecipeLine").addEventListener("click", () => recipeLines.appendChild(makeRecipeLine()));
document.getElementById("cancelRecipeButton").addEventListener("click", () => { recipeEditor.hidden = true; clearRecipeEditor(); });

recipeForm.addEventListener("submit", event => {
  event.preventDefault();
  const name = recipeNameInput.value.trim();
  if (!name) { recipeFormError.textContent = "Please enter a recipe name."; recipeNameInput.focus(); return; }
  const lines = [...recipeLines.querySelectorAll(".recipe-line")].map(row => ({
    ingredientId: row.querySelector(".recipe-ingredient-select").value,
    quantity: Number(row.querySelector(".recipe-quantity").value),
    unit: row.querySelector(".recipe-unit").value
  })).filter(line => line.ingredientId);
  if (!lines.length) { recipeFormError.textContent = "Add at least one ingredient to this recipe."; return; }
  for (const line of lines) {
    const ingredient = ingredients.find(item => item.id === line.ingredientId);
    if (!ingredient || !Number.isFinite(line.quantity) || line.quantity <= 0 || !line.unit) {
      recipeFormError.textContent = "Check each ingredient, quantity and unit."; return;
    }
  }
  const hasAnySize = cakeDiameter.value || cakeLayers.value || cakeHeight.value;
  let cakeSize = null;
  if (hasAnySize) {
    const layers = currentLayerValue(), diameter = Number(cakeDiameter.value), height = Number(cakeHeight.value);
    if (!(diameter > 0) || !(layers > 0) || !Number.isInteger(layers) || !(height > 0)) {
      recipeFormError.textContent = "Complete the diameter, number of layers and finished height, or leave all three blank."; return;
    }
    cakeSize = {
      diameterInches: diameter, layers, finishedHeightInches: height,
      volumeModel: "cylinder-pan-area-times-finished-height",
      basePanAreaSquareInches: Math.PI * (diameter / 2) ** 2,
      estimatedCakeVolumeCubicInches: Math.PI * (diameter / 2) ** 2 * height
    };
  }
  const existingId = recipeIdInput.value;
  if (existingId) {
    recipes = recipes.map(recipe => {
      if (recipe.id !== existingId) return recipe;
      const updated = { ...recipe, name, lines };
      if (cakeSize) updated.cakeSize = cakeSize;
      else if (!recipe.cakeSize && !recipe.sizeConfiguration) delete updated.cakeSize;
      return updated;
    });
  } else {
    const recipe = { id: makeId(), name, lines, createdAt: new Date().toISOString() };
    if (cakeSize) recipe.cakeSize = cakeSize;
    recipes.unshift(recipe);
  }
  saveRecipes(); recipeEditor.hidden = true; clearRecipeEditor(); renderRecipes();
  if (openedRecipeId) renderRecipeDetail();
});
function recipeLineCost(line, scale = 1) {
  const ingredient = ingredients.find(item => item.id === line.ingredientId);
  // Keep the existing conversion rule: unlike dimensions cannot be converted without density data.
  if (!ingredient || dimension(line.unit) !== dimension(ingredient.unit)) return null;
  return costPerBaseUnit(ingredient.quantity, ingredient.unit, ingredient.price) * toBase(Number(line.quantity) * scale, line.unit);
}
function recipeCost(recipe, scale = 1) {
  return (recipe.lines || []).reduce((sum, line) => sum + (recipeLineCost(line, scale) ?? 0), 0);
}
function cakeSizeSummary(recipe) {
  const size = recipe.cakeSize || recipe.sizeConfiguration;
  return size ? `${numberText(size.diameterInches)}-inch · ${numberText(size.layers)} ${Number(size.layers) === 1 ? "layer" : "layers"} · ${numberText(size.finishedHeightInches)}-inch finished height` : "Base cake size not set";
}
function renderRecipes() {
  const query = recipeSearch.value.trim().toLowerCase();
  const shown = recipes.filter(recipe => recipe.name.toLowerCase().includes(query));
  recipeList.replaceChildren();
  shown.forEach(recipe => {
    const card = document.createElement("article"); card.className = "recipe-card";
    const info = document.createElement("div"); info.className = "recipe-card-info";
    const title = document.createElement("h4"); title.textContent = recipe.name;
    const lines = recipe.lines || [];
    const summary = document.createElement("p");
    summary.textContent = `${lines.length} ${lines.length === 1 ? "ingredient" : "ingredients"} · Cake only (no frosting or filling) · ${cakeSizeSummary(recipe)}`;
    info.append(title, summary);
    const total = document.createElement("div"); total.className = "recipe-total";
    const totalLabel = document.createElement("span"); totalLabel.className = "detail-label"; totalLabel.textContent = "CURRENT RECIPE COST";
    const money = document.createElement("strong"); money.textContent = formatMoney(recipeCost(recipe)); total.append(totalLabel, money);
    const actions = document.createElement("div"); actions.className = "card-actions";
    const view = document.createElement("button"); view.className = "button button-secondary button-small"; view.type = "button"; view.textContent = "Open"; view.addEventListener("click", () => openRecipe(recipe.id));
    const edit = document.createElement("button"); edit.className = "icon-button"; edit.type = "button"; edit.textContent = "✎"; edit.title = `Edit ${recipe.name}`; edit.setAttribute("aria-label", `Edit ${recipe.name}`); edit.addEventListener("click", () => openRecipeEditor(recipe));
    const remove = document.createElement("button"); remove.className = "icon-button delete"; remove.type = "button"; remove.textContent = "×"; remove.title = `Delete ${recipe.name}`; remove.setAttribute("aria-label", `Delete ${recipe.name}`); remove.addEventListener("click", () => deleteRecipe(recipe.id));
    actions.append(view, edit, remove); card.append(info, total, actions); recipeList.appendChild(card);
  });
  recipeEmptyState.hidden = shown.length > 0;
}
function deleteRecipe(recipeId) {
  const recipe = recipes.find(item => item.id === recipeId);
  if (!recipe || !confirm(`Delete the recipe “${recipe.name}”?`)) return;
  recipes = recipes.filter(item => item.id !== recipeId); saveRecipes();
  if (openedRecipeId === recipeId) { openedRecipeId = null; recipeDetail.hidden = true; }
  renderRecipes();
}
function openRecipe(recipeId) {
  openedRecipeId = recipeId; activeScale = 1; recipeEditor.hidden = true; clearRecipeEditor(); renderRecipeDetail();
  recipeDetail.hidden = false; recipeDetail.scrollIntoView({ behavior: "smooth", block: "start" });
}
function renderRecipeDetail() {
  const recipe = recipes.find(item => item.id === openedRecipeId);
  if (!recipe) { recipeDetail.hidden = true; return; }
  recipeDetail.replaceChildren();
  const head = document.createElement("div"); head.className = "recipe-detail-heading";
  const headText = document.createElement("div");
  const eyebrow = document.createElement("p"); eyebrow.className = "eyebrow"; eyebrow.textContent = "CAKE RECIPE · NO FROSTING OR FILLING";
  const title = document.createElement("h3"); title.textContent = recipe.name; headText.append(eyebrow, title);
  const close = document.createElement("button"); close.type = "button"; close.className = "button button-secondary button-small"; close.textContent = "Close";
  close.addEventListener("click", () => { recipeDetail.hidden = true; openedRecipeId = null; }); head.append(headText, close);
  const sizeNote = document.createElement("p"); sizeNote.className = "cake-size-detail";
  sizeNote.textContent = `Base cake configuration: ${cakeSizeSummary(recipe)}. General recipe scaling changes ingredient quantities only.`;
  const controls = document.createElement("div"); controls.className = "scale-controls";
  const label = document.createElement("label"); label.htmlFor = "scaleSelect"; label.textContent = "Scale recipe";
  const select = document.createElement("select"); select.id = "scaleSelect";
  [0.5, 1, 1.5, 2, 2.5, 3].forEach(value => select.add(new Option(`${value}×`, String(value))));
  select.add(new Option("Custom…", "custom"));
  const custom = document.createElement("input"); custom.type = "number"; custom.id = "customScale"; custom.min = "0.01"; custom.step = "any"; custom.placeholder = "Enter a factor"; custom.setAttribute("aria-label", "Custom scaling factor");
  custom.hidden = [0.5, 1, 1.5, 2, 2.5, 3].includes(activeScale);
  select.value = custom.hidden ? String(activeScale) : "custom";
  if (select.value === "custom") custom.value = activeScale;
  const currentScale = () => select.value === "custom" ? Number(custom.value) : Number(select.value);
  const batch = document.createElement("p"); batch.className = "batch-yield";
  controls.append(label, select, custom); recipeDetail.append(head, sizeNote, controls, batch);
  const table = document.createElement("div"); table.className = "recipe-cost-table"; recipeDetail.appendChild(table);
  const total = document.createElement("div"); total.className = "recipe-grand-total"; recipeDetail.appendChild(total);
  const actions = document.createElement("div"); actions.className = "form-actions recipe-detail-actions";
  const saveCopy = document.createElement("button"); saveCopy.type = "button"; saveCopy.className = "button button-primary"; saveCopy.textContent = "Save scaled copy as a new recipe";
  saveCopy.addEventListener("click", () => {
    const factor = currentScale(); if (!Number.isFinite(factor) || factor <= 0) { custom.focus(); return; }
    const name = prompt("Name this separate scaled recipe:", `${recipe.name} (${numberText(factor)}×)`);
    if (!name?.trim()) return;
    recipes.unshift({ ...recipe, id: makeId(), name: name.trim(), lines: (recipe.lines || []).map(line => ({ ...line, quantity: Number(line.quantity) * factor })), createdAt: new Date().toISOString(), copiedFromRecipeId: recipe.id });
    saveRecipes(); renderRecipes();
  });
  const edit = document.createElement("button"); edit.type = "button"; edit.className = "button button-secondary"; edit.textContent = "Edit original recipe"; edit.addEventListener("click", () => openRecipeEditor(recipe));
  actions.append(saveCopy, edit); recipeDetail.appendChild(actions);
  function updateDisplay() {
    const factor = currentScale(); activeScale = factor; custom.hidden = select.value !== "custom";
    if (!Number.isFinite(factor) || factor <= 0) { batch.textContent = "Enter a scaling factor greater than zero."; table.replaceChildren(); total.textContent = ""; return; }
    batch.textContent = `Batch yield: ${numberText(factor)}× the standard recipe · ${(recipe.lines || []).length} ingredient lines`;
    table.replaceChildren();
    const header = document.createElement("div"); header.className = "recipe-cost-row recipe-cost-header";
    ["Ingredient", "Scaled quantity", "Cost"].forEach(text => { const cell = document.createElement("span"); cell.textContent = text; header.appendChild(cell); });
    table.appendChild(header);
    (recipe.lines || []).forEach(line => {
      const row = document.createElement("div"); row.className = "recipe-cost-row";
      const ingredient = ingredients.find(item => item.id === line.ingredientId);
      const ingredientCell = document.createElement("span"); ingredientCell.textContent = ingredient ? ingredient.name : "Ingredient unavailable";
      const quantityCell = document.createElement("span"); quantityCell.textContent = `${numberText(Number(line.quantity) * factor)} ${unitLabel(line.unit)}`;
      const costCell = document.createElement("span"); const amount = recipeLineCost(line, factor); costCell.textContent = amount === null ? "Unavailable" : formatMoney(amount);
      row.append(ingredientCell, quantityCell, costCell); table.appendChild(row);
    });
    total.textContent = `Total recipe cost: ${formatMoney(recipeCost(recipe, factor))}`;
  }
  select.addEventListener("change", () => { custom.hidden = select.value !== "custom"; if (select.value !== "custom") updateDisplay(); else { custom.focus(); updateDisplay(); } });
  custom.addEventListener("input", updateDisplay); updateDisplay();
}
recipeSearch.addEventListener("input", renderRecipes);
document.querySelectorAll("[data-view-link]").forEach(link => link.addEventListener("click", event => {
  event.preventDefault(); const viewName = link.dataset.viewLink;
  document.querySelectorAll(".app-view").forEach(view => { view.hidden = view.id !== viewName; });
  document.querySelectorAll("[data-view-link]").forEach(item => {
    item.classList.toggle("active", item === link);
    if (item === link) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current");
  });
  history.replaceState(null, "", `#${viewName}`);
}));
renderIngredients();
renderRecipes();
