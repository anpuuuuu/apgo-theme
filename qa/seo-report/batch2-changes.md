# SEO/GEO 第二批：改动清单与原值（2026-12-24）

依《APGO.MY 搜尋優化交接方案》做。分三类，各自独立回复。主题回退不会还原店铺资料。

## 1. 主题（git 提交 b923bca）

| 档案 | 改了什么 |
|---|---|
| sections/apgo-faq.liquid | 可设 H1、简介、答案下的商品连结（卡片／列表）、预设展开、带 # 进来时对准分类 |
| templates/page.faq.json | H1「APGO Car Coating FAQ」＋简介；Product Selection 排第一；qa_pb_04、qa_ps_01、qa_8LkRDQ、qa_am_04 新文案和连结 |
| locales/en.default.json、locales/zh-TW.json | 上面四题的中英文；qa_8LkRDQ 新增翻译键（原本只有 qa_ps_02，前台读不到） |
| sections/apgo-award-recognition.liquid（新） | 金牛奖页的 H1、得奖说明、站内按钮「Shop car coatings」（12/24 用户选：不把人带去外站）、一行小字出处连主办方名单（新分页） |
| templates/page.golden-bull-award.json | 插入上面的区块；主视觉连结 `#golden-bull-promos` → `#award-recognition`；替代文字 |
| sections/apgo-about-page.liquid、templates/page.about-us.json | 时间轴可加连结；新增 2026「Golden Bull Award, Malaysia」→ 奖项页 |

回复：revert 这批提交（b923bca 起，SEO/GEO batch 2 那几个）。

## 2. Shopify 共用问答（Metaobject，改了马上在 7 个在售商品页生效）

- ID `gid://shopify/Metaobject/165358469274`，handle `how-long-can-the-coating-last`，栏位 `answer`
- 引用：17 个商品（7 个上架：Atomic Standard、Crystal、Sealing、Glaze、Aurora、Mid Month Atomic Coating Promo、Atomic Coating Starter Pack；另 10 个草稿，都是 Atomic 湿式镀膜或其套组）
- 店铺只发布英文，没有中文翻译要同步。

| | 内容 |
|---|---|
| 原值 | Our coating can typically last between 2 weeks to 2 months, depending on factors such as whether the car is parked indoors or outdoors, weather conditions, and how frequently the vehicle is used. |
| 新值 | Each application of an Atomic wet-apply coating typically lasts 2 weeks to 3 months. The actual duration depends on weather exposure, where you park and how often you wash your car. |

## 3. 页面搜索设定（global.title_tag / global.description_tag）

| 页面 | 栏位 | 原值 | 新值 |
|---|---|---|---|
| FAQ（Page 123885486234） | 标题 | 空（显示「FAQ – APGO.MY」） | Car Coating FAQ – How to Choose & Apply \| APGO.MY |
| | 描述 | 空（没有 meta description） | Compare APGO Atomic coatings, learn when to apply them and how long they last, and find answers about shipping to Malaysia and Singapore. |
| Golden bull award（Page 128298483866） | 标题 | 空（显示「Golden bull award – APGO.MY」） | Golden Bull Award 2026 Malaysia \| APGO.MY |
| | 描述 | 空 | APGO SDN BHD is a 2026 Golden Bull Award winner in Malaysia. See the official winners list and photos from the awards ceremony. |

标题含 "APGO.MY"，snippets/meta-tags.liquid 不会再加一次店名。

回复：把两页的标题、描述清空。

## 依据

- 金牛奖：主办方马来西亚 2026 名单 https://goldenbullaward.com/winners/my-hall-of-fame/malaysia-2026/ 列有「APGO SDN BHD」（12/24 核对，在 Emerging Bull 分页）。文案只写公司得奖，不写类别、名次、商品效果。
- 耐久期：7 个在售湿式镀膜的商品说明都写 2 weeks to 3 months；About Us 对照表也是。

## 发布纪录（2026-12-24，用户核准）

- 15:48（MYT）主题推 main（a36b88a..e2797f9）。线上主题 150443032730：三个 .liquid 的 md5 与提交一致，JSON 模板与语系档 07:48Z 已更新。
- 15:48 共用问答 metaobject answer 改为新值（updatedAt 2026-12-24T07:48:36Z）。
- 15:49 FAQ、Golden bull award 两页的 global.title_tag / description_tag 写入新值。
- 上线后检查（qa/seo-report/batch2-after/，MY 三种装置）：三页各一个 H1、标题与描述生效、FAQ 19 题 5 类 9 个商品连结、金牛奖主视觉连 #award-recognition、按钮连 Car Coatings 分类、出处小字新分页、About 时间轴连结；无横向溢出、无坏图。Atomic Standard 与 Aurora 商品页显示新答案、旧答案已无。SG 的 Aurora 列连到 Car Coatings 分类。
- 28 天追踪：2027-01-21 前后在 Search Console / Bing 看 /pages/faq、/pages/golden-bull-award 的曝光、点击、排名。
