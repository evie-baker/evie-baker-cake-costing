# EVIE BAKER CAKE COSTING

A small browser application for managing ingredient prices and costing cake recipes. It uses HTML, CSS, JavaScript and browser storage—no account, API key or database is needed.

## Open the application

Open the published GitHub Pages link in a modern browser, or download the repository and open `index.html`. Use the same browser and device to keep seeing your saved information. Browser storage is not a cloud backup; clearing browser data can remove it.

## Ingredients

In **Ingredients**, add ingredient names, purchase sizes, units and purchase prices in GHS. The app calculates the cost per gram, millilitre or piece.

## Recipes

1. Add your ingredients first in **Ingredients**.
2. Open **Recipes** and click **New recipe**.
3. Name the cake, add ingredient rows, choose ingredients, and enter recipe amounts and units.
4. Units are limited to the matching ingredient type: grams/kilograms, millilitres/litres, or pieces. Grams and millilitres are never converted into each other.
5. Save the recipe. Cake recipes represent the cake itself, without frosting or filling.
6. Open a recipe to see each ingredient cost and the total. Costs use current ingredient prices; the saved recipe quantities remain unchanged when ingredient prices change.
7. Choose a scale (0.5× to 3×) or choose **Custom…** and enter a positive factor. To keep a scaled version, choose **Save scaled copy as a new recipe** and give it a name. The source recipe stays unchanged.

## Example checks

- Flour: purchase 1 kg for GHS 70; use 500 g in a recipe. Flour's recipe cost should be GHS 35.00.
- Sugar: purchase 1 kg for GHS 40; use 300 g. Sugar's recipe cost should be GHS 12.00.
- With both ingredients, total recipe cost is GHS 47.00. At 2×, quantities and total cost double; the saved original remains as entered.
- A flour ingredient priced by weight cannot be used with a volume unit. Add liquids as volume-based ingredients if you measure them in ml or litres.
