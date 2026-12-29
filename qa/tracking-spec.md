# APGO 埋点规范（GA4、Meta Pixel、Shopify 事件）

2026-12-29 定。之后新增或修改任何追踪，都照这份做；改了什么写进最后的「事件清单」和「改动纪录」。

依据：Google 官方的 [事件命名规则](https://support.google.com/analytics/answer/13316687)、[事件收集上限](https://support.google.com/analytics/answer/9267744)、[资料保留](https://support.google.com/analytics/answer/7667196)、[修改与建立事件](https://support.google.com/analytics/answer/10085872)，加上这个主题已经踩过的坑（2026-12-28 来源被盖掉、主机名称空白）。

## 1. 谁送什么（不重复计算）

| 类型 | 谁负责 | 主题要不要送 |
|---|---|---|
| 购物事件：浏览商品、加购、移除、看购物车、结帐各步、购买 | Shopify 的 Google & YouTube app（GA4）、Facebook & Instagram app（Meta） | **不送**。主题另外送会重复算 |
| 页面浏览、捲动、外部连结、表单 | GA4 自动收集（加强型评估） | 不送 |
| 页面内的行为：banner 曝光／点击、商品列、轮播滑动、影片、PWP 卡片 | 主题 | 送 GA4 ＋ Shopify 自订事件 |
| 订单要连得到的资讯（从哪个 banner、看过哪支影片、哪个 PWP 入口） | 主题写进购物车属性或购物车行属性 | 写进订单，不靠 GA4 |
| Meta、TikTok | 只收标准购物事件 | 主题不直接呼叫 `fbq` / `ttq`。要用某个行为建广告受众时，先登记在清单再加 |

算订单、业绩、PWP 带了多少钱，以 Shopify 订单为准（订单属性、行属性、订单本身的来源）。GA4 拿来看行为和漏斗。

## 2. 命名

**事件名**
- GA4 有推荐事件就用推荐的：`view_item_list`、`select_item`、`view_promotion`、`select_promotion`。不要另取同义的名字。
- 自订事件一律 `apgo_<区块>_<动作>`，例如 `apgo_pwp_add`、`apgo_carousel_start`。
- 只用小写英文字母、数字、底线；字母开头；**40 字元以内**。大小写不同就是不同事件（`apgo_x` ≠ `Apgo_X`）。
- 上线后的事件**不改名**。改名之后 GA4 会把它当成新事件，旧数据接不起来（GA4 的「修改事件」也只对之后的数据有效）。真的要改时，新旧一起送一段时间，并在清单上写日期。

**参数名**
- 小写加底线，40 字元以内；每个事件最多 25 个参数。
- 同一个意思全站用同一个名字：`section_id`、`section_name`、`product_id`、`product_handle`、`item_id`、`item_name`、`card_position`、`market`、`result`。新参数先看清单上有没有现成的。
- 参数值 100 字元以内（超过会被截断或丢掉）。

## 3. 禁用的名称

送进 GA4 的参数**不能**用下面这些名字。主题的写法是：Shopify 自订事件保留原名，送 GA4 的那份改成 `apgo_` 开头（见 `assets/apgo-campaign-tracking.js` 的 `GA_TRAFFIC_KEYS`）。

| 名称 | 原因 |
|---|---|
| `source`、`medium`、`campaign`、`term`、`content`、`campaign_id`，以及 `campaign_` 开头的 | GA4 会把它当成访客来源，盖掉真正的广告来源（2026-12-28 查到：首页事件把约 4,100 次访问变成 homepage / (not set)） |
| `page_location`、`page_referrer`、`page_title` | GA4 用它们算主机名称、页面和来源。主题只送路径的话，这些事件的主机名称会变成空白（2026-12-29 查到：活动页、首页事件 12 月约 11.3 万笔主机名称空白，当天修好）。让 gtag 自己带；送 GA4 时 `apgo-campaign-tracking.js` 的 `GA_PAGE_KEYS` 会拿掉，来源页路径改名 `apgo_referrer_path` |
| `currency`、`value`、`transaction_id`、`items` | 只给推荐的购物或推广事件用，自订事件不要用 |
| `cid`、`uid`、`user_id`、`session_id`、`sid`、`gclid`、`dclid`、`customer_id` 等 | Google 保留的参数名 |
| `_`、`ga_`、`google_`、`firebase_`、`gtag.` 开头 | Google 保留的前缀 |
| 事件名 `page_view`、`session_start`、`first_visit`、`user_engagement`、`scroll`、`click`、`file_download`、`form_start`、`form_submit`、`video_start`、`video_progress`、`view_complete`、`view_search_results`、`error` | GA4 保留的事件名。影片事件因此用 `apgo_video_*` |

## 4. 参数值

- 商品 `item_id` 一律用 Google app 的格式 `shopify_ZZ_<商品 id>_<规格 id>`，才对得上 GA4 的加购和购买。
- 第几个位置用数字，从 1 开始（`card_position`、`slide_position`）。
- 结果类用固定几个英文值，例如 `result`: `added` / `limit` / `locked` / `error`。
- 市场：`market` = `MY` / `SG`。
- 不送价格、折扣、活动话术等会变的文字；需要时送 id，文字到报表再对。

## 5. 不送个人资料

- 不送 email、电话、姓名、地址、订单号、购物车 token、客户 id，也不送网址上的查询参数。
- 所有主题事件都先经过 `window.apgoTelemetryPrivacy.payload()`（`snippets/apgo-telemetry-privacy.liquid`）。它会拿掉这些栏位，网址只留路径。
- 购物车行属性要藏起来的，名字用底线开头（例如 `_apgo_pwp_max`）。

## 6. 什么时候送

- 曝光类（看到区块、看到 banner、看到 PWP 区）：每次浏览只送一次；要真的看到才算（一半以上在画面上，停 1 秒）。
- 点击类：每按一次送一次，带结果（成功、已到上限、失败）。
- 进度类（停留秒数、影片 3 秒／10 秒／一半／看完、滑到底）：每一档各送一次，来回不重复。
- 只有能做到的时候才送：例如卡片没超出画面就不会有「开始滑」。

## 7. 写法

- 一个事件同时送 GA4（`gtag('event', …)`）和 Shopify 自订事件（`Shopify.analytics.publish`），两边内容一样。
- GA4 可能比主题程式晚载入：先排队，最多等 10 秒（跟 `apgo-campaign-tracking.js`、`apgo-pdp-pwp.js` 一样）。
- 功能开关用商品标签、主题设定或 metafield，不在程式里写死商品（同 `reference_theme_feature_switches`）。
- 事件说明写在送出事件那个档案的开头注解里，并更新下面的清单。

## 8. 测试和上线

1. 离线测试：在 `qa/` 写一支，检查事件名、参数、只送一次、没有禁用名称（例：`qa/campaign-tracking.js`、`qa/pdp-pwp-tracking.js`），并加进 `.github/workflows/security.yml`。
2. 预览主题上抓真实送出的 GA4 请求（`/g/collect`），核对事件名和参数、主机名称不是空白。
3. 上线后在 GA4「即时」看事件有进来；隔天看数字合不合理（例如曝光 ≥ 点击）。

## 9. GA4 后台

- 要在报表里拆开看的参数，要在「管理 → 自订定义」注册成自订维度（标准版事件范围上限 50 个）。注册前收到的数据不会补进报表，所以上线当天就注册。
- `item_id`、`item_name`、`promotion_id` 这类是 GA4 的商品／推广栏位名，不能拿来注册自订维度；要看是哪张卡、哪个商品，用 `card_position`、`product_handle`，或直接看 GA4 的商品报表。
- 目前建议注册的事件范围自订维度：`apgo_campaign_id`、`section_id`、`product_handle`、`card_position`、`result`、`input_method`、`cards_visible`（数字可改注册成自订指标）。
- 资料保留调成 14 个月（「管理 → 资料设定 → 资料保留」）。只影响「探索」和漏斗报表，标准报表不受影响；调长对还留着的数据也有效，调短会删掉超过的部分。
- 要当成转换的事件，在「关键事件」标记。

## 10. 广告网址的 UTM

- 全部小写，用底线不用空格。
- `utm_source`：平台名，`facebook`、`instagram`、`google`、`tiktok`、`whatsapp`、`email`、`xiaohongshu` 等，同一平台只用一种写法。
- `utm_medium`：付费社群 `paid_social`，搜寻广告 `cpc`，免费贴文 `social`，电子报 `email`，合作夥伴 `referral`。这样 GA4 的预设管道分组才分得对。
- `utm_campaign`：活动代号，例如 `4th_anniversary`、`year_end_2026`；同一个活动所有广告用同一个。
- `utm_content`：素材或广告名称，用来分辨同一个活动里的不同广告。
- 网站自己的 banner、选单连结**不要**加 UTM（会把访客的真正来源洗掉）。站内点击用上面的事件追踪。

## 11. 事件清单

### 主题送的

| 事件（GA4 看到的名字） | 送出的档案 | 什么时候 | 主要参数 | 开始日期 |
|---|---|---|---|---|
| `apgo_homepage_campaign_view` / `apgo_homepage_campaign_click` | `assets/apgo-campaign-tracking.js` | 首页 banner 看到／点击 | `apgo_campaign_id=homepage`、`promotion_id`、`slide_position` | 2026-11 |
| `view_item_list` / `select_item` | 同上 | 首页、活动页商品列看到／点击 | `item_list_id`、`items[].item_id` | 2026-11 |
| `apgo_home_card_cta_click`、`apgo_home_category_click` | 同上 | 首页商品卡按钮、分类 | `cta_type`、`section_id` | 2026-11 |
| `apgo_campaign_view` | 同上 | 活动页打开 | `apgo_campaign_id`、`apgo_source`（从哪进来）、`apgo_referrer_path`（2026-12-29 起） | 2026-11 |
| `apgo_campaign_3s` / `10s` / `30s` / `60s` | 同上 | 活动页停留到该秒数 | `apgo_campaign_id` | 2026-11 |
| `apgo_campaign_section_view` | 同上 | 活动页区块看到 | `section_id`、`section_name`、`section_position` | 2026-11 |
| `view_promotion` / `select_promotion` | 同上 | 活动页、首页 banner 看到／点击 | `promotion_id`、`creative_slot`、`items[].item_id` | 2026-11 |
| `apgo_carousel_start` / `progress` / `complete` / `arrow_click` | 同上 | 活动页商品列开始滑、滑到一半、滑到底、按箭头 | `section_id`、`progress` | 2026-11 |
| `apgo_campaign_cta_click` | 同上 | 活动页按钮 | `section_id`、`destination_path` | 2026-11 |
| `apgo_campaign_exit` | 同上 | 离开活动页（闲置超过 25 分钟不送） | `apgo_campaign_id`、停留时间 | 2026-11 |
| `apgo_cart_error` | 同上 | 活动页加购失败 | 错误类型 | 2026-11 |
| `apgo_video_view`（=看了 3 秒）/ `apgo_video_10s` / `apgo_video_half` / `apgo_video_complete` | `snippets/apgo-inview-video.liquid` | 商品页 Description 影片播到该进度 | `video_id`、`product_id`、`product_handle`、`country` | 2026-10-14 |
| `apgo_video_play_click`、`apgo_video_sound_on`、`apgo_video_fullscreen` | 同上 | 顾客自己按播放、开声音、全萤幕 | 同上 | 2026-10-14 |
| `apgo_pwp_view` | `assets/apgo-pdp-pwp.js` | 商品页 PWP 区一半以上在画面上 1 秒 | `section_id=pdp_pwp`、`product_id`、`product_handle`、`market`、`cards_total`、`cards_visible` | 2026-12-29 |
| `apgo_pwp_scroll_start` / `apgo_pwp_scroll_end` | 同上 | PWP 卡片开始横向滑、最后一张露出大半 | 同上＋`input_method`（swipe／drag／wheel／keyboard） | 2026-12-29 |
| `apgo_pwp_add` | 同上 | 按 + Add | 同上＋`card_position`、`item_id`、`item_name`、`result` | 2026-12-29 |

`apgo_video_view` 实际意思是「看了 3 秒」。名字不精确，但改名会断掉 10/14 以来的数据，所以不改，在这里注明。

### 写进订单的（Shopify 订单上查）

| 名称 | 在哪 | 内容 |
|---|---|---|
| `apgo_promo_clicked` | 订单属性 | 点过的 banner、活动页 Add/Buy（最新的在最后） |
| `apgo_video_watched` | 订单属性 | 每个商品影片看到最远的一步 |
| `_apgo_pwp_max` | 购物车行属性 | 从商品页 PWP 卡片加的（也用来限购） |
| `_apgo_offer_image` / `_apgo_offer_image_sg` | 购物车行属性 | 有 PWP 图；只有这个、没有 `_apgo_pwp_max` ＝ 从购物车页 PWP 卡片加的 |

### Shopify app 和 GA4 自动送的（主题不碰）

`page_view`、`session_start`、`first_visit`、`user_engagement`、`scroll`、`click`、`form_start`、`form_submit`、`search`、`view_search_results`、`view_item`、`view_item_list`（分类页）、`add_to_cart`、`remove_from_cart`、`view_cart`、`begin_checkout`、`add_shipping_info`、`add_payment_info`、`purchase`。Meta 的标准事件由 Facebook & Instagram app 送。

## 12. 改动纪录

| 日期 | 改了什么 | 影响旧数据吗 |
|---|---|---|
| 2026-12-28 | 送 GA4 的 `source`、`campaign_id` 等改成 `apgo_source`、`apgo_campaign_id`（main 7f84a03、1031833） | 事件名没变，次数照接。之前那些访问的来源已被盖成 homepage / (not set)，GA4 里改不回来 |
| 2026-12-29 | 新增 `apgo_pwp_view`、`apgo_pwp_scroll_start`、`apgo_pwp_scroll_end`、`apgo_pwp_add` | 新事件，从这天开始有数据 |
| 2026-12-29 | 首页、活动页事件送 GA4 时不再带 `page_location`／`page_referrer`／`page_title`（gtag 自己带完整网址）；来源页路径改名 `apgo_referrer_path` | 事件名、次数照接。这天以前这些事件的主机名称是空白，看页面要用 page path，不要用主机名称筛选 |
| 2026-12-29 | 删掉 Footer 的 `social_click`（旧写法、设定没开、从来没送出过）和它的两个设定 | 没有旧数据 |
