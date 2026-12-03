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
const list = document.getElementById("ingredientList");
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

let ingredients = loadArray(STORAGE_KEY);
let recipes = loadArray(RECIPE_STORAGE_KEY);
let openedRecipeId = null;
let activeScale = 1;

function loadArray(key) {
  try { const data = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(data) ? data : []; }
  catch { return []; }
}
function saveIngredients() { localStorage.setItem(STORAGE_KEY, JSON.stringify(ingredients)); }
function saveRecipes() { localStorage.setItem(RECIPE_STORAGE_KEY, JSON.stringify(recipes)); }
function id() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function unitLabel(unit) { return ({ kg: "kg", g: "g", litres: "litres", ml: "ml", pieces: "pieces" })[unit] || unit; }
function dimension(unit) { return ["kg", "g"].includes(unit) ? "mass" : ["litres", "ml"].includes(unit) ? "volume" : unit === "pieces" ? "count" : null; }
function baseUnitLabel(unit) { return dimension(unit) === "mass" ? "gram" : dimension(unit) === "volume" ? "millilitre" : "piece"; }
function toBase(quantity, unit) { return ["kg", "litres"].includes(unit) ? quantity * 1000 : quantity; }
function fromBase(quantity, unit) { return ["kg", "litres"].includes(unit) ? quantity / 1000 : quantity; }
function formatMoney(amount) { return `GHS ${Number(amount || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
function formatUnitCost(amount) { return `GHS ${Number(amount || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`; }
function numberText(value) { return Number(value).toLocaleString("en-GH", { maximumFractionDigits: 4 }); }
function costPerBaseUnit(quantity, unit, price) { const base = toBase(Number(quantity), unit); return base > 0 ? Number(price) / base : 0; }

function updateCostPreview() {
  const quantity = Number(quantityInput.value), price = Number(priceInput.value), unit = unitInput.value;
  costPreview.textContent = quantity > 0 && price >= 0 ? `${formatUnitCost(costPerBaseUnit(quantity, unit, price))} per ${baseUnitLabel(unit)}` : "GHS 0.00 per unit";
}
function createDetail(label, value, extraClass = "") {
  const wrapper = document.createElement("div"); wrapper.className = extraClass;
  const labelElement = document.createElement("span"); labelElement.className = "detail-label"; labelElement.textContent = label;
  const valueElement = document.createElement("span"); valueElement.className = "detail-value"; valueElement.textContent = value;
  wrapper.append(labelElement, valueElement); return wrapper;
}
function renderIngredients() {
  const search = searchInput.value.trim().toLowerCase();
  const visible = ingredients.filter(item => item.name.toLowerCase().includes(search));
  list.replaceChildren();
  visible.forEach(ingredient => {
    const card = document.createElement("article"); card.className = "ingredient-card";
    const name = document.createElement("div"); name.className = "ingredient-name"; name.textContent = ingredient.name;
    const purchase = createDetail("Purchase", `${numberText(ingredient.quantity)} ${unitLabel(ingredient.unit)}`);
    const price = createDetail("Purchase price", formatMoney(ingredient.price));
    const cost = createDetail(`Cost per ${baseUnitLabel(ingredient.unit)}`, formatUnitCost(costPerBaseUnit(ingredient.quantity, ingredient.unit, ingredient.price)), "cost-detail");
    cost.querySelector(".detail-value").classList.add("cost-value");
    const actions = document.createElement("div"); actions.className = "card-actions";
    const edit = document.createElement("button"); edit.type = "button"; edit.className = "icon-button"; edit.title = `Edit ${ingredient.name}`; edit.setAttribute("aria-label", `Edit ${ingredient.name}`); edit.textContent = "✎"; edit.addEventListener("click", () => startEditing(ingredient.id));
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete"; remove.title = `Delete ${ingredient.name}`; remove.setAttribute("aria-label", `Delete ${ingredient.name}`); remove.textContent = "×"; remove.addEventListener("click", () => deleteIngredient(ingredient.id));
    actions.append(edit, remove); card.append(name, purchase, price, cost, actions); list.appendChild(card);
  });
  ingredientCount.textContent = `${ingredients.length} ${ingredients.length === 1 ? "ingredient" : "ingredients"}`;
  emptyState.hidden = visible.length > 0;
}
function resetIngredientForm() {
  form.reset(); idInput.value = ""; unitInput.value = "kg"; formTitle.textContent = "Add ingredient"; saveButton.textContent = "Save ingredient"; cancelButton.hidden = true; formError.textContent = ""; costPreview.textContent = "GHS 0.00 per unit";
}
function startEditing(ingredientId) {
  const item = ingredients.find(entry => entry.id === ingredientId); if (!item) return;
  idInput.value = item.id; nameInput.value = item.name; quantityInput.value = item.quantity; unitInput.value = item.unit; priceInput.value = item.price;
  formTitle.textContent = "Edit ingredient"; saveButton.textContent = "Update ingredient"; cancelButton.hidden = false; formError.textContent = ""; updateCostPreview();
  document.querySelector("#ingredients .form-card").scrollIntoView({ behavior: "smooth", block: "start" }); nameInput.focus();
}
function deleteIngredient(ingredientId) {
  const item = ingredients.find(entry => entry.id === ingredientId); if (!item || !confirm(`Delete ${item.name}? Recipes using it will show the ingredient as unavailable.`)) return;
  ingredients = ingredients.filter(entry => entry.id !== ingredientId); saveIngredients(); if (idInput.value === ingredientId) resetIngredientForm();
  renderIngredients(); renderRecipes(); if (openedRecipeId) renderRecipeDetail();
}
form.addEventListener("submit", event => {
  event.preventDefault(); const name = nameInput.value.trim(), quantity = Number(quantityInput.value), unit = unitInput.value, price = Number(priceInput.value);
  if (!name) { formError.textContent = "Please enter an ingredient name."; nameInput.focus(); return; }
  if (!Number.isFinite(quantity) || quantity <= 0) { formError.textContent = "Please enter a valid purchase quantity."; quantityInput.focus(); return; }
  if (!Number.isFinite(price) || price <= 0) { formError.textContent = "Please enter a valid purchase price in GHS."; priceInput.focus(); return; }
  const existingId = idInput.value;
  ingredients = existingId ? ingredients.map(item => item.id === existingId ? { ...item, name, quantity, unit, price } : item) : [{ id: id(), name, quantity, unit, price }, ...ingredients];
  saveIngredients(); resetIngredientForm(); renderIngredients(); renderRecipes(); if (openedRecipeId) renderRecipeDetail();
});
cancelButton.addEventListener("click", resetIngredientForm);
searchInput.addEventListener("input", renderIngredients);
quantityInput.addEventListener("input", updateCostPreview); unitInput.addEventListener("change", updateCostPreview); priceInput.addEventListener("input", updateCostPreview);

// Recipe editor stores the original entered quantities and unit selections. Scaling is only a display calculation.
function makeRecipeLine(line = {}) {
  const row = document.createElement("div"); row.className = "recipe-line";
  const ingredientWrap = document.createElement("div"); ingredientWrap.className = "field recipe-ingredient-field";
  const ingredientLabel = document.createElement("label"); ingredientLabel.textContent = "Ingredient";
  const ingredientSelect = document.createElement("select"); ingredientSelect.className = "recipe-ingredient-select";
  const defaultOption = document.createElement("option"); defaultOption.value = ""; defaultOption.textContent = ingredients.length ? "Choose an ingredient" : "Add ingredients first"; ingredientSelect.appendChild(defaultOption);
  ingredients.forEach(item => { const option = document.createElement("option"); option.value = item.id; option.textContent = item.name; ingredientSelect.appendChild(option); });
  ingredientSelect.value = line.ingredientId || ""; ingredientLabel.htmlFor = `ingredient-${id()}`; ingredientSelect.id = ingredientLabel.htmlFor;
  ingredientWrap.append(ingredientLabel, ingredientSelect);
  const qtyWrap = document.createElement("div"); qtyWrap.className = "field recipe-quantity-field";
  const qtyLabel = document.createElement("label"); qtyLabel.textContent = "Quantity";
  const qty = document.createElement("input"); qty.type = "number"; qty.min = "0.0001"; qty.step = "any"; qty.placeholder = "e.g. 500"; qty.className = "recipe-quantity"; qty.value = line.quantity ?? ""; qtyLabel.htmlFor = `quantity-${id()}`; qty.id = qtyLabel.htmlFor; qtyWrap.append(qtyLabel, qty);
  const unitWrap = document.createElement("div"); unitWrap.className = "field recipe-unit-field";
  const unitLabelElement = document.createElement("label"); unitLabelElement.textContent = "Unit";
  const unitSelect = document.createElement("select"); unitSelect.className = "recipe-unit"; unitLabelElement.htmlFor = `unit-${id()}`; unitSelect.id = unitLabelElement.htmlFor; unitWrap.append(unitLabelElement, unitSelect);
  const remove = document.createElement("button"); remove.type = "button"; remove.className = "icon-button delete recipe-remove"; remove.textContent = "×"; remove.title = "Remove ingredient"; remove.setAttribute("aria-label", "Remove ingredient"); remove.addEventListener("click", () => row.remove());
  function updateUnits(preferred) {
    const selected = ingredients.find(item => item.id === ingredientSelect.value);
    unitSelect.replaceChildren();
    if (!selected) { unitSelect.disabled = true; const option = new Option("Select ingredient", ""); unitSelect.add(option); return; }
    unitSelect.disabled = false;
    const units = dimension(selected.unit) === "mass" ? ["g", "kg"] : dimension(selected.unit) === "volume" ? ["ml", "litres"] : ["pieces"];
    units.forEach(unit => unitSelect.add(new Option(unitLabel(unit), unit)));
    unitSelect.value = units.includes(preferred) ? preferred : selected.unit;
  }
  ingredientSelect.addEventListener("change", () => updateUnits("")); updateUnits(line.unit || "");
  row.append(ingredientWrap, qtyWrap, unitWrap, remove); return row;
}
function clearRecipeEditor() { recipeForm.reset(); recipeIdInput.value = ""; recipeLines.replaceChildren(); recipeFormError.textContent = ""; document.getElementById("recipeFormTitle").textContent = "Create a recipe"; document.getElementById("saveRecipeButton").textContent = "Save recipe"; }
function openRecipeEditor(recipe = null) {
  if (!ingredients.length) { alert("Add at least one ingredient in the Ingredients section before creating a recipe."); return; }
  clearRecipeEditor(); recipeEditor.hidden = false; recipeDetail.hidden = true;
  if (recipe) {
    recipeIdInput.value = recipe.id; recipeNameInput.value = recipe.name; document.getElementById("recipeFormTitle").textContent = "Edit recipe"; document.getElementById("saveRecipeButton").textContent = "Update recipe";
    recipe.lines.forEach(line => recipeLines.appendChild(makeRecipeLine(line)));
  } else recipeLines.appendChild(makeRecipeLine());
  recipeEditor.scrollIntoView({ behavior: "smooth", block: "start" }); recipeNameInput.focus();
}
document.getElementById("newRecipeButton").addEventListener("click", () => openRecipeEditor());
document.getElementById("addRecipeLine").addEventListener("click", () => recipeLines.appendChild(makeRecipeLine()));
document.getElementById("cancelRecipeButton").addEventListener("click", () => { recipeEditor.hidden = true; clearRecipeEditor(); });
recipeForm.addEventListener("submit", event => {
  event.preventDefault(); const name = recipeNameInput.value.trim();
  if (!name) { recipeFormError.textContent = "Please enter a recipe name."; recipeNameInput.focus(); return; }
  const lines = [...recipeLines.querySelectorAll(".recipe-line")].map(row => ({ ingredientId: row.querySelector(".recipe-ingredient-select").value, quantity: Number(row.querySelector(".recipe-quantity").value), unit: row.querySelector(".recipe-unit").value })).filter(line => line.ingredientId);
  if (!lines.length) { recipeFormError.textContent = "Add at least one ingredient to this recipe."; return; }
  for (const line of lines) {
    const ingredient = ingredients.find(item => item.id === line.ingredientId);
    if (!ingredient || !Number.isFinite(line.quantity) || line.quantity <= 0 || !line.unit || dimension(line.unit) !== dimension(ingredient.unit)) { recipeFormError.textContent = "Check each ingredient, quantity and unit. Units must match the ingredient type."; return; }
  }
  const existingId = recipeIdInput.value;
  if (existingId) recipes = recipes.map(recipe => recipe.id === existingId ? { ...recipe, name, lines } : recipe);
  else recipes.unshift({ id: id(), name, lines, createdAt: new Date().toISOString() });
  saveRecipes(); recipeEditor.hidden = true; clearRecipeEditor(); renderRecipes();
});
function recipeLineCost(line, scale = 1) {
  const ingredient = ingredients.find(item => item.id === line.ingredientId);
  if (!ingredient || dimension(line.unit) !== dimension(ingredient.unit)) return null;
  const ingredientCost = costPerBaseUnit(ingredient.quantity, ingredient.unit, ingredient.price);
  return ingredientCost * toBase(Number(line.quantity) * scale, line.unit);
}
function recipeCost(recipe, scale = 1) { return recipe.lines.reduce((sum, line) => sum + (recipeLineCost(line, scale) ?? 0), 0); }
function renderRecipes() {
  const search = recipeSearch.value.trim().toLowerCase(); const shown = recipes.filter(recipe => recipe.name.toLowerCase().includes(search)); recipeList.replaceChildren();
  shown.forEach(recipe => {
    const card = document.createElement("article"); card.className = "recipe-card";
    const info = document.createElement("div"); info.className = "recipe-card-info";
    const title = document.createElement("h4"); title.textContent = recipe.name;
    const summary = document.createElement("p"); summary.textContent = `${recipe.lines.length} ${recipe.lines.length === 1 ? "ingredient" : "ingredients"} · Cake only (no frosting or filling)`;
    info.append(title, summary);
    const total = document.createElement("div"); total.className = "recipe-total"; total.innerHTML = `<span class="detail-label">CURRENT RECIPE COST</span><strong>${formatMoney(recipeCost(recipe))}</strong>`;
    const actions = document.createElement("div"); actions.className = "card-actions";
    const view = document.createElement("button"); view.className = "button button-secondary button-small"; view.type = "button"; view.textContent = "Open"; view.addEventListener("click", () => openRecipe(recipe.id));
    const edit = document.createElement("button"); edit.className = "icon-button"; edit.type = "button"; edit.textContent = "✎"; edit.title = `Edit ${recipe.name}`; edit.setAttribute("aria-label", `Edit ${recipe.name}`); edit.addEventListener("click", () => openRecipeEditor(recipe));
    const remove = document.createElement("button"); remove.className = "icon-button delete"; remove.type = "button"; remove.textContent = "×"; remove.title = `Delete ${recipe.name}`; remove.setAttribute("aria-label", `Delete ${recipe.name}`); remove.addEventListener("click", () => deleteRecipe(recipe.id));
    actions.append(view, edit, remove); card.append(info, total, actions); recipeList.appendChild(card);
  });
  recipeEmptyState.hidden = shown.length > 0;
}
function deleteRecipe(recipeId) {
  const recipe = recipes.find(item => item.id === recipeId); if (!recipe || !confirm(`Delete the recipe “${recipe.name}”?`)) return;
  recipes = recipes.filter(item => item.id !== recipeId); saveRecipes(); if (openedRecipeId === recipeId) { openedRecipeId = null; recipeDetail.hidden = true; } renderRecipes();
}
function openRecipe(recipeId) { openedRecipeId = recipeId; activeScale = 1; recipeEditor.hidden = true; clearRecipeEditor(); renderRecipeDetail(); recipeDetail.hidden = false; recipeDetail.scrollIntoView({ behavior: "smooth", block: "start" }); }
function renderRecipeDetail() {
  const recipe = recipes.find(item => item.id === openedRecipeId); if (!recipe) { recipeDetail.hidden = true; return; }
  recipeDetail.replaceChildren();
  const head = document.createElement("div"); head.className = "recipe-detail-heading";
  const headText = document.createElement("div"); const eyebrow = document.createElement("p"); eyebrow.className = "eyebrow"; eyebrow.textContent = "CAKE RECIPE · NO FROSTING OR FILLING"; const title = document.createElement("h3"); title.textContent = recipe.name; headText.append(eyebrow, title);
  const close = document.createElement("button"); close.type = "button"; close.className = "button button-secondary button-small"; close.textContent = "Close"; close.addEventListener("click", () => { recipeDetail.hidden = true; openedRecipeId = null; }); head.append(headText, close);
  const controls = document.createElement("div"); controls.className = "scale-controls";
  const label = document.createElement("label"); label.htmlFor = "scaleSelect"; label.textContent = "Scale recipe";
  const select = document.createElement("select"); select.id = "scaleSelect";
  [0.5, 1, 1.5, 2, 2.5, 3].forEach(value => select.add(new Option(`${value}×`, String(value))));
  const customOption = new Option("Custom…", "custom"); select.add(customOption);
  const custom = document.createElement("input"); custom.type = "number"; custom.id = "customScale"; custom.min = "0.01"; custom.step = "any"; custom.placeholder = "Enter a factor"; custom.setAttribute("aria-label", "Custom scaling factor"); custom.hidden = [0.5, 1, 1.5, 2, 2.5, 3].includes(activeScale);
  select.value = [0.5, 1, 1.5, 2, 2.5, 3].includes(activeScale) ? String(activeScale) : "custom";
  if (select.value === "custom") custom.value = activeScale;
  const currentScale = () => select.value === "custom" ? Number(custom.value) : Number(select.value);
  const batch = document.createElement("p"); batch.className = "batch-yield";
  controls.append(label, select, custom); recipeDetail.append(head, controls, batch);
  const table = document.createElement("div"); table.className = "recipe-cost-table"; recipeDetail.appendChild(table);
  const total = document.createElement("div"); total.className = "recipe-grand-total"; recipeDetail.appendChild(total);
  const actions = document.createElement("div"); actions.className = "form-actions recipe-detail-actions";
  const saveCopy = document.createElement("button"); saveCopy.type = "button"; saveCopy.className = "button button-primary"; saveCopy.textContent = "Save scaled copy as a new recipe";
  saveCopy.addEventListener("click", () => {
    const factor = currentScale(); if (!Number.isFinite(factor) || factor <= 0) { custom.focus(); return; }
    const scaledLines = recipe.lines.map(line => ({ ...line, quantity: Number(line.quantity) * factor }));
    const defaultName = `${recipe.name} (${numberText(factor)}×)`;
    const name = prompt("Name this separate scaled recipe:", defaultName); if (!name?.trim()) return;
    recipes.unshift({ id: id(), name: name.trim(), lines: scaledLines, createdAt: new Date().toISOString() }); saveRecipes(); renderRecipes();
  });
  const edit = document.createElement("button"); edit.type = "button"; edit.className = "button button-secondary"; edit.textContent = "Edit original recipe"; edit.addEventListener("click", () => openRecipeEditor(recipe));
  actions.append(saveCopy, edit); recipeDetail.appendChild(actions);
  function updateDisplay() {
    const factor = currentScale(); activeScale = factor;
    custom.hidden = select.value !== "custom";
    if (!Number.isFinite(factor) || factor <= 0) { batch.textContent = "Enter a scaling factor greater than zero."; table.replaceChildren(); total.textContent = ""; return; }
    batch.textContent = `Batch yield: ${numberText(factor)}× the standard recipe · ${recipe.lines.length} ingredient lines`;
    table.replaceChildren();
    const header = document.createElement("div"); header.className = "recipe-cost-row recipe-cost-header"; ["Ingredient", "Scaled quantity", "Cost"].forEach(text => { const cell = document.createElement("span"); cell.textContent = text; header.appendChild(cell); }); table.appendChild(header);
    recipe.lines.forEach(line => {
      const row = document.createElement("div"); row.className = "recipe-cost-row";
      const ingredient = ingredients.find(item => item.id === line.ingredientId);
      const nameCell = document.createElement("span"); nameCell.textContent = ingredient ? ingredient.name : "Ingredient unavailable";
      const qtyCell = document.createElement("span"); qtyCell.textContent = `${numberText(Number(line.quantity) * factor)} ${unitLabel(line.unit)}`;
      const costCell = document.createElement("span"); const amount = recipeLineCost(line, factor); costCell.textContent = amount === null ? "Unavailable" : formatMoney(amount); row.append(nameCell, qtyCell, costCell); table.appendChild(row);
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
  document.querySelectorAll("[data-view-link]").forEach(item => { item.classList.toggle("active", item === link); if (item === link) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current"); });
  history.replaceState(null, "", `#${viewName}`);
}));

renderIngredients(); renderRecipes();
