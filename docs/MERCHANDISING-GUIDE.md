# Playpress Storefront & Merchandising Guide

A practical handbook for running promotions, merchandising collections, and getting the most out of the Playpress Shopify theme — without needing a developer.

---

## 1. Theme Settings Overview

Go to **Shopify Admin → Online Store → Themes → Customize → Gear icon (Theme settings)** to control store-wide settings in one place:

| Setting group | What it controls |
|---|---|
| **Delivery bar** | Top announcement bar copy, desktop subtext, and click-through URL. |
| **Free UK delivery** | Minimum spend (e.g. `£10`) and UK delivery charge below threshold (e.g. `£2.50`). Powers the progress bar, free-delivery upsell nudges, and estimated shipping in both `/cart` and the slide-out cart drawer. *(Keep matched to your Shopify Shipping rates.)* |
| **Christmas mode** | One-click festive mode (snowfall in header & footer, snow-capped buttons/cards, candy-cane dividers, interactive snowman in the footer) plus an optional Christmas delivery bar message override (e.g. *"Order by 4pm, 22 Dec for UK Christmas delivery"*). |
| **Mini Sets bundle offer** | Master toggle, bundle-eligible collection (`bundle-eligible`), bundle page URL, PDP offer banner copy, and cart 1-away nudge copy. |
| **Cart & checkout** | One-line trust strip under Checkout (e.g. *"UK made · Plastic-free · Tracked Royal Mail"*) and the heading/collection for the cart page's *"Also available for under £10"* grid. |

---

## 2. Navigation & Menus

Manage menus under **Shopify Admin → Content → Menus**:

- **`main-menu`** — Top navigation links.
- **`dropdown-merchandising`** — Top group inside the **Shop** dropdown (e.g. New Sets, Best Sellers, Under £10).
- **`offers`** — Dedicated **Offers** section inside the **Shop** dropdown (appears between merchandising and collections). **If this menu has no links, both the section and its divider automatically hide.**
- **`collections`** — Bottom group inside the **Shop** dropdown.
- **`about-menu`** — Links inside the **About** dropdown.
- **`footer`** — Footer legal/info links.

---

## 3. Running Bundles & Multi-Buy Offers

### The `bundle-eligible` collection (Single Source of Truth)
Keep one collection with URL handle **`bundle-eligible`** containing every product that qualifies for your Mini Bundle and Party Bag offers.

- **Tip:** You can name the visible **Title** anything customer-friendly (e.g. *Mix & Match Sets* or *Bundle & Save*) while keeping the **URL handle** set to `bundle-eligible` under **Search engine listing → Edit**.
- Point your Shopify Automatic Discounts, **Mini Bundle Builder**, and **Party Bag Builder** at this same collection so eligibility never drifts out of sync.

### Offer A: Mini Bundle Builder (*"Buy 2 Mini Sets, get a 3rd half price"*)
1. **Shopify Discount setup:** Go to **Discounts → Create discount → Buy X get Y → Automatic discount**:
   - **Customer buys:** Minimum quantity `2` from **Bundle Eligible** (`bundle-eligible`)
   - **Customer gets:** Quantity `1` from **Bundle Eligible** at **Percentage → `50%`**
   - Leave *Maximum uses per order* unchecked so 6 sets = 2 half-price sets, 9 sets = 3, etc.
   - *(Shopify automatically discounts the cheapest qualifying item in each set of 3.)*
2. **Storefront experience:**
   - The **Mini Bundle Builder** section syncs live with the customer's cart — any eligible sets already in their cart pre-fill the slots.
   - Completed bundles collapse into fanned stacks (hover on desktop to inspect/swap items; tap on mobile to view cart).
   - Clicking any product card opens a **Quick View** modal without losing bundle progress.
   - Eligible product pages automatically show the **`OFFER` Buy 2 Mini Sets, get a 3rd half price →** callout.
   - When a shopper has **exactly 2** eligible sets in their cart (and no discount applied yet), both `/cart` and the cart drawer show the 1-away nudge.
3. **How to turn the offer off (zero code changes):**
   - Deactivate the Automatic Discount in **Discounts**, **and** either unpublish the offer page (`/pages/buy-2-mini-sets-get-a-3rd-half-price`), unpublish/empty `bundle-eligible`, or uncheck **Show Mini Sets bundle prompts** in Theme Settings. Every PDP banner and cart nudge will disappear automatically.
   - Remove the link from the **`offers`** menu so it hides from the Shop dropdown.

### Offer B: Party Bag Builder (*Bulk tiered savings*)
1. **Shopify Discount setup:** Create one **Amount off products → Automatic discount** per tier on **Bundle Eligible** (leave **Combinations** unchecked so Shopify automatically applies whichever single tier gives the largest saving):
   - Min quantity `5` → **`10%`** off
   - Min quantity `10` → **`15%`** off
   - Min quantity `20` → **`30%`** off
2. **Theme Editor:** On the Party Bag page (`page.party-bag`), match the 3 tier sliders (`5 / 10%`, `10 / 15%`, `20 / 30%`; set Tier 4 to `0`) and select the **Bundle Eligible** collection.
3. **Storefront experience:** Desktop shows a product table + sticky summary sidebar with progress bar and highlighted active tier pill; mobile switches to a compact card list with a fixed bottom progress bar whenever the summary is scrolled out of view.

---

## 4. Product Setup: Badges, Filters & PDP Details

The theme automatically renders badges, Shop filters, and structured SEO data from product fields, tags, and metafields:

| Field / Tag / Metafield | Where it appears |
|---|---|
| **1st product image** | Main card image & PDP hero image. |
| **2nd product image** | Smooth hover-reveal image on product cards and bundle cards. |
| **Image alt text** | Accessibility & Google Image SEO (always fill in for main images). |
| **Tag: `mini`** | Adds **Travel sized** tag on PDP and enables the *Travel sized* filter on `/pages/shop`. |
| **Metafield: `product.is_new`** (`true`) | Adds green **New** pill badge on cards/PDP and enables the *New* filter. |
| **Metafield: `custom.award`** | Adds gold **Award** badge on cards/PDP and enables the *Award winning* filter. |
| **Metafield: `product.age_range`** (e.g. `4+`, `5+`) | Adds the corner age watermark on cards, PDP Age Range spec, Quick View pill, and Shop *Age Range* filter. |
| **Metafield: `product.pieces`** | Shows piece count on PDP, Quick View pill, and Shop *Piece Count* filter. |
| **Metafields: `pack_length`, `pack_width`, `pack_depth`, `pack_weight`** | Renders Dimensions & Weight inside PDP *Description & specs*. |
| **Metafield: `custom.instructions`** | Adds a downloadable **Building instructions** row on the PDP. |
| **Metaobjects: `review` & `stockist_review`** | Link a `review` metaobject to a product to automatically show the star rating + count in the PDP **Reviews** accordion header and output Google Review schema (`AggregateRating`). |

---

## 5. Page Sections & Merchandising Blocks

Add and reorder these sections on any JSON page template in the Theme Editor:

- **Split Hero / Hero / Big Banner / Banner Library** — Campaign & seasonal headers.
- **Shop by Tiles** — Visual browse tiles for **Shop by Age** and **Shop by Price** (includes built-in defaults matching the homepage and shop page).
- **Product Carousel** — Horizontal scrollable row of products. Supports **Normal** and **Small** (compact, tighter cards) size modes.
- **Product Promos / Product Promos Individual** — Responsive 2–5 column product grids.
- **Mini Bundle Builder** — Visual mix-and-match card grid synced live with the cart.
- **Party Bag Builder** — Bulk table + tiered progress sidebar for party bags and larger orders.
- **In Action Bento** — Lifestyle photo bento grid showing playsets being built and played with.
- **Stockist Logos** — Trust bar of museum/retail stockists.
- **Gap** — Vertical breathing room between sections (sizes `1` extra-small to `4` large).

---

## 6. Shareable Filtered Shop Links (Great for Email & Social)

The `/pages/shop` filter panel updates the browser URL live as filters are selected. You can filter `/pages/shop` to any combination (collection, age range, price range, piece count, new/award/travel, or keyword) and copy the URL directly into Instagram bios, Klaviyo/Shopify emails, or banners.

Examples:
- `/pages/shop?age=4%2B&price=under-10`
- `/pages/shop?collection=gruffalo`
- `/pages/shop?q=dinosaur`

---

## 7. Cart, Dispatch Countdown & Express Checkout

- **Live UK Dispatch Countdown (PDP):** Automatically calculates London time (`Europe/London`):
  - Mon–Fri before 4pm UK: *"Order within **Xh Ym** for same-day Royal Mail 1st Class Tracked dispatch"*
  - Mon–Thu after 4pm UK: *"Order before **4pm tomorrow**…"*
  - Fri after 4pm & weekends: *"Order before **4pm Monday**…"*
- **Slide-out Cart Drawer & `/cart`:**
  - Automatically merges Shopify's Buy X get Y split lines into a single clean row with strikethrough original price and green discounted price.
  - Only manual discount codes appear as removable `×` chips; automatic discounts display cleanly as a green **Discount** row in totals.
  - **Express checkout buttons:** Shopify automatically displays **Shop Pay + Apple Pay** on Safari/iOS devices (live HTTPS only) and **Shop Pay + Google Pay** on Chrome/Android.

---

## 8. Seasonal Playbook: Turning Christmas Mode On & Off

**To launch Christmas:**
1. **Theme Settings → Christmas mode:** Check **Enable Christmas mode** and set your **Christmas delivery bar text** (e.g. *"Order by 4pm, 22 Dec for UK Christmas delivery"*).
2. Add your Christmas gift guide or seasonal bundle links to the **`offers`** menu.
3. Update homepage hero/banners in the Theme Editor.

**After Christmas:**
1. Uncheck **Enable Christmas mode** — header/footer snow, button snow caps, and festive overrides revert instantly.
2. Remove seasonal links from the **`offers`** menu.
