# SEO / GEO 改版前后对照（2026-12-10）

截图都在这个文件夹：`before/` 是改前，`after/` 是改后。截图脚本是 `qa/seo-report-shots.js`。

## 截图说明

| 文件 | 内容 |
|---|---|
| `before/google/1~3-site-apgo-my-*.jpg` | 12/10 下午在 Google 搜 `site:apgo.my` 的结果。Google 还没重新抓取，所以显示的就是改前的标题和摘要。首页摘要是零散的区块标题 "APGO · Professional Coating Experts · Best Value Picks · Browse categories…" |
| `before/google/4-site-apgo-my-car-nano-coating.jpg` | `site:apgo.my car nano coating` 的结果 |
| `before/admin-homepage-seo.jpg`、`after/admin-homepage-seo.jpg` | 后台 Online Store → Preferences：改前首页标题和描述都是空的，改后已填好 |
| `before/collection-*-还原.jpg`、`before/all-products-*-还原.jpg` | 分类页改前的样子。截图时分类页大标题和介绍已经上线，所以是把这两块从页面拿掉后截的，其他内容和改前一样 |
| `after/collection-*-top.jpg` / `-bottom.jpg` | 分类页改后：上方有分类名大标题，商品下方有 "About …" 介绍 |
| `after/home-*.jpg`、`after/product-atomic-*.jpg` | 首页、商品页（外观没变，只改了给 Google 和 AI 看的标题、描述） |
| `after/head.json` | 改后各页实际输出的标题、描述、H1、结构化资料类型 |

desktop = 桌机 1440 宽；mobile = iPhone 15（Safari 引擎）。

## 关键词基准（改前）

12/10 搜 `car nano coating spray malaysia`（Google 马来西亚，已登录、个人化结果）：第一页一般结果里没有 apgo.my，排在前面的是 Shopee、Lazada、MR.DIY。APGO 商品只出现在 Lazada 的购物结果里。这个可以当之后比较的起点。

Google 页面上方还出现 "Do you own apgo.my? Try Google Search Console"，表示这个网站可能还没接 Search Console。

## 首页

| | 改前 | 改后 |
|---|---|---|
| 标题 | `APGO.MY`（后台没填，Shopify 用店名） | `APGO.MY \| Car Nano Coating & Car Care Products Malaysia` |
| 描述 | 空（Google 自己抓页面文字，变成零散的区块标题） | `APGO is a professional DIY car care brand in Malaysia & Singapore: spray-on car nano coatings, car wash, glass cleaners and interior care products.` |
| 分享图片 | 没有 | 还没有（等 1200×628 的图） |

## 全部商品页（/collections/all）

| | 改前 | 改后 |
|---|---|---|
| 标题 | `Products – APGO.MY` | `All Car Care Products – Coatings, Wash & Detailing – APGO.MY` |
| 描述 | 空 | `All APGO products: DIY car nano coatings, car wash and pre-wash, interior care, restorers, microfiber tools and household cleaners. Ships to MY & SG.` |
| 页面大标题 | 没有 | `All Products` |

## 分类页

改前全部分类的 SEO 标题、SEO 描述、分类说明都是空的（12/10 改之前用 Admin API 读到的都是 null）。改前标题是"分类名 – APGO.MY"，没有描述，页面上也没有大标题。

| 分类 | 改前标题 | 改后标题 | 页面介绍 |
|---|---|---|---|
| Car Coatings | Car Coatings – APGO.MY | Car Coating Spray – DIY Nano Coating Malaysia – APGO.MY | 有 |
| Pre-Wash & Car Wash | Pre-Wash & Car Wash – APGO.MY | Car Wash Shampoo, Iron Remover & Pre-Wash – APGO.MY | 有 |
| Car Interior | Car Interior – APGO.MY | Car Interior Cleaner & Interior Coating – APGO.MY | 有 |
| Restoration | Restoration – APGO.MY | Headlight, Paint & Glass Restorer – APGO.MY | 有 |
| Cleaning & Maintenance | Cleaning & Maintenance – APGO.MY | Car Glass Cleaner, Wiper Fluid & Tyre Dressing – APGO.MY | 有 |
| Cleaning Supplies | Cleaning Supplies – APGO.MY | Microfiber Towels, Wash Mitts & Detailing Tools – APGO.MY | 有 |
| Household | Household – APGO.MY | Household Cleaners & Laundry Detergent – APGO.MY | 有 |
| Limited Time Deals | Limited Time Deals – APGO.MY | Car Care Deals & Promotions – APGO.MY | 无 |
| Best Value Picks | Best Value Picks – APGO.MY | Best Value Car Coating Bundles – APGO.MY | 无 |
| Best Sellers | Best Sellers – APGO.MY | Best-Selling Car Care Products – APGO.MY | 无 |
| Beginner's Picks | Beginner's Picks – APGO.MY | Car Coating for Beginners – Starter Picks – APGO.MY | 无 |
| New Launch | New Launch – APGO.MY | New Car Care Products – APGO.MY | 无 |

12 个分类都新增了 SEO 描述（全文见 `qa/seo-geo-copy.md`）。

## 主力商品（12 个）：新增 SEO 描述

标题不变（还是商品名）。改前 SEO 描述是空的，Google 自己截商品描述开头。

| 商品 | 改后描述 |
|---|---|
| APGO Atomic Car Nano Coating (Standard) 300ml | Easy wet-apply car nano coating: spray on a wet car after washing for gloss and water beading. 300ml coats about 8–10 sedans; lasts 2 weeks–3 months. |
| APGO Atomic Sealing Car Nano Coating (Standard) 300ml | Wet-apply car nano coating with stronger wash resistance than Atomic, so protection holds up through regular washing. 300ml coats about 8–10 sedans. |
| APGO Atomic Crystal Car Nano Coating (Standard) 300ml | Wet-apply car nano coating with stronger water repellency than Atomic: water beads and rolls off and less dust sticks. 300ml coats about 8–10 sedans. |
| APGO Atomic Glaze Car Nano Coating (Standard) 200ml | Wet-apply car nano coating for a richer, glossier finish, with stronger water beading and dust resistance than Atomic. 200ml covers several full cars. |
| APGO Aurora Car Nano Coating (Premium) 300ml | APGO's strongest wet-apply car nano coating: deep gloss, strong water beading and dust resistance. One 300ml bottle coats about 8–10 sedans. |
| APGO Titanium Car Nano Coating (Premium) 300ml | Premium dry-apply car nano coating: applied on a fully dry car for stronger bonding and longer-lasting protection than APGO's wet-apply coatings. |
| APGO Atomic Coloured Glaze Car Nano Coating (Premium) 300ml | APGO's highest-grade car nano coating: a dry-apply formula that bonds strongly to paint, deepens colour and leaves a mirror-like, ultra-slick finish. |
| APGO Car Wash Shampoo Refill Pack 300ml | pH-neutral, coating-friendly car wash shampoo in a 300ml refill pack. Gently lifts dirt, dust and road grime for regular maintenance washes. |
| APGO Car Wiper Fluid Refill Pack 300ml | Car wiper fluid in a 300ml refill pack. Keeps the windscreen clear by removing light dirt, dust and road residue, and lubricates to reduce wiper friction. |
| APGO Car Glass Cleaner 500ml | Ready-to-use car glass cleaner for inside and outside windows. Removes dust, fingerprints, light oil residue and everyday marks from automotive glass. |
| APGO Car Exterior Plastic Protectant 300ml / 500ml | Restores faded exterior plastic and rubber trim to a deeper, darker look and helps protect it. Non-greasy formula for bumpers, trim and mirror housings. |

## 活动商品（9 个）：新增 SEO 标题

页面上的商品名不变，只改 Google 和 AI 看到的标题。改前 Google 显示的就是活动名。

| 页面上的商品名（= 改前标题） | 改后 SEO 标题 |
|---|---|
| APGO 4TH ANNIVERSARY SPECIAL – TITANIUM CRYSTAL COATING BUY 1, GET 2 FREE! | Titanium Car Nano Coating Bundle (Premium) |
| APGO 4TH ANNIVERSARY SPECIAL – AURORA COATING | Aurora Car Nano Coating Bundle (Premium) |
| APGO 4th Anniversary Celebration – 💚Atomic Glaze Coating Buy 2 Get 2 FREE! | Atomic Glaze Car Nano Coating Bundle |
| APGO 4TH ANNIVERSARY SPECIAL – PREWASH BUNDLE | Car Pre-Wash Bundle |
| 4th Anniversary Laundry Detergent Promotion | Laundry Detergent 1L Value Bundle |
| ✨Mid Month Atomic Coating Promo ✨ | Atomic Car Nano Coating Promo Bundle |
| ✨Atomic Coating Starter Pack✨ | Atomic Car Nano Coating Starter Pack |
| Atomic Sealing Coating Promotion | Atomic Sealing Car Nano Coating Bundle |
| Atomic Sealing Coating Promotion (SG) | Atomic Sealing Car Nano Coating Bundle |

## 同一天稍早已上线的（没有改前截图）

- 商品结构化资料（v3、v1s-plus 模板，67e2166）：让 Google 和 AI 读得到价格、库存、品牌。改前这两个模板没有输出。
- 分类页大标题 + 介绍区（cfb1c4f、407eb58）。

## 之后怎么拍 after 的 Google 截图

Google 通常几天到几周后重新抓取。到时候再搜一次 `site:apgo.my`，和 `before/google/` 对比。接上 Search Console 后可以要求 Google 立即重新抓取首页和主要分类页，也能看到点击次数和曝光次数的变化。
