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

## 第二批商品（40 个）：新增 SEO 描述（12/10 下午）

改前这 40 个商品没有 SEO 描述，Shopify 直接截商品描述开头当摘要：商品名重复一次，再接上黏在一起的 "ABOUT THE PRODUCT"（例如 "…30ml Set ABOUT THE PRODUCTAPGO Car Glass…"），有 5 个还把 "&" 显示成 `&amp;`。改后每个都是一句说明用途的英文摘要。

改前改后都是直接从线上商品页读出来的 meta description（MY 市场），完整内容在 `before/products-batch2-head.json`、`after/products-batch2-head.json`，脚本是 `qa/seo-product-heads.js`。改后 40 个都已确认和写入的文字一致。

| 商品 | 改前（Google 看到的摘要，节录） | 改后 |
|---|---|---|
| APGO Car Glass Oil Film Remover 200ml & Quartz Glass Coating 30ml Set | APGO Car Glass Oil Film Remover 200ml &amp; Quartz Glass Coating 30ml Set ABOUT THE PRODUCTAPGO Car Glass Oil … | Two-step car glass set: the oil film remover clears oil film, grease and haze from the windscreen, then the quartz glass coating helps water roll off. |
| APGO Car Microfiber Coating Cloth (30 × 30cm) 2pcs | APGO Car Microfiber Coating Cloth (30 × 30cm) ABOUT THE PRODUCTAPGO Car Microfiber Coating Cloth is a soft, hi… | Soft, high-density microfiber cloths made for applying car coating: spread wet- or dry-apply coatings evenly with less drag. Pack of 2, 30 × 30cm. |
| APGO Car Microfiber Coral Towel (30 × 40cm) | APGO Car Microfiber Coral Towel (30 × 40cm) ABOUT THE PRODUCTAPGO Car Microfiber Coral Towel is a dual-surface… | Dual-sided microfiber coral towel (30 × 40cm) for buffing after washing or coating: long pile for the car body, short pile for glass and mirrors. |
| APGO Car Microfiber Drying Towel – L (60 × 160cm) | APGO Car Microfiber Drying Towel – L (60 × 160cm) ABOUT THE PRODUCTAPGO Car Microfiber Drying Towel – L is a t… | Extra-large 60 × 160cm microfiber car drying towel: thick and highly absorbent to dry the whole car fast, gentle on paint and coatings. Good for SUVs. |
| APGO Dust Free Cloth (22x22cm) | APGO Dust Free Cloth (22 × 22cm) ABOUT THE PRODUCTAPGO Dust Free Cloth is an ultra-fine microfiber cloth desig… | Low-lint 22 × 22cm microfiber cloth with a pearl weave for dry-wiping car glass, mirrors, screens and interior surfaces with fewer streaks. |
| APGO Car Wash Glove | APGO Car Wash Glove ABOUT THE PRODUCTAPGO Car Wash Glove is a dual-sided microfiber wash glove designed for ge… | Dual-sided long-pile microfiber car wash glove: holds plenty of shampoo foam and lifts dirt off the paint with less friction. Reusable. |
| APGO Car Wash Mitt | APGO Car Wash Mitt ABOUT THE PRODUCTAPGO Car Wash Mitt is a soft microfiber wash mitt designed for gentle and … | Plush, high-density microfiber car wash mitt that holds shampoo and foam and lifts dust and road grime with less friction on the paint. Reusable. |
| APGO Hexagonal Sponge | APGO Hexagonal Sponge ABOUT THE PRODUCTAPGO Hexagonal Sponge is a compact applicator sponge designed for preci… | Hexagonal applicator sponge for glass oil film remover and car coatings: spreads product evenly without soaking it up, and gets into corners easily. |
| APGO Automotive Detailing Brush (2pcs) | APGO Automotive Detailing Brush ABOUT THE PRODUCTAPGO Automotive Detailing Brush is designed for cleaning narr… | Car detailing brushes (2pcs) with flexible bristles for cleaning dust and grime from narrow gaps and corners that towels cannot reach, inside and out. |
| APGO Car Glass Oil Film Remover 200ml | APGO Car Glass Oil Film Remover 200ml ABOUT THE PRODUCTAPGO Car Glass Oil Film Remover is a targeted glass res… | Car glass oil film remover: clears the hazy, greasy layer and road residue from windscreens and windows for clearer visibility. Preps glass for coating. |
| APGO Magnetic Clay Bar (Box) | APGO Magnetic Clay Bar (Box)ABOUT THE PRODUCTAPGO Magnetic Clay Bar is a soft synthetic-resin clay designed fo… | Synthetic clay bar for car paint decontamination: lifts embedded contaminants for a smoother surface before polishing or coating. Use with clay lubricant. |
| APGO Car Anti-Scratch Prewash Cleaner 300ml | APGO Car Anti-Scratch Prewash Cleaner 300ml ABOUT THE PRODUCTAPGO Car Anti-Scratch Pre-Wash Cleaner is a targe… | Car pre-wash cleaner that softens hardened dirt and grime before the main wash, with lubrication to reduce friction and the risk of wash scratches. |
| APGO Car Extreme Iron Remover 300ml | APGO Car Extreme Iron Remover 300ml ABOUT THE PRODUCTAPGO Car Extreme Iron Remover is a pre-wash decontaminati… | Car iron remover that dissolves iron particles, brake dust and metal residue on paint and standard rims. Pre-wash decontamination before coating. |
| APGO Wheel Cleaner 300ml | APGO Wheel Cleaner 300ml ABOUT THE PRODUCTAPGO Wheel Cleaner is a targeted pre-wash cleaner designed to remove… | Car wheel cleaner that breaks down brake dust, grease, road dirt and stubborn buildup on standard wheels for cleaner rims. Use before the main wash. |
| APGO Magnetic Clay Lubricant & Clay Bar Set 300ml | APGO Magnetic Clay Lubricant &amp; Clay Bar Set 300ml ABOUT THE PRODUCTAPGO Magnetic Clay Lubricant &amp; Clay… | Clay bar kit: magnetic clay bar plus 300ml lubricant that lets it glide over paint, removing embedded contaminants for a smoother finish before coating. |
| APGO Car Interior Cleaner 200ml | APGO Car Interior Cleaner 200ml ABOUT THE PRODUCTAPGO Car Interior Cleaner is a fast-acting cleaner designed t… | Non-greasy car interior cleaner for dirt, stains and everyday grime on plastic, rubber, leather and fabric. Leaves no sticky residue. |
| APGO Car Interior Coating 200ml | APGO Car Interior Coating 200ml ABOUT THE PRODUCTAPGO Car Interior Coating is a water-based, non-greasy protec… | Water-based, non-greasy car interior coating that nourishes and protects leather and plastic, reducing fading, whitening and dullness. Water-repellent. |
| APGO Headlight Restorer 200ml | APGO Headlight Restorer 200ml ABOUT THE PRODUCTAPGO Headlight Restorer is a targeted restoration product desig… | Headlight restorer for yellowed, hazy or oxidised headlights: removes surface oxidation and cloudiness to bring back clearer, brighter lenses. |
| APGO Gloss Tire Dressing 300ml | APGO Gloss Tire Dressing 300ml ABOUT THE PRODUCTAPGO Gloss Tire Dressing is a protective tire dressing formula… | Gloss tyre dressing for sidewalls: restores a deep, glossy finish, resists water and dust, and reduces dryness, fading and cracking. Non-greasy. |
| APGO Car Paint Restorer 200ml | APGO Car Paint Restorer 200ml ABOUT THE PRODUCTAPGO Car Paint Restorer is a targeted restoration product desig… | Car paint restorer that removes oxidation, yellowing, stubborn stains and dullness from painted surfaces to bring back brightness and shine. |
| APGO Household Water Spot Remover 300ml | APGO Household Water Spot Remover 300ml ABOUT THE PRODUCTAPGO Household Water Spot Remover is an acidic househ… | Household water spot remover for shower glass, bathroom glass and tiles: breaks down scale, mineral deposits and white water marks. |
| APGO Kitchen Cleaner 500ml | APGO Kitchen Cleaner 500ml ABOUT THE PRODUCTAPGO Kitchen Cleaner is a household degreasing cleaner designed to… | Kitchen degreaser for cooker hoods, stovetops, countertops and walls: breaks down light to heavy grease, oil residue and grime. Mild scent. |
| APGO Floor Cleaner 500ml | APGO Floor Cleaner 500ml ABOUT THE PRODUCTAPGO Floor Cleaner is a concentrated household floor cleaner designe… | Concentrated floor cleaner for tile, marble, PVC and other hard floors: removes dirt, grease and footprints, dilutes for mopping, leaves a fresh scent. |
| APGO Shoe Cleaner 300ml | APGO Shoe Cleaner 300ml ABOUT THE PRODUCTAPGO Shoe Cleaner is a mild, pH-neutral cleaning solution designed to… | Mild, pH-neutral shoe cleaner that lifts dirt, stains and yellowing from white and coloured canvas, sports, mesh and fabric shoes. |
| APGO Kitchen Cleaner Refill Pack 500ml | APGO Kitchen Cleaner Refill Pack 500ml ABOUT THE PRODUCTAPGO Kitchen Cleaner is a household degreasing cleaner… | Refill pack of APGO Kitchen Cleaner, a degreaser for cooker hoods, stovetops, countertops and walls that breaks down grease and oil residue. |
| APGO Tencel Laundry Detergent 500ml | APGO Tencel Laundry Detergent 500ml ABOUT THE PRODUCTAPGO Tencel Laundry Detergent is a gentle specialty deter… | Gentle laundry detergent for Tencel and delicate fabrics such as wool, silk and cashmere, plus quilts and pillowcases. For hand or machine wash. |
| APGO Cookware Burnt Mark Remover 500ml | APGO Cookware Burnt Mark Remover 500ml ABOUT THE PRODUCTAPGO Cookware Burnt Mark Remover is a powerful househo… | Removes stubborn burnt, blackened residue and grease from the outside bottom of stainless steel, iron and ceramic pots and pans. |
| APGO Car Wash Foam Pressure Sprayer | APGO Car Wash Foam Pressure SprayerABOUT THE PRODUCTAPGO Car Wash Foam Pressure Sprayer is a lightweight 2L ha… | 2L hand-pressure car wash foam sprayer: makes rich shampoo foam with no electricity or motor noise. Light and portable for homes, condos and car parks. |
| APGO Car Exterior Plastic Hard Coating 30ml | APGO Car Exterior Plastic Hard Coating 30ml ABOUT THE PRODUCTAPGO Car Exterior Plastic Hard Coating is a long-… | Long-lasting hard coating for unpainted exterior plastic trim: restores faded, whitened plastic to a deep, dark finish and protects against UV and weather. |
| APGO Car Bug & Tar Remover 200ml | APGO Car Bug &amp; Tar Remover 200ml ABOUT THE PRODUCTAPGO Car Bug &amp; Tar Remover is a targeted pre-wash cl… | Car bug & tar remover: fast-acting formula loosens tar, bug residue, adhesive marks and sticky contaminants before the main wash. |
| APGO Car Water Stain Remover 500ml | What exactly is a water stain?Water stain is a symptom / appearance, not the damage itself.It simply means:A v… | Car water stain remover for paint and glass: removes light to moderate water spots and mineral marks and restores a cleaner, glossier finish. |
| APGO Car All-Purpose Cleaner 500ml | APGO Car All-Purpose Cleaner 500ml ABOUT THE PRODUCTAPGO Car All-Purpose Cleaner is a versatile automotive cle… | Versatile car all-purpose cleaner for dirt, grease, grime and stubborn stains on compatible interior and exterior surfaces. For regular detailing. |
| APGO Car Wiper Fluid 2L | APGO Car Wiper Fluid 2L ABOUT THE PRODUCTAPGO Car Wiper Fluid is designed to help keep the windscreen clean an… | Car wiper fluid in a 2L tub for the windscreen washer: clears light dirt and road residue without heavy streaks and lubricates for smoother wiping. |
| APGO Car Wheel Cleaner 2L | APGO Wheel Cleaner 2L ABOUT THE PRODUCTAPGO Wheel Cleaner is a targeted pre-wash cleaner designed to remove br… | Car wheel cleaner in a 2L tub: breaks down brake dust, grease, road dirt and stubborn buildup on standard wheels. Use before the main wash. |
| APGO Laundry Detergent - 1L | APGO Laundry Detergent 1L ABOUT THE PRODUCTAPGO Laundry Detergent is a concentrated, pH-neutral laundry deterg… | Concentrated, pH-neutral laundry detergent: removes oil, sweat and dirt stains and odours, gentle on fabrics. Low-foam for front- and top-load machines. |
| APGO Car Microfiber Coating Cloth (30 × 30cm) 1pc | APGO Car Microfiber Coating Cloth (30 × 30cm) ABOUT THE PRODUCTAPGO Car Microfiber Coating Cloth is a soft, hi… | Soft, high-density microfiber cloth made for applying car coating: spreads wet- or dry-apply coatings evenly with less drag. Single 30 × 30cm cloth. |
| APGO Laundry Whitening Salt 500g | APGO Laundry Whitening Salt 500gABOUT THE PRODUCTAPGO Laundry Whitening Salt is a powerful laundry booster des… | Laundry booster that lifts sweat, oil, food and dirt stains and brightens white clothes. For cotton, linen, nylon and polyester; best in warm water. |
| APGO Mold Remover 500ml | APGO Mold Remover 500mlABOUT THE PRODUCTAPGO Mold Remover is a targeted household cleaner designed to remove m… | Cling-type mold remover for bathroom tiles, grout, sinks, shower glass edges and window frames: clears mold stains and dark spots in damp areas. |
| APGO Floor Cleaner Special Bundle | 🧼 APGO Floor Cleaner – Buy 3 Bottles &amp; Enjoy Extra Freebies! 🧼🎁 FREE GIFTS WITH YOUR PURCHASE: ✨ 1 × AP… | Bundle of APGO Floor Cleaner 500ml, a concentrated cleaner for tile, marble and PVC floors, together with APGO Shoe Cleaner for white and coloured shoes. |
| APGO Car Interior Bundle | APGO Car Interior Coating 200ml ABOUT THE PRODUCTAPGO Car Interior Coating is a water-based, non-greasy protec… | APGO Car Interior Cleaner and Interior Coating, together or separately in 200ml and 500ml: clean interior stains, then protect leather and plastic. |

标题没改（还是 "商品名 – APGO.MY"）。现在上架商品里，只剩 9 个活动商品（只有 SEO 标题）和 11.11 SG Laundry Bundle 没有 SEO 描述。
