# Evie Baker Cake Costing

A simple ingredient database for EVIE BAKER, built with HTML, CSS and JavaScript.

## Open the application

1. Download or clone this repository.
2. Open `index.html` in Chrome, Edge, Firefox or another normal browser.

You can also run it with a simple local web server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser.

## Data

Ingredients are saved automatically in the browser's localStorage. They remain after refreshing or reopening the browser on the same browser and on the same device. localStorage is not a cloud backup.

## Test

- Add 1 kg of flour with a GHS 70.00 purchase price; the cost should be GHS 0.07 per gram.
- Add 250 g of butter with a GHS 60.00 purchase price; the cost should be GHS 0.24 per gram.
- Edit an ingredient and confirm that the saved details and cost update.
- Delete an ingredient after confirming the deletion prompt.
- Refresh the browser and confirm that saved ingredients remain.
