# Sold count on collection cards ("1.2k sold")

Shown by `snippets/apgo-sold-count.liquid` under the price on collection cards.
Reads product metafield `apgo.sold_count` (number_integer, definition "Sold count (cards)").
Theme settings > APGO — Product cards: on/off switch, and "Hide when fewer than" (default 10).

## What the number means

Units sold since the store opened on Shopify (2025-08-01), MY and SG together,
after returns (`net_items_sold`), **minus free gift lines** (lines whose net sales are RM0,
e.g. AIOD gifts). RM1 / PWP lines still count: the shopper paid for them.
Per listing: a promo listing (e.g. the 4th Anniversary Glaze product) has its own number;
it is not added to the base product.

The number does **not** update itself. Refresh it by rerunning the two queries below.

## How it was worked out (2026-12-13)

Admin GraphQL `shopifyqlQuery`:

1. Total per product:
   `FROM sales SHOW net_items_sold GROUP BY product_id, product_title SINCE 2025-08-01 UNTIL today ORDER BY net_items_sold DESC LIMIT 200`
2. Free gift units for one product (the `__totals` column is the sum; run per product, about 6 per request or Shopify rate-limits):
   `FROM sales SHOW net_items_sold WHERE product_id = <id> GROUP BY line_item_id SINCE 2025-08-01 UNTIL today HAVING net_sales = 0 AND net_items_sold > 0 WITH TOTALS LIMIT 1`

sold_count = (1) − (2). Written with `metafieldsSet` to every active product that has sales.

## Values written 2026-12-13

Products with gift lines taken off: Car Wash Shampoo Refill 2105 − 1349 = 756,
Wiper Fluid Refill 1030 − 517 = 513, Floor Cleaner 500ml 578 − 516 = 62, Glass Cleaner 500ml 790 − 189 = 601,
4th Anniversary Laundry 5642 − 1502 = 4140, Laundry 1L 82 − 10 = 72, Shoe Cleaner 300ml 41 − 4 = 37,
SG Laundry bundle 13 − 4 = 9. Every other active product had no RM0 lines.
Hidden by the threshold of 10: Kitchen Cleaner (5), Mold Remover (5), Cookware (9), Clay Bar Box (4),
Kitchen Refill (3), SG Laundry bundle (9), Sealing Promotion SG (9). Prewash Bundle: no sales yet, no value.
