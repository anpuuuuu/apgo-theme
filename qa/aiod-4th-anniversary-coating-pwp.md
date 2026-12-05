# AIOD rule: 4th Anniversary Coating PWP

Backup of the AIOD discount behind the 4th Anniversary PWP cards
(product page `pwp_item` blocks in `templates/product.v3.json`, cart `offer_item_pwp_*` in `templates/cart.json`).

- Shopify discount: `gid://shopify/DiscountAutomaticNode/1514824040602` (AIOD rule_id `mstdh6buao060rjt9wl`)
- Tiers 1–8 copied from the rule as saved 2026-12-04 08:53 UTC (read via `automatic_discount.function_configuration`).
- On 2026-12-05 08:12 UTC the rule was overwritten by mistake, leaving only 2 Glass Cleaner tiers at RM35 / 50.7.
- Tiers 9–10 (Glass Cleaner) were added to the theme on 2026-12-04 (fbcddbc) but never saved in AIOD.

## Current setup (2026-12-05 16:29 MYT)

The 10 tiers are now split across two AIOD rules. Each PWP item and country sits in only one rule.

| Rule | Discount id | Tiers |
|---|---|---|
| 4th Anniversary Coating PWP (new, rule_id mxa5inc7hvh9ke8o5h6) | 1546815864986 | #4 SG Interior, #5 MY Wiper, #6 MY Shampoo, #7 SG Wiper, #8 SG Shampoo |
| 4th Anniversary CoatingPWP (old, rule_id mstdh6buao060rjt9wl) | 1514824040602 | #1 MY Glass Hard Set, #2 MY Interior, #3 SG Glass Hard Set, #9 MY Glass Cleaner, #10 SG Glass Cleaner |

Glass Hard Set now uses variant triggers (Glaze 68487225082010 + Titanium 68487510917274 / Aurora 68488981184666) instead of product triggers: same effect, each product has one variant.
Live cart tested MY and SG 2026-12-05: all prices and limits correct, Glass set alone does not unlock Glass Hard Set.

## Rule settings

| Setting | Value |
|---|---|
| Name | 4th Anniversary Coating PWP |
| Method | Automatic |
| Type | Tiered, apply all valid tiers, tier based on item quantity |
| Applies on | Product |
| Combines with | Product, order and shipping discounts |
| Start / end | 2026-11-23 08:43 UTC / no end |
| Rule quantity limit | 2 |
| Every trigger condition | quantity ≥ 1, exclude gifts = true, purchase type = both |
| Sales channel | Online store + POS |
| Strikethrough | Off |
| Cart attribute or line property needed | None |

SG prices are entered in MYR (about ×3 the SGD price).

## Triggers

| Code | Condition type | Items |
|---|---|---|
| MY-P | Product, any of | Glaze 4th Anniv (15575887577242), Titanium 4th Anniv (15575979393178) |
| SG-P | Product, any of | Aurora 4th Anniv (15576396529818) |
| MY-V | Variant, any of | Glaze 68487225082010, Titanium 68487510917274, Glass set "4th Year Anniversary Promotion" 68487562920090 |
| SG-V | Variant, any of | Aurora 68488981184666, Glass set "4th Year Anniversary Promotion" 68487562920090 |

Glass Hard Set uses the product triggers (MY-P / SG-P), so the Glass set itself does not unlock it.
The other PWP items use the variant triggers.

## Tiers

Every tier = shipping country condition + trigger, action = specific variant, final price.

| # | Country | Trigger | PWP item (variant) | Final price | Shopper sees | Limit |
|---|---|---|---|---|---|---|
| 1 | MY | MY-P | Glass Hard Set – Quartz Glass Coating (46971481260186) | 88 | RM88.00 | 2 |
| 2 | MY | MY-V | Car Interior Bundle (68489429942426) | 35 | RM35.00 | 2 |
| 3 | SG | SG-P | Glass Hard Set – Quartz Glass Coating (46971481260186) | 119.7 | $39.90 | 2 |
| 4 | SG | SG-V | Car Interior Bundle (68489429942426) | 50.7 | $16.90 | 2 |
| 5 | MY | MY-V | Wiper Fluid Refill 300ml (46516524417178) | 7.5 | RM7.50 | 3 |
| 6 | MY | MY-V | Car Wash Shampoo Refill 300ml (46516355006618) | 8.8 | RM8.80 | 3 |
| 7 | SG | SG-V | Wiper Fluid Refill 300ml (46516524417178) | 10.5 | $3.50 | 3 |
| 8 | SG | SG-V | Car Wash Shampoo Refill 300ml (46516355006618) | 11.7 | $3.90 | 3 |
| 9 | MY | MY-V | Glass Cleaner 500ml (46901363081370) | 19.9 | RM19.90 | 2 |
| 10 | SG | SG-V | Glass Cleaner 500ml (46901363081370) | 29.7 | $9.90 | 2 |

## Check after saving

Live cart (`/cart/add.js` then `/cart.js`, `?country=MY` / `?country=SG`), then clear the cart:

- MY: Titanium + one of each PWP item → RM88 / 35 / 7.50 / 8.80 / 19.90.
- SG: Aurora + one of each PWP item → $39.90 / 16.90 / 3.50 / 3.90 / 9.90.
- MY: Glass set anniversary option + Glass Hard Set → Glass Hard Set stays full price.
