# apgo.my 改动后的测试规则

推到 `main` 就直接上线，所以测试按「这次改动可能弄坏什么」来决定，不是每次全部测一遍。

- **每次都做**：第 0 级（推送前）＋上线后冒烟。
- **再按改动类型加做**：见下面的表。
- **修好一个 bug，就在 `regression.js` 加一项**，以后每次都会检查它有没有复发。
- 测试只用测试购物车，**不下单**；脚本会挡掉 FB/Google/TikTok 追踪和我们自己的错误监控，免得干扰广告数据和告警。

## 第 0 级：每次改代码都做

推送前：

1. `node qa/static.js`：所有 JSON 能解析、模板里每个区块都在 `block_order` 里（有一个不在，Shopify 就整个档拒收、线上停在旧版，见 2c9aa4d）、所有 JS 和 `{% javascript %}` 区块没有语法错误、`{% stylesheet %}`／`{% javascript %}` 里没写 Liquid（写了也会被整档拒收，sections/_blocks.liquid 就停在 4/17 的版本）、Liquid 档没超过大小上限。
   （`{% javascript %}` 有一个语法错误，全站各区块的脚本都会一起坏掉，所以这项比看起来重要。）
2. `shopify theme check --path . --output json`：只看这次新增的 error。

推送后：

3. 确认 Shopify 有收到这次推送：用 Admin API 查 `files { updatedAt checksumMd5 }`，和本地档案比对。
   CSS 在线上会被压缩，别用 grep 注释来判断。没收到就 revert 再 reapply，推两次。
4. 冒烟：打开改到的页面，确认没有 JS 错误、版面正常、改动真的出现了。

## 按改动类型加做

| 改动类型 | 例子 | 加做 |
|---|---|---|
| 文案、图片、设定值 | 运送天数、banner 图、FAQ | 把所有出现的地方找齐：代码 grep，加上后台资料（运费名称、metaobject、FAQ）。MY 和 SG 各看一次。 |
| 单一区块版面 | 某个 section 的 CSS | 手机和电脑各截一张图。`devices.js` 挑 2–3 种装置跑。 |
| 全站、header、跑马灯、layout | `theme.liquid`、header、`settings_data.json` | `devices.js` 跑全部 9 种装置，`regression.js` 全跑。 |
| 购物车、限购、加购逻辑 | `cart-products.liquid`、`apgo-cc-pdp-picker.js` | `regression.js` R4–R7。把绕过的路径都想一遍：Buy again、旧购物车、结帐连结、直接打 API。再用 API 塞超量的数量实测一次。 |
| 价格、折扣、PWP、市场 | AIOD 折扣、市场设定、SG 限定商品 | MY 和 SG 都走到结帐页。符合条件和不符合条件各测一次。边界也要测：刚好达到、超过、把条件商品拿掉。 |
| 结帐、付款、运费 | 付款方式、运费表 | 查每种付款方式最近的成功和失败纪录。运费表要和 `snippets/apgo-shipping-estimate.liquid` 一致。隔天再看一次订单量和监控。 |
| 追踪、埋点 | GA4、Pixel | 测试时不要挡掉那一个追踪，确认事件真的有送出。隔天确认报表里有资料。 |

## 上线方式：小改动直接推，中大型先预览

- **小改动**（文案、单一区块、一两行的 bug 修正）：直接推 `main`，做第 0 级和表里对应的项目。
- **中大型改动**（新区块、改版、改购物车或结帐逻辑、全站样式）：先推到 `staging` 预览主题，测完再并入 `main`；上线后再跑一次 `regression.js`。

### staging 预览主题

- **一次性设定（店主在后台做）**：Shopify 后台 → 线上商店 → 主题 → 新增主题 → 从 GitHub 连接 → `anpuuuuu/apgo-theme`，分支选 `staging`。
  会多出一个**未发布**的主题，顾客看不到。2026-10-09 已连好：`apgo-theme/staging`，主题 id `188964503706`。
- **每次使用**：把 `staging` 重设成「`main` ＋这次改动」，推上去，等 Shopify 同步完，再跑
  `THEME_ID=<预览主题 id> node qa/regression.js`（`devices.js` 也一样用法）。
- `staging` 只拿来测，**不要在这个主题的编辑器里改东西**，下次重设就会被盖掉。
- 预览主题的设定（`settings_data.json`、templates 的 JSON）用的是 git 里的版本。正式主题在编辑器改过但还没同步回 git 的话，预览里会看到旧内容。

## 离线安全回归

`npm --prefix qa run security` 使用实际 Liquid 片段和遥测脚本验证：输入编码、上传链接及加购图片域名校验、监控与活动事件脱敏、遗留区块清理。不会访问店铺、创建订单或加载真实顾客资料。

`.github/workflows/security.yml` 在 PR、main/staging 更新及手动运行时检查密钥（Gitleaks）、代码（Semgrep）、依赖（OSV-Scanner）及离线安全回归。工具版本、Action SHA、镜像 digest／二进制校验和固定；不继承部署凭证，也不自动修复或发布。PR 的密钥扫描检查新增提交；Semgrep 在 PR 和 main/staging 都检查完整代码，依赖扫描检查完整 lockfile。

`node qa/security.js` 也会运行 `qa/semgrep-regression.js`：检查实际视频组件的消息目标域名、测试文件读取边界和购物车请求目标，不连接网站。CI 另运行 `qa/order-limits.js`、`qa/campaign-tracking.js` 和 `qa/pdp-pwp-tracking.js`，检查最新的限购设定、活动追踪和商品页 PWP 追踪。20 条 Semgrep 告警（原有 16 条及 11/23 新增的 4 条）的逐条判断见 [semgrep-triage-20261108.md](semgrep-triage-20261108.md)；已确认的误报只在对应行标注精确规则 ID，不排除整个测试目录。

密钥扫描报告删除匹配原文后才上传。报告保留 7 天。分支保护是否强制这些检查，由仓库管理员另外配置。

自定义 APGO 遥测只保留路径及文件行号，移除 URL 查询参数、片段、敏感结账路径和自由文本错误消息，保留商品 ID 等业务指标。第三方应用自行收集的事件及历史监控数据不在此脚本控制范围内。

## 回归清单

自动（`node qa/regression.js`）：

| # | 检查 | 来源 | 什么时候删 |
|---|---|---|---|
| R1 | 手机往下滑后，跑马灯紧贴 header（首页、清仓页、All Products） | 867fa0e | — |
| R2 | 洗衣精页手机选单横排是米色底，字看得到 | 05d3a77 | — |
| R3 | iPad 768/820/1024 的 All Products 分类列不被切掉，整页不横向超出 | 05d3a77 | — |
| R7 | MY：购物车能进到结帐页（不下单） | — | — |
| R8 | SG 运送天数显示 3–5 天，没有旧的 5–7 天 | e7a68d1 | — |
| R9 | 清仓页对 SG 开放 | d5746d6 | — |
| R12 | 购物车加购条（主题设定 → APGO — Cart add-on offer 选商品）：实际 Liquid 卡片与模拟购物车 API 的交互测试，MY/SG、去除触发品、保留普通商品、限购、请求失败、计时重置与到期流光 | 2026-10-31，11-23 改成设定 | — |
| R14 | 限购只来自商品标签 apgo-max-per-order-N 和主题设定「Limits for single options」，代码里没有写死商品（本地） | 2026-11-23 | — |
| R15 | 活动追踪（`assets/apgo-campaign-tracking.js`）：banner／商品卡事件的 item_id 是 `shopify_ZZ_商品_规格`（跟 Google app 的加购、结帐一致）；点过的 banner 记在购物车属性 `apgo_promo_clicked`（最新的在最后、不重复、换购物车就重来），活动页 Add/Buy 加购成功后也记进同一个清单（12/3）；闲置超过 25 分钟后不送 `apgo_campaign_exit`（本地） | 2026-11-23 | — |
| R16 | v3 商品页：alt 标 [MY]／[SG] 的图只在该市场出现，选规格跳到对的图（Paint Restorer、Oil Film × MY/SG） | 17aee83 | — |
| R17 | v3 商品页 Variation 文字：选规格显示后台同位置的那段；中间有规格只在另一市场卖时，总表不列它 | 40f9d2d | — |
| R18 | Year End 活动页：按 banner 和商品列的 Add to cart 后，购物车属性 `apgo_promo_clicked` 记下该区块（`…_add`），MY／SG。会被 Shopify 限流（429），一次只跑这一项 | 2026-12-03 | Year End 活动页下架 |
| R19 | 商品页 PWP 卡片追踪（`assets/apgo-pdp-pwp.js`，`node qa/pdp-pwp-tracking.js`）：`apgo_pwp_view` 停 1 秒才送、每次浏览一次；`apgo_pwp_scroll_start`／`apgo_pwp_scroll_end` 只在能滑时送、各一次；`apgo_pwp_add` 带第几张卡、`shopify_ZZ_商品_规格`、结果；GA4 和 Shopify 自订事件内容一样，没有 GA4 来源字段；GA4 晚载入时会补送（本地，CI 也跑） | 2026-12-29 | — |
| R13 | 实际购物车模块及 section morph：删除首行/中间行后保留其他商品；慢速与失败请求、同规格拆行、抽屉同步、减少动态效果 | 2026-10-31 | — |

另外 `node qa/sg-checkout.js`：新加坡的清仓 Bundle 能走到结帐页（不下单），确认金额是 SGD、没有「无法配送」之类的讯息，而且看得到付款区块。新加坡的结帐转换被监控标成异常时，先跑这个。

另外 `node qa/bundle-video.js`：两个清仓 Bundle（MY、SG）商品页的影片。会检查：
- 来源依序是 HLS、720p、1080p。
- 页面载入完成前、还没捲到之前都不下载影片。
- 会自动静音播放。
- 3 秒、10 秒、一半、看完、开声音、自己按播放的事件各只送一次。
- 购物车属性 `apgo_video_watched` 记下看到最远的一步。

来源 c746541、eb9c5fa、cc71c12。改到影片追踪或 Bundle 页面时要跑。

另外 `node qa/inview-video.js`：v3 商品页 Description 区的影片（`custom.tab_description_images`）捲到画面上自动静音播放、捲走暂停、顾客按暂停后不会自己再播、播完从头开始，而且没出现在画面上之前不下载影片。来源 cb6e059、0f84326；改到 `snippets/apgo-inview-video.liquid` 时要跑。

另外 `node qa/laundry-sg.js`：洗衣精 promotion 页。MY 照旧（6+3、MY 主图）；SG 用 SG 图、没有 6+3、预设 3+1、4 包 $50.70、满 6 包不出现 Detergent PWP、满 9 包不送 Floor Cleaner；MY 满 9 包照送。来源 e80f963、3dab173；改到图片标记、bundle 选项、购物车加购分页或 AIOD 洗衣精折扣时要跑。

另外 `node qa/sale-1111.js`：11.11 活动页（`templates/page.double-11.json`，「ticket」皮肤：`snippets/apgo-event-skin.liquid` + `assets/apgo-ticket-skin.css`）。MY、SG 各用手机、iPad、电脑看：
- body 同时有 `apgo-clearance-sale-page` 和 `apgo-ticket-page` 两个 class，`apgo-ticket-skin.css` 有载入。
- 页面上没有 LOT、Clearance · Box、OLD FACTORY 这些清仓字样。
- 浅色底、倒计时有出现、商品列有出现。
- 主视觉左右两半和两个按钮的连结，在页面上找得到对应的区块；点下去不会被 header 盖住。
- 没有横向卷轴、画面上没有破图、加入购物车有效（跑完会清空购物车）。
- 截图存在 `qa/out/sale-1111/`。

11.11 页还没建在后台之前，可以把模板套在别页预览：`VIEW_ON=/pages/clearance-sale`（网址加 `?view=double-11`）。在 Git Bash 跑要加 `MSYS_NO_PATHCONV=1`，不然 `/pages/...` 会被转成 Windows 路径。改到 clearance 共用的区块（`apgo-event-linked-banner-zone`、`apgo-clearance-scroll-zone`、`apgo-event-listing-card`、`apgo-event-banner`、`apgo-event-collection-grid`、`apgo-clearance-intro`）时，这个跟清仓页（`regression.js`、`devices.js`）都要跑。

人工（脚本做不到，改到相关地方时要做）：

- **付款**：查 Fiuu（TNG/FPX）最近有没有成功的订单。10/1–10/3 曾整个停摆，修法是在 Fiuu App 按 Re-authorize。
- **运费**：后台运费一改，就要同步改 `snippets/apgo-shipping-estimate.liquid`。
- **掉图**：多个商品共用同一个图档时，删其中一个的图会让其他商品一起掉图。
- **Shopify 漏收推送**：见第 0 级第 3 步。

## 怎么跑

```bash
cd qa
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install   # 第一次
node static.js                                   # 第 0 级
node regression.js                               # 全部回归，或 node regression.js R5 R6
node devices.js                                  # 9 种装置，或 node devices.js iphone15-safari desktop-chrome
THEME_ID=188964503706 node regression.js         # 对 staging 预览主题跑
```

- 截图和结果在 `qa/out/`（不进 git）。
- `playwright` 固定在 1.62.0，对应这台电脑已经装好的 Chromium 和 WebKit（iPhone、iPad 用的 Safari 就是 WebKit）。升级 playwright 要一起装对应的浏览器。
- `qa/` 在 `.shopifyignore` 里，不会被同步到 Shopify 主题。

## 测不到的（回报时要写出来）

- 真机行为：iOS 的捲动、键盘、安全区域。FB/IG 内建浏览器只是换 UA 模拟，不是真的 app。
- Firefox（没装）。
- 付款：不下单，所以付款流程没有实测。
- 好不好看：脚本只抓得到坏掉，抓不到难看，截图还是要人看。

## 回报格式

每次改动后回报三件事：

1. 等级（小／中／大）和属于哪几类改动。
2. 跑了哪些测试，结果如何。
3. 没测到的部分（例如：付款没实测、只用模拟器、没测 Firefox）。
