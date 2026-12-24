# First Watch Menu Guide & Interactive Meal Calculator

A fast, SEO-structured, deduplicated **First Watch Menu** web application synthesized from 9 competitor sources (including the official January 2025 Core Menu PDF and delivery pricing benchmarks).

## Key Features
- **Zero Duplicate Headings:** Repeated competitor sections like *"Most Popular First Watch Menu Items"* appear cleanly **once**.
- **Full 13-Category Menu (44 Items):** Classic Favorites, The Healthier Side, From The Griddle, Egg-sclusives, Omelets, Frittatas, Power Bowls, Salads, Sandwiches, Sides & Extras, Kids Menu, Juice Bar & Drinks, and Seasonal & Brunch.
- **Interactive Meal & Calorie Calculator:** Add items, adjust quantities, switch Dine-In vs Delivery (+20%), compute live subtotal/tax/tip/calories/macros, and copy your formatted order summary.
- **Dietary Filters & Saved Favorites:** Filter by Vegetarian, Gluten-Friendly, High Protein (30g+), Under 650 Cal, Spicy, or Saved Favorites (persisted locally in `localStorage`).
- **Competitor Audit & Deduplication Log:** Built-in tabbed report showing all 9 analyzed sources and what was consolidated.
- **Security & SEO Ready:** Strict Content Security Policy (CSP), zero inline JS event handlers, XSS-safe DOM rendering (`textContent` / `createElement`), Open Graph, Twitter Card, and JSON-LD Schema (`WebSite`, `Restaurant`, `Menu`, `FAQPage`).

## Deploy Live on GitHub Pages (Free & Shareable)
1. Go to [github.com/new](https://github.com/new) and create a new **public** repository named `first-watch-menu`.
2. Upload these files from this folder to the repository root:
   - `index.html`
   - `styles.css`
   - `data.js`
   - `app.js`
   - `robots.txt`
   - `sitemap.xml`
3. In your repository, click **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, and click **Save**.
5. After 1–2 minutes, GitHub will give you your live public URL:
   `https://YOUR-USERNAME.github.io/first-watch-menu/`
6. Update `YOUR-USERNAME` inside `robots.txt` and `sitemap.xml` for SEO indexing, then share the live link with your friend in Pir Mahal!

> **Disclaimer:** Unofficial menu guide built for informational and comparison purposes. Regional prices and seasonal items may vary. Always confirm allergies directly with your local First Watch café.
