(function () {
  'use strict';
  var form = document.querySelector('.apgo-cc-pdp__form');
  if (!form) return;

  var dataEl = document.querySelector('[data-apgo-cc-variants]');
  var variants = [];
  try { variants = JSON.parse((dataEl && dataEl.textContent) || '[]'); } catch (e) {}

  /* Each variant's position in the product editor { id: 1-based }.
     `variants` leaves out variants not sold in this market, so its indexes
     can differ from the editor order the Variation text is written in.
     Liquid has no such position; /products/<handle>.json does, and is read
     by loadVariantPositions() below only when it can matter. */
  var variantPos = {};

  /* Server-emitted inventory map { variant_id: qty | null }.
     Used to enrich the variants array with inventory_quantity (which
     Shopify strips from the public variants JSON for privacy). */
  var invEl = document.querySelector('[data-apgo-cc-inventory]');
  var inventoryMap = {};
  try { inventoryMap = JSON.parse((invEl && invEl.textContent) || '{}'); } catch (e) {}
  /* Merge inventory into the variants array so curV.inventory_quantity
     works downstream without callers needing to know about the map. */
  variants.forEach(function (vv) {
    var key = String(vv.id);
    if (Object.prototype.hasOwnProperty.call(inventoryMap, key)) {
      vv.inventory_quantity = inventoryMap[key];
    }
  });
  var APGO_LOW_STOCK_THRESHOLD = 10;

  var idInput   = form.querySelector('[data-apgo-cc-variant-id]');
  var priceEl   = document.querySelector('[data-apgo-cc-price]');
  var compareEl = document.querySelector('[data-apgo-cc-compare]');
  var saveEl    = document.querySelector('[data-apgo-cc-save]');
  var addBtn    = form.querySelector('[data-apgo-cc-add]');
  var buyBtn    = form.querySelector('[data-apgo-cc-buy-now]');
  var ctaRow     = addBtn ? addBtn.closest('.apgo-cc-pdp__cta-row') : null;
  var soldOutBtn = ctaRow ? ctaRow.querySelector('[data-apgo-cc-sold-out]') : null;
  if (ctaRow && !soldOutBtn) {
    soldOutBtn = document.createElement('button');
    soldOutBtn.type = 'button';
    soldOutBtn.className = 'apgo-cc-pdp__cta apgo-cc-pdp__cta--out';
    soldOutBtn.setAttribute('data-apgo-cc-sold-out', '');
    soldOutBtn.textContent = 'Sold out';
    soldOutBtn.disabled = true;
    soldOutBtn.hidden = true;
    soldOutBtn.style.gridColumn = '1 / -1';
    soldOutBtn.style.width = '100%';
    ctaRow.appendChild(soldOutBtn);
  }
  var buybarActions = document.querySelector('.apgo-cc-buybar__actions');
  var buybarAddBtn = document.querySelector('[data-apgo-cc-buybar-add]');
  var buybarBuyBtn = document.querySelector('[data-apgo-cc-buybar-checkout]');
  var buybarSoldOutBtn = document.querySelector('[data-apgo-cc-buybar-sold-out]');
  var qtyInput  = form.querySelector('[data-apgo-cc-qty-input]');
  var cartRequestInFlight = false;

  /* ── 🎁 Free gift picker ────────────────────────────────────────────
     On the gated product the section renders one or two
     [data-apgo-cc-gift-picker] blocks (desktop buy-column + mobile confirm
     modal). The customer must pick exactly `giftRequired` gifts; the chosen
     variant ids are injected into the /cart/add.js items[] array (each with
     a hidden line-item property so the theme can identify them; AIOD prices
     them to $0). Selection state is shared across both picker instances. */
  /* Only THIS page's own pickers (desktop buy-column + confirm modal).
     The cart follow-up modal (apgo-cart-gift-modal) and the GBA banner
     modal render the same snippet globally/elsewhere — picking those up
     here would make every v3 PDP think it requires gift selection and
     silently block Add to cart. */
  var giftPickers = Array.prototype.slice.call(
    document.querySelectorAll('[data-apgo-cc-gift-picker]')
  ).filter(function (p) {
    return !p.closest('[data-apgo-cart-gift-modal]') &&
           !p.closest('[data-apgo-event-gift-modal]');
  });
  var giftPickerActive = giftPickers.length > 0;

  /* Per-order limit per option (snippets/apgo-max-per-order.liquid, e.g.
     Pocket-Friendly Deals: 3), printed on the buy bar, plus "id:limit" pairs
     for options whose own limit differs (its RM1 wiper fluid: 1). Checked
     against the cart before every add; the quantity steppers stop there
     too. syncQtyLimit (from refreshVariant) follows the chosen option. */
  var maxPerOrderEl = document.querySelector('[data-apgo-cc-buybar][data-apgo-cc-max-per-order]');
  var maxPerOrder = maxPerOrderEl ? parseInt(maxPerOrderEl.getAttribute('data-apgo-cc-max-per-order'), 10) || 0 : 0;
  var maxPerVariantEl = document.querySelector('[data-apgo-cc-buybar][data-apgo-cc-max-per-variant]');
  var maxPerVariant = {};
  if (maxPerVariantEl) {
    maxPerVariantEl.getAttribute('data-apgo-cc-max-per-variant').split(',').forEach(function (pair) {
      var parts = pair.split(':');
      if (parts.length === 2) maxPerVariant[parts[0]] = parseInt(parts[1], 10) || 0;
    });
  }
  function maxFor(variantId) {
    var key = String(variantId || '');
    return Object.prototype.hasOwnProperty.call(maxPerVariant, key) ? maxPerVariant[key] : maxPerOrder;
  }
  var qtyInputMax = qtyInput ? qtyInput.getAttribute('max') : null;
  var optionCountEl = form.querySelector('.apgo-cc-pdp__option-count');
  var optionCountText = optionCountEl ? optionCountEl.textContent : '';
  function syncQtyLimit(v) {
    if (!maxPerOrder && !maxPerVariantEl) return;
    var max = maxFor(v && v.id);
    if (qtyInput) {
      if (max) qtyInput.max = max;
      else if (qtyInputMax === null) qtyInput.removeAttribute('max');
      else qtyInput.max = qtyInputMax;
      if (max && (parseInt(qtyInput.value, 10) || 1) > max) qtyInput.value = max;
    }
    if (max && confirmQtyInput && (parseInt(confirmQtyInput.value, 10) || 1) > max) confirmQtyInput.value = max;
    /* Say so up front: "(27 types)" -> "(27 types · max 3 per item)", or
       "· max 2 for this item" while an option with its own limit is chosen. */
    if (optionCountEl) {
      var note = !max ? '' : (max === maxPerOrder ? ' · max ' + max + ' per item' : ' · max ' + max + ' for this item');
      optionCountEl.textContent = optionCountText.replace(/\)\s*$/, note + ')');
    }
  }
  var giftRequired = 2;
  var giftProperty = '_gift_pick';
  if (giftPickerActive) {
    giftRequired = parseInt(giftPickers[0].getAttribute('data-gift-count'), 10) || 2;
    giftProperty = giftPickers[0].getAttribute('data-gift-property') || '_gift_pick';
  }
  /* Quantities per gift variant: { variantId: qty }. The same gift may be
     taken more than once (2× the same cleaner is valid), so this is a map,
     not a list of picks. Total = sum of quantities. */
  var giftQty = {};

  function giftTotal() {
    var n = 0;
    for (var k in giftQty) { if (Object.prototype.hasOwnProperty.call(giftQty, k)) n += giftQty[k]; }
    return n;
  }
  function giftReady() { return giftPickerActive && giftTotal() === giftRequired; }
  function giftItems() {
    var items = [];
    for (var id in giftQty) {
      if (!Object.prototype.hasOwnProperty.call(giftQty, id)) continue;
      if (giftQty[id] < 1) continue;
      var props = {};
      props[giftProperty] = 'true';
      items.push({ id: parseInt(id, 10), quantity: giftQty[id], properties: props });
    }
    return items;
  }
  function renderGiftPickers() {
    var total = giftTotal();
    var atMax = total >= giftRequired;
    giftPickers.forEach(function (picker) {
      var opts = picker.querySelectorAll('[data-apgo-cc-gift-option]');
      Array.prototype.forEach.call(opts, function (card) {
        var id = card.getAttribute('data-gift-variant');
        var soldout = card.classList.contains('is-soldout');
        var qty = giftQty[id] || 0;
        card.classList.toggle('is-selected', qty > 0);
        var valueEl = card.querySelector('[data-apgo-cc-gift-qty-value]');
        if (valueEl) valueEl.textContent = String(qty);
        var minus = card.querySelector('[data-apgo-cc-gift-step="down"]');
        var plus = card.querySelector('[data-apgo-cc-gift-step="up"]');
        if (minus) minus.disabled = soldout || qty < 1;
        if (plus) plus.disabled = soldout || atMax;
      });
      var counter = picker.querySelector('[data-apgo-cc-gift-counter]');
      if (counter) counter.textContent = total + '/' + giftRequired;
      picker.classList.toggle('is-complete', total === giftRequired);
      if (total === giftRequired) {
        var hint = picker.querySelector('[data-apgo-cc-gift-hint]');
        if (hint) hint.hidden = true;
      }
    });
  }
  function flashGiftHint() {
    giftPickers.forEach(function (picker) {
      if (picker.offsetParent === null) return; // only nudge the visible picker(s)
      var hint = picker.querySelector('[data-apgo-cc-gift-hint]');
      if (hint) hint.hidden = false;
      picker.classList.remove('is-nudge');
      void picker.offsetWidth; // restart animation
      picker.classList.add('is-nudge');
      try { picker.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    });
  }
  if (giftPickerActive) {
    giftPickers.forEach(function (picker) {
      picker.addEventListener('click', function (e) {
        var step = e.target.closest('[data-apgo-cc-gift-step]');
        if (!step || step.disabled) return;
        var card = step.closest('[data-apgo-cc-gift-option]');
        if (!card || card.classList.contains('is-soldout')) return;
        var id = card.getAttribute('data-gift-variant');
        if (!id) return;
        var dir = step.getAttribute('data-apgo-cc-gift-step');
        var qty = giftQty[id] || 0;
        if (dir === 'up') {
          if (giftTotal() >= giftRequired) return;
          giftQty[id] = qty + 1;
        } else {
          if (qty <= 1) delete giftQty[id];
          else giftQty[id] = qty - 1;
        }
        renderGiftPickers();
      });
    });
    renderGiftPickers();
  }

  /* Market-aware money formatter: read currency code from .apgo-product-section[data-apgo-currency]
     (Shopify sets this from {{ cart.currency.iso_code }}), then format via Intl.NumberFormat.
     Falls back to TWD only if both the data attribute and Shopify global are unavailable. */
  function getActiveCurrency() {
    var sec = document.querySelector('[data-apgo-currency]');
    if (sec && sec.dataset.apgoCurrency) return sec.dataset.apgoCurrency;
    if (window.Shopify && window.Shopify.currency && window.Shopify.currency.active) {
      return window.Shopify.currency.active;
    }
    return 'TWD';
  }

  /* The section also carries data-apgo-money-sample: 123456789 cents run through
     Liquid's `money` filter with the " MYR" suffix stripped, the same way
     snippets/price.liquid prints prices elsewhere ("RM1,234,567.89" on MY).
     Prices re-rendered here copy its prefix, separators and decimals, so they
     read like every other price in the store. Intl followed the shopper's
     phone locale instead and printed "MYR 99.00" on English and Chinese phones. */
  var moneyPattern;
  function getMoneyPattern() {
    if (moneyPattern !== undefined) return moneyPattern;
    moneyPattern = null;
    var sec = document.querySelector('[data-apgo-money-sample]');
    var sample = sec && sec.getAttribute('data-apgo-money-sample');
    var num = sample && sample.match(/\d[\d.,'\s ]*\d/);
    if (!num) return moneyPattern;
    var dec = num[0].match(/([.,])(\d\d)$/);
    var intPart = dec ? num[0].slice(0, -3) : num[0];
    moneyPattern = {
      currency: sec.dataset.apgoCurrency,
      prefix: sample.slice(0, num.index),
      suffix: sample.slice(num.index + num[0].length),
      decimals: dec ? 2 : 0,
      decimalSep: dec ? dec[1] : '',
      groupSep: (intPart.match(/[^\d]/) || [''])[0]
    };
    return moneyPattern;
  }

  function fmtMoney(cents, currency) {
    var ccy = currency || getActiveCurrency();
    var p = getMoneyPattern();
    if (p && ccy === p.currency) {
      var fixed = (Number(cents) / 100).toFixed(p.decimals).split('.');
      return p.prefix + fixed[0].replace(/\B(?=(\d{3})+(?!\d))/g, p.groupSep) +
        (p.decimals ? p.decimalSep + fixed[1] : '') + p.suffix;
    }
    var noDecimal = ccy === 'TWD' || ccy === 'JPY' || ccy === 'KRW' || ccy === 'VND';
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: ccy,
        minimumFractionDigits: noDecimal ? 0 : 2,
        maximumFractionDigits: noDecimal ? 0 : 2
      }).format(Number(cents) / 100);
    } catch (e) {
      return ccy + ' ' + (Number(cents) / 100).toFixed(noDecimal ? 0 : 2);
    }
  }
  /* The section's inline variant-modal script formats its total with this too. */
  window.apgoFormatMoney = fmtMoney;

  /*
    Usual price for the Car Interior Set, hardcoded per variant.

    The same set is sold from two product pages, so both variant IDs map to
    the same figure: what the two bottles cost bought separately.

      Coating RM35.00 + Cleaner RM29.00 = RM64.00

    Deliberately NOT compare_at_price, which on these two reads RM68.00 —
    above the sum, so it would claim a bigger saving than the products
    support.

    MY only. Singapore is intentionally absent: with no SGD figure here,
    syncUsualPrice() shows nothing there rather than guessing a conversion.

    THESE GO STALE SILENTLY. Both bottles were RM33 / RM27 earlier the same
    day this was written and the total moved RM60 -> RM64 with no visible
    symptom on the page. Re-check the two bottle prices whenever either
    product is repriced.
  */
  var APGO_USUAL_PRICE = {
    '47521770668186': { MYR: 6400 }, /* Car Interior Set - Coating page */
    '47521785118874': { MYR: 6400 }  /* Car Interior Set - Cleaner page */
  };

  /* Drives the inline PDP block and the confirm modal from one number, so
     desktop and mobile can never disagree. Elements are looked up per call
     rather than cached, because this runs from refreshVariant() which is
     defined long before the modal element vars are assigned. */
  function syncUsualPrice(v) {
    var usual = v && APGO_USUAL_PRICE[String(v.id)];
    var ccy = getActiveCurrency();
    var cents = usual ? usual[ccy] : null;
    /* Only ever a real saving, and only in a market we have a figure for —
       an unlisted currency shows nothing rather than a wrong denomination. */
    var show = !!(cents && v && cents > v.price);
    [
      ['[data-apgo-cc-inline-usual]',  '[data-apgo-cc-inline-usual-val]'],
      ['[data-apgo-cc-confirm-usual]', '[data-apgo-cc-confirm-usual-val]']
    ].forEach(function (pair) {
      var wrap = document.querySelector(pair[0]);
      if (!wrap) return;
      if (show) {
        var val = document.querySelector(pair[1]);
        if (val) val.textContent = fmtMoney(cents, ccy);
      }
      wrap.hidden = !show;
    });
  }

  /* "Free shipping" line under the price while a free-shipping variant is
     selected. The list (",id,id,") is window.APGO_FREE_SHIP_VARIANTS from
     layout/theme.liquid, kept in snippets/apgo-free-ship-variants; the real
     free shipping comes from AIOD at checkout. The element is made here so
     sections/apgo_product_page_v3.liquid (at its size limit) stays as is. */
  function syncFreeShip(v) {
    var card = document.querySelector('.apgo-cc-pdp__price-card');
    if (!card) return;
    var list = window.APGO_FREE_SHIP_VARIANTS || '';
    var on = !!(v && list.indexOf(',' + v.id + ',') !== -1);
    var el = card.querySelector('[data-apgo-cc-free-ship]');
    if (!el) {
      if (!on) return;
      el = document.createElement('div');
      el.setAttribute('data-apgo-cc-free-ship', '');
      el.className = 'apgo-cc-pdp__free-ship';
      el.style.cssText = 'margin-top:8px;color:#6fe3a0;font-size:14px;font-weight:800;line-height:1.3;';
      el.textContent = '🚚 Free shipping';
      card.appendChild(el);
    }
    el.hidden = !on;
  }

  function currentOptionValues() {
    var out = [];
    form.querySelectorAll('[data-apgo-cc-option-group]').forEach(function (g) {
      var checked = g.querySelector('input[type="radio"]:checked');
      out.push(checked ? checked.value : null);
    });
    return out;
  }

  function findVariant(opts) {
    for (var i = 0; i < variants.length; i++) {
      var v = variants[i];
      if (!v.options) continue;
      var match = true;
      for (var j = 0; j < opts.length; j++) {
        if (v.options[j] !== opts[j]) { match = false; break; }
      }
      if (match) return v;
    }
    return null;
  }

  function getCurrentVariant() {
    var matched = findVariant(currentOptionValues());
    if (matched) return matched;

    var selectedId = idInput ? parseInt(idInput.value, 10) : 0;
    if (selectedId) {
      for (var i = 0; i < variants.length; i++) {
        if (parseInt(variants[i].id, 10) === selectedId) return variants[i];
      }
    }

    return variants.length ? variants[0] : null;
  }

  /*
    Shopify may report available=true when "Continue selling when out of
    stock" is enabled. For this v3 PDP, an inventory-tracked variant at zero
    must still behave as sold out so the stock label and purchase actions
    cannot disagree.
  */
  function isVariantSoldOut(v) {
    if (!v || !v.available) return true;
    return typeof v.inventory_quantity === 'number' && v.inventory_quantity <= 0;
  }

  window.apgoCcIsCurrentVariantSoldOut = function () {
    return isVariantSoldOut(getCurrentVariant());
  };

  function syncPurchaseActions(v) {
    var soldOut = isVariantSoldOut(v);

    if (ctaRow) ctaRow.style.gridTemplateColumns = soldOut ? '1fr' : '';
    if (addBtn) {
      addBtn.hidden = soldOut;
      addBtn.disabled = soldOut;
    }
    if (buyBtn) {
      buyBtn.hidden = soldOut;
      buyBtn.disabled = soldOut;
    }
    if (soldOutBtn) soldOutBtn.hidden = !soldOut;

    if (buybarActions) buybarActions.classList.toggle('apgo-cc-buybar__actions--out', soldOut);
    if (buybarAddBtn) {
      buybarAddBtn.hidden = soldOut;
      buybarAddBtn.disabled = soldOut;
    }
    if (buybarBuyBtn) {
      buybarBuyBtn.hidden = soldOut;
      buybarBuyBtn.disabled = soldOut;
    }
    if (buybarSoldOutBtn) buybarSoldOutBtn.hidden = !soldOut;
  }

  function syncChipsActive() {
    form.querySelectorAll('[data-apgo-cc-option-group]').forEach(function (g) {
      var checked = g.querySelector('input[type="radio"]:checked');
      g.querySelectorAll('.apgo-cc-pdp__chip').forEach(function (chip) {
        var input = chip.querySelector('input[type="radio"]');
        chip.classList.toggle('is-active', !!input && input === checked);
      });
      var cur = g.querySelector('[data-apgo-cc-option-current]');
      if (cur && checked) cur.textContent = checked.value;
    });
  }

  /*
    Build per-variant sections from the raw metafield text emitted as JSON
    in a <script type="application/json" data-apgo-cc-variation-source>.
    Splitting in JS (regex /\n\s*\n/) is more forgiving than Liquid's exact
    `split: '<br /><br />'`, which can miss blank-line separators that have
    trailing whitespace or use CRLF line endings.
    Runs once at boot, before the first refreshVariant() call.
  */
  function escapeHtmlText(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* The full Variation list under the description prints every section.
     When options in the middle are not sold in this market, it keeps only
     the sections at the editor positions of options sold here (2026-12-02:
     Glass Oil Film Remover listed its MY-only and SG-only promos in both).
     With no gap, a hidden last option cannot be told from an extra note
     section (Atomic Coloured Glaze has 2 sections for 1 option), so the list
     stays whole. */
  function trimLeadVariation(secs) {
    var body = document.querySelector('.apgo-lead-variation__body');
    var sold = {};
    var n = 0;
    var maxPos = 0;
    Object.keys(variantPos).forEach(function (id) {
      sold[variantPos[id]] = true;
      n++;
      maxPos = Math.max(maxPos, variantPos[id]);
    });
    if (!body || maxPos <= n || secs.length < maxPos) return;
    body.innerHTML = secs.filter(function (sec, i) { return sold[i + 1]; }).map(function (sec) {
      return escapeHtmlText(sec).replace(/\n/g, '<br/>');
    }).join('<br/><br/>');
  }

  /* Highlights the chosen option's section: section N for the option at
     editor position N. Clamps to the first section if options outnumber
     sections. Position matching, not matching names: token overlap was tried
     and put "Atomic Coating Bundle" on the "Atomic Coating 360° Bundle"
     section. Until the positions are known, the option's place on the page
     is used, which is the same when every option is sold here. */
  function syncVariationSection(v) {
    var sectionsRoot = document.querySelector('[data-apgo-cc-variation-sections]');
    if (!sectionsRoot) return;
    var sections = Array.prototype.slice.call(
      sectionsRoot.querySelectorAll('.apgo-cc-pdp__variation-section')
    );
    var variantIdx = variants.indexOf(v);
    if (v && variantPos[v.id]) variantIdx = variantPos[v.id] - 1;
    var targetIdx = (variantIdx >= 0 && variantIdx < sections.length) ? variantIdx : 0;
    sections.forEach(function (s, i) { s.classList.toggle('is-active', i === targetIdx); });
  }

  /* Reads the editor positions when the Variation text has more sections
     than this market has options, i.e. when an option left off the page may
     have shifted the rest. The text is held back (its space kept) until then,
     at most 2.5s, so it never shows another option's contents first. */
  function loadVariantPositions(secs, sectionsRoot) {
    var handle = (location.pathname.match(/\/products\/([^\/?#]+)/) || [])[1];
    if (!handle || !window.fetch) return;
    var shown = false;
    function show() {
      if (shown) return;
      shown = true;
      sectionsRoot.style.visibility = '';
    }
    sectionsRoot.style.visibility = 'hidden';
    setTimeout(show, 2500);
    var root = (window.Shopify && Shopify.routes && Shopify.routes.root) || '/';
    fetch(root + 'products/' + handle + '.json', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        ((d && d.product && d.product.variants) || []).forEach(function (pv) {
          if (pv && pv.id && pv.position) variantPos[pv.id] = pv.position;
        });
        trimLeadVariation(secs);
        syncVariationSection(getCurrentVariant());
      })
      .catch(function () {})
      .then(show);
  }
  function buildVariationSections() {
    var sourceEl = document.querySelector('[data-apgo-cc-variation-source]');
    var sectionsRoot = document.querySelector('[data-apgo-cc-variation-sections]');
    if (!sourceEl || !sectionsRoot) return;
    if (sectionsRoot.children.length > 0) return; /* already built */
    var raw;
    try { raw = JSON.parse(sourceEl.textContent); } catch (e) { return; }
    if (typeof raw !== 'string' || !raw.trim()) return;

    /* Normalise line endings, split on blank lines (any whitespace allowed) */
    var normalised = raw.replace(/\r\n?/g, '\n').trim();
    var rawSections = normalised.split(/\n\s*\n/)
      .map(function (sec) { return sec.trim(); })
      .filter(Boolean);
    if (rawSections.length > 1 && rawSections.length > variants.length) {
      loadVariantPositions(rawSections, sectionsRoot);
    }

    rawSections.forEach(function (trimmed) {
      var firstLine = trimmed.split('\n')[0].trim();
      var div = document.createElement('div');
      div.className = 'apgo-cc-pdp__variation-section apgo-cc-pdp__variation-body';
      div.setAttribute('data-variant-key', firstLine.toLowerCase());
      /* No longer hidden: every section is always visible. Active state is
         a class toggle that bumps text colour up to white. */
      /* HTML-escape, then convert \n → <br/> for visual line breaks */
      div.innerHTML = escapeHtmlText(trimmed).replace(/\n/g, '<br/>');
      sectionsRoot.appendChild(div);
    });
  }
  buildVariationSections();

  function refreshVariant() {
    var v = getCurrentVariant();
    syncChipsActive();
    if (!v) return;

    if (idInput) idInput.value = v.id;
    window.currentVariantId = v.id;
    var displayedPrice = v.price;
    var displayedCompare = v.compare_at_price;
    if (priceEl) {
      priceEl.textContent = fmtMoney(displayedPrice);
      priceEl.setAttribute('data-cents', displayedPrice);
    }

    /* Compare-at + save badge — only shown when compare > price */
    if (compareEl) {
      if (displayedCompare && displayedCompare > displayedPrice) {
        compareEl.textContent = fmtMoney(displayedCompare);
        compareEl.setAttribute('data-cents', displayedCompare);
        compareEl.style.display = '';
      } else {
        compareEl.style.display = 'none';
      }
    }
    if (saveEl) {
      if (displayedCompare && displayedCompare > displayedPrice) {
        saveEl.textContent = 'Save ' + fmtMoney(displayedCompare - displayedPrice);
        saveEl.setAttribute('data-cents', displayedCompare - displayedPrice);
        saveEl.style.display = '';
      } else {
        saveEl.style.display = 'none';
      }
    }

    syncUsualPrice(v);
    syncFreeShip(v);

    /* Keep desktop + mobile purchase actions aligned with actual stock. */
    syncPurchaseActions(v);
    syncQtyLimit(v);

    /*
      Inline shipping-row stock indicator (right of "2–3 business days").
      Variant-aware — uses the per-variant available + inventory_quantity
      we merged from the server-emitted inventory map. Three states:
        > APGO_LOW_STOCK_THRESHOLD → "● In stock"          (green)
        1..threshold                → "● Only N left"      (orange)
        ≤0 or !available            → "● Out of stock"     (red)
      Untracked variants fall back to "● In stock" (no count to show).
    */
    var inlineStockEl = document.querySelector('[data-apgo-cc-inline-stock]');
    if (inlineStockEl) {
      var iqty = v.inventory_quantity;
      var hasQty = typeof iqty === 'number';
      inlineStockEl.classList.remove(
        'apgo-cc-pdp__shipping-stock--out',
        'apgo-cc-pdp__shipping-stock--low'
      );
      if (!v.available || (hasQty && iqty <= 0)) {
        inlineStockEl.textContent = '● Out of stock';
        inlineStockEl.classList.add('apgo-cc-pdp__shipping-stock--out');
      } else if (hasQty && iqty <= APGO_LOW_STOCK_THRESHOLD) {
        inlineStockEl.textContent = '● Only ' + iqty + ' left';
        inlineStockEl.classList.add('apgo-cc-pdp__shipping-stock--low');
      } else {
        inlineStockEl.textContent = '● In stock';
      }
    }

    /*
      Swap the main gallery image to the variant's featured image.
      Shopify exposes variant.featured_image with .position (1-indexed,
      matching its place in product.images). The carousel slides are
      rendered in that same order, so goToSlide(position - 1) lands on it.
      Also sync the thumbnail strip's active highlight so it visually
      follows the variant switch.

      Slides carry data-media-id (snippets/apgo-v3-gallery.liquid), and
      the slide is found by the variant's media id first: images tagged
      for the other market are left out of the gallery but still count in
      Shopify's position, so the position alone can land one slide off.
    */
    var fimg = v.featured_image || v.featured_media || null;
    var pos = fimg && (fimg.position || (fimg.preview_image && fimg.preview_image.position));
    var allSlides = document.querySelectorAll('#apgoCarouselTrack .apgo-carousel-slide');
    var mediaId = v.featured_media && v.featured_media.id;
    var slideIdx = pos ? pos - 1 : -1;
    if (allSlides.length && allSlides[0].hasAttribute('data-media-id')) {
      slideIdx = -1;
      for (var si = 0; mediaId && si < allSlides.length; si++) {
        if (allSlides[si].getAttribute('data-media-id') === String(mediaId)) { slideIdx = si; break; }
      }
    }
    if (slideIdx >= 0 && slideIdx < allSlides.length && window.apgoCarousel && typeof window.apgoCarousel.goToSlide === 'function') {
      /* Slides are loading="lazy" and wait off-screen until they slide into
         view; start this photo now so it is there when the gallery lands. */
      var slideImg = allSlides[slideIdx];
      slideImg = slideImg && slideImg.querySelector('img');
      if (slideImg && slideImg.loading === 'lazy') slideImg.loading = 'eager';
      drivingCarousel = true;
      try { window.apgoCarousel.goToSlide(slideIdx); }
      finally { drivingCarousel = false; }
      document.querySelectorAll('.apgo-thumbnail-item').forEach(function (t, i) {
        t.classList.toggle('active', i === slideIdx);
      });
    }

    /* Variation block: admin writes the metafield sections in the same
       order as the options in the product editor (syncVariationSection). */
    syncVariationSection(v);

    /* Tell other parts of the page (e.g. the buy bar's "selected item" peek,
       assets/apgo-cc-variant-peek.js) which variant is now selected. */
    try {
      document.dispatchEvent(new CustomEvent('apgo:variantchange', { detail: { variant: v } }));
    } catch (_) {}
  }

  form.querySelectorAll('input[type="radio"][data-apgo-cc-option-input]').forEach(function (r) {
    r.addEventListener('change', refreshVariant);
  });
  /*
    Backup: bind click directly on the chip <label> too. Some browsers/CSS
    combinations (pointer-events:none on the wrapped radio + opacity:0) can
    fail to fire `change` on the input when the label is tapped, especially
    on iOS. Catching the click here, manually flipping the radio's checked
    state, then calling refreshVariant() guarantees the section actually
    switches.
  */
  /* Shared so the capture-phase handler below can run the same selection
     before it opens the modal. */
  function selectChip(chip) {
    if (!chip) return false;
    var input = chip.querySelector('input[type="radio"][data-apgo-cc-option-input]');
    /* Sold-out chips are disabled radios (crossed out, see the section). */
    if (!input || input.checked || input.disabled) return false;
    /* Uncheck siblings in the same option group first */
    var group = chip.closest('[data-apgo-cc-option-group]');
    if (group) {
      group.querySelectorAll('input[type="radio"][data-apgo-cc-option-input]').forEach(function (r) {
        r.checked = false;
      });
    }
    input.checked = true;
    refreshVariant();
    return true;
  }

  form.querySelectorAll('.apgo-cc-pdp__chip').forEach(function (chip) {
    chip.addEventListener('click', function () { selectChip(chip); });
  });

  /*
    Mobile-only: tapping anywhere inside the inline option-group (label or any
    chip) opens the confirm modal with intent='both' so the user picks variant +
    qty + commits via Add/Buy from the modal. Capture-phase + preventDefault to
    swallow the click before the chip's own click handler / the radio's change
    event fires, so the inline radio doesn't flip behind the user's back.
    Desktop is untouched — the inline chips remain the direct selection control.
  */
  /* Tapping an option used to force the purchase-confirm modal open on
     phones. Tapping a chip is how a shopper ASKS what something costs, not
     how they commit to it, and a modal made that question as expensive as
     buying — it also covered the price it had just changed. Mobile now
     behaves like desktop: the chip selects, the gallery moves to that
     variant's image, and the modal opens only from Add to cart / Buy now. */

  /* Qty stepper */
  form.querySelectorAll('[data-apgo-cc-qty]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!qtyInput) return;
      var n = parseInt(qtyInput.value, 10) || 1;
      n += (btn.getAttribute('data-apgo-cc-qty') === 'up' ? 1 : -1);
      if (n < 1) n = 1;
      var max = maxFor(idInput && idInput.value);
      if (max && n > max) n = max;
      qtyInput.value = n;
    });
  });

  /* Shared add-to-cart logic for both buttons */
  /*
    Rich success toast — same visual as the buybar / collection quick-add
    (.apgo-cart-success-toast, defined in snippets/apgo-cart-toast.liquid).
    Mounted at the top of the page so the user gets immediate confirmation
    after Add to cart on the PDP. Replaces any previous instance so rapid
    re-clicks don't stack.
  */
  function showAddedToCartToast(title, sub) {
    document.querySelectorAll('.apgo-cart-success-toast').forEach(function (n) { n.remove(); });
    function esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    var el = document.createElement('div');
    el.className = 'apgo-cart-success-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = ''
      + '<span class="apgo-cart-success-toast__check" aria-hidden="true">'
      + '  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13.25 4.75L6.5 12.25L2.75 8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      + '</span>'
      + '<div class="apgo-cart-success-toast__body">'
      + '  <span class="apgo-cart-success-toast__title">' + esc(title) + '</span>'
      + '  <span class="apgo-cart-success-toast__sub">' + esc(sub) + '</span>'
      + '</div>'
      + '<a href="/cart" class="apgo-cart-success-toast__cta">View Cart</a>'
      + '<button type="button" class="apgo-cart-success-toast__close" aria-label="Close">'
      + '  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
      + '</button>';
    el.querySelector('.apgo-cart-success-toast__close').addEventListener('click', function () { el.remove(); });
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('apgo-cart-success-toast--visible'); });
    setTimeout(function () {
      el.classList.remove('apgo-cart-success-toast--visible');
      setTimeout(function () { el.remove(); }, 380);
    }, 4200);
  }

  function showCartErrorToast(message, title) {
    document.querySelectorAll('.apgo-cart-success-toast').forEach(function (n) { n.remove(); });
    function esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    var el = document.createElement('div');
    el.className = 'apgo-cart-success-toast apgo-cart-success-toast--error';
    el.setAttribute('role', 'alert');
    el.setAttribute('aria-live', 'assertive');
    el.innerHTML = ''
      + '<span class="apgo-cart-success-toast__check" aria-hidden="true">!</span>'
      + '<div class="apgo-cart-success-toast__body">'
      + '  <span class="apgo-cart-success-toast__title">' + esc(title || 'Unable to add to cart') + '</span>'
      + '  <span class="apgo-cart-success-toast__sub">' + esc(message || 'Please check your connection and try again.') + '</span>'
      + '</div>'
      + '<button type="button" class="apgo-cart-success-toast__close" aria-label="Close">'
      + '  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 1L11 11M11 1L1 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
      + '</button>';
    el.querySelector('.apgo-cart-success-toast__close').addEventListener('click', function () { el.remove(); });
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('apgo-cart-success-toast--visible'); });
    setTimeout(function () {
      el.classList.remove('apgo-cart-success-toast--visible');
      setTimeout(function () { el.remove(); }, 380);
    }, 5200);
  }

  /* The PWP cards under the product banner (assets/apgo-pdp-pwp.js) add
     their own items and reuse these so the header count and toasts match. */
  window.apgoShowCartToast = showAddedToCartToast;
  window.apgoShowCartErrorToast = showCartErrorToast;
  window.apgoSyncCartUi = syncCartUi;

  /* Header count, cart-icon events and the stored count after a cart write. */
  function syncCartUi(cart) {
    /*
      Cart update event — ONE properly-shaped CustomEvent matching
      Horizon's <cart-icon> contract.
        event.detail.data.itemCount  → number of items
        event.detail.data.source     → 'apgo-cc-pdp' (NOT 'product-form-component',
                                        so cart-icon treats itemCount as the
                                        absolute new total, not a delta to add)
      ⚠️ DO NOT dispatch a parallel `{ detail: { cart } }` shape on the
      same event name — cart-icon reads `detail.data?.itemCount`, gets
      undefined ?? 0, and HIDES the badge.
      ⚠️ DO NOT `import('@theme/events')` — bare specifier, browsers can't
      resolve it without a registered importmap; the dynamic import
      rejects silently and the supposed "fallback" never fires.
    */
    document.dispatchEvent(new CustomEvent('cart:update', {
      bubbles: true,
      detail: {
        resource: cart,
        sourceId: 'apgo-cc-pdp',
        data: {
          itemCount: cart.item_count,
          source: 'apgo-cc-pdp',
          sections: {}
        }
      }
    }));
    /* Legacy event names for any app/theme code still listening to them */
    document.documentElement.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true, detail: { cart: cart } }));
    document.dispatchEvent(new CustomEvent('cart:updated', { detail: { cart: cart } }));

    /* Direct DOM update — belt-and-braces in case the custom-element
       upgrade is still pending or any other listener overrides things. */
    try {
      var count = cart.item_count || 0;
      var cartIconEls = document.querySelectorAll('cart-icon, .header-actions__cart-icon');
      cartIconEls.forEach(function (icon) {
        var countEl = icon.querySelector('[ref="cartBubbleCount"], .cart-bubble__text-count');
        var bubbleEl = icon.querySelector('[ref="cartBubble"], .cart-bubble');
        if (countEl) {
          countEl.textContent = count < 100 ? String(count) : '';
          countEl.classList.toggle('hidden', count === 0);
        }
        if (bubbleEl) bubbleEl.classList.toggle('visually-hidden', count === 0);
        icon.classList.toggle('header-actions__cart-icon--has-cart', count > 0);
      });
    } catch (_) {}

    /* Persist for cart-icon's ensureCartBubbleIsCorrect on next nav (<10s). */
    try {
      sessionStorage.setItem('cart-count', JSON.stringify({
        value: String(cart.item_count || 0),
        timestamp: Date.now()
      }));
    } catch (_) {}
  }

  function cartErrorMessage(error) {
    var raw = error && (error.description || error.message);
    if (!raw || /failed to fetch|network\s*error|load failed/i.test(String(raw))) {
      return 'Please check your connection and try again.';
    }
    return String(raw);
  }

  function isSilentCartError(error) {
    return !!(error && (error.silent || error.code === 'request_in_flight' || error.description === 'choose-gifts'));
  }

  function handleCartFailure(error, intent) {
    if (isSilentCartError(error)) return;
    if (error && error.code === 'max_per_order') {
      var max = error.max || maxPerOrder;
      var left = Math.max(0, max - (error.inCart || 0));
      /* Buy now with this option already at the limit: the cart is where
         the shopper was heading anyway. */
      if (intent === 'buy' && left === 0) {
        window.location.href = '/cart';
        return;
      }
      showCartErrorToast(
        left > 0
          ? 'You can add ' + left + ' more of this option.'
          : 'You already have ' + max + ' of this option in your cart.',
        'Limit ' + max + ' per item, per order'
      );
      return;
    }
    if (error && error.description === 'Sold out') {
      showCartErrorToast('Please choose another available option.', 'This option is sold out');
      return;
    }
    showCartErrorToast(cartErrorMessage(error));
  }

  function cartVariantQuantity(cart, variantId) {
    var total = 0;
    var wanted = String(variantId || '');
    var items = cart && Array.isArray(cart.items) ? cart.items : [];
    items.forEach(function (item) {
      if (String(item.variant_id || item.id || '') === wanted) {
        total += parseInt(item.quantity, 10) || 0;
      }
    });
    return total;
  }

  function readCartForAddVerification() {
    return fetch('/cart.js?_=' + Date.now(), {
      headers: { 'Accept': 'application/json' },
      cache: 'no-store'
    }).then(function (response) {
      if (!response.ok) throw new Error('Cart verification HTTP ' + response.status);
      return response.json();
    });
  }

  function isUncertainNetworkFailure(error) {
    var message = String(error && (error.message || error.description) || '');
    return error instanceof Error || /failed to fetch|load failed|network\s*(?:error|request)|connection|unexpected end of json/i.test(message);
  }

  function confirmUnknownAddOutcome(error, cartBeforeAdd, variantId, quantity) {
    if (!cartBeforeAdd || !isUncertainNetworkFailure(error)) return Promise.reject(error);
    var quantityBefore = cartVariantQuantity(cartBeforeAdd, variantId);
    return readCartForAddVerification().then(function (cartAfterAdd) {
      var quantityAfter = cartVariantQuantity(cartAfterAdd, variantId);
      if (quantityAfter < quantityBefore + quantity) return Promise.reject(error);

      /* The WebView lost the POST response, but Shopify committed the item.
         Never retry the write: finish from the authoritative cart instead. */
      try {
        document.dispatchEvent(new CustomEvent('apgo:cart-recovered', {
          detail: {
            variantId: String(variantId),
            quantity: quantity,
            quantityBefore: quantityBefore,
            quantityAfter: quantityAfter
          }
        }));
      } catch (_) {}
      console.warn('[apgo-cc-pdp] cart add response was lost; cart state confirmed the add');
      return cartAfterAdd;
    }, function () {
      return Promise.reject(error);
    });
  }

  function purchaseButtons() {
    return [addBtn, buyBtn, buybarAddBtn, buybarBuyBtn, confirmAddBtn, confirmBuyBtn].filter(function (button) {
      return button instanceof HTMLButtonElement;
    });
  }

  function setPurchaseRequestBusy(busy, activeButton) {
    purchaseButtons().forEach(function (button) {
      if (busy) {
        if (!button.hasAttribute('data-apgo-request-lock')) {
          button.setAttribute('data-apgo-request-lock', button.disabled ? 'disabled' : 'enabled');
        }
        button.disabled = true;
      } else if (button.hasAttribute('data-apgo-request-lock')) {
        button.disabled = button.getAttribute('data-apgo-request-lock') === 'disabled';
        button.removeAttribute('data-apgo-request-lock');
      }
    });

    if (!(activeButton instanceof HTMLButtonElement)) return;
    if (busy) {
      activeButton.setAttribute('data-apgo-request-label', activeButton.textContent || '');
      activeButton.textContent = 'Adding…';
    } else if (activeButton.hasAttribute('data-apgo-request-label')) {
      activeButton.textContent = activeButton.getAttribute('data-apgo-request-label') || '';
      activeButton.removeAttribute('data-apgo-request-label');
    }
  }

  /*
    Fly-to-cart — animate a small thumbnail of the active variant image
    from the source button to the header cart icon. Pure CSS transition,
    no library. Bails out gracefully when targets are missing.
  */
  /*
    GIFT-WITH-PURCHASE reconciler
    ------------------------------
    When a product configured with `custom.free_gift_variant` is in the
    cart, ensure the corresponding gift Y variant is also there with
    line-item properties marking it as a free gift. Lifecycle handled:
      - X just added                → add Y at qty matching qty(X)
      - X qty changes               → adjust Y qty to match
      - X removed                   → remove Y (separate listener path)
      - User manually removed Y     → localStorage dismiss flag, don't re-add
      - Y already in cart from prior session (not as gift) → leave it alone
    Properties stored on the gift line:
      _free_gift  = 'true'
      _gift_for   = <X variant id>
      _gift_from_product = <X product title>  (for the "Free with <name>"
                                                sub-label on the cart UI)
    Shopify's automatic Buy-X-get-Y discount handles the actual pricing;
    this JS only manages presence + visual marking.
  */
  /* Dismiss flag storage — sessionStorage so it auto-clears on new tab/
     session. The global reconciler (assets/apgo-gift-reconciler.js) uses
     the same keys + clears dismiss when X quantity increases. */
  function isGiftDismissed(xVariantId) {
    try { return sessionStorage.getItem('apgo_gift_dismissed_' + xVariantId) === '1'; }
    catch (_) { return false; }
  }
  function markGiftDismissed(xVariantId) {
    try { sessionStorage.setItem('apgo_gift_dismissed_' + xVariantId, '1'); } catch (_) {}
  }
  function clearGiftDismissed(xVariantId) {
    try { sessionStorage.removeItem('apgo_gift_dismissed_' + xVariantId); } catch (_) {}
  }
  /* The global reconciler exposes apgoDismissGift / apgoUndismissGift; we
     only define them here as a fallback in case the global reconciler
     isn't loaded yet (legacy paths). */
  if (typeof window.apgoDismissGift !== 'function') {
    window.apgoDismissGift = function (xVariantId) { markGiftDismissed(xVariantId); };
  }
  if (typeof window.apgoUndismissGift !== 'function') {
    window.apgoUndismissGift = clearGiftDismissed;
  }

  function reconcileFreeGifts() {
    if (!window.APGO_GIFT_MAP || Object.keys(window.APGO_GIFT_MAP).length === 0) {
      /* No gift mappings registered for any product visited so far → nothing to do.
         (We still want to clean up stale gifts on X-removal, but without a map
         we don't know what's a gift. That cleanup runs from the cart page only.) */
      return Promise.resolve();
    }
    return fetch('/cart.js?_=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (cart) {
        /* Build desired-gifts map: { giftVariantId: { qty, xVariantId, xTitle } }.
           A gift line stays at qty equal to the sum of all X qtys that map to it
           (if two different X products share the same Y, we still only need 1 Y
           per X "trigger" — collapse to max). For now: 1 gift per unique X. */
        var desired = {};
        cart.items.forEach(function (item) {
          /* Skip lines that are themselves gifts to avoid recursive triggering */
          if (item.properties && item.properties._free_gift === 'true') return;
          var giftId = window.APGO_GIFT_MAP[item.variant_id];
          if (!giftId) return;
          if (isGiftDismissed(item.variant_id)) return;
          if (!desired[giftId]) desired[giftId] = { qty: 0, xVariantId: item.variant_id, xTitle: (window.APGO_GIFT_PRODUCT_TITLES || {})[item.variant_id] || item.product_title || '' };
          /* 1:1 mapping — gift qty matches the SUM of X quantities, not the
             number of X lines. Shopify can split the same variant into
             multiple lines (e.g. when properties differ across adds), and
             counting +1 per line would under-count when each line carries
             qty > 1. */
          desired[giftId].qty += item.quantity;
        });

        /* What gift lines currently exist? */
        var existingGifts = []; /* [{ key, variant_id, quantity, properties }] */
        cart.items.forEach(function (item) {
          if (item.properties && item.properties._free_gift === 'true') {
            existingGifts.push(item);
          }
        });

        var ops = [];

        /* Add / update each desired gift */
        Object.keys(desired).forEach(function (giftIdStr) {
          var giftId = parseInt(giftIdStr, 10);
          var spec = desired[giftIdStr];
          var existing = existingGifts.find(function (e) { return e.variant_id === giftId; });
          if (!existing) {
            /* Need to add the gift line */
            var fd = new FormData();
            fd.append('id', String(giftId));
            fd.append('quantity', String(spec.qty));
            fd.append('properties[_free_gift]', 'true');
            fd.append('properties[_gift_for]', String(spec.xVariantId));
            if (spec.xTitle) fd.append('properties[_gift_from_product]', spec.xTitle);
            ops.push(fetch('/cart/add.js', { method: 'POST', headers: { Accept: 'application/json' }, body: fd }).catch(function () {}));
          } else if (existing.quantity !== spec.qty) {
            /* Adjust quantity to match expected */
            var fd2 = new FormData();
            fd2.append('id', existing.key);
            fd2.append('quantity', String(spec.qty));
            ops.push(fetch('/cart/change.js', { method: 'POST', headers: { Accept: 'application/json' }, body: fd2 }).catch(function () {}));
          }
        });

        /* Remove gift lines whose triggering X is no longer in cart (or dismissed) */
        existingGifts.forEach(function (g) {
          if (!desired[g.variant_id]) {
            var fd3 = new FormData();
            fd3.append('id', g.key);
            fd3.append('quantity', '0');
            ops.push(fetch('/cart/change.js', { method: 'POST', headers: { Accept: 'application/json' }, body: fd3 }).catch(function () {}));
          }
        });

        if (!ops.length) return cart;
        return Promise.all(ops).then(function () {
          /* Re-fetch + dispatch update so the bubble + UI reflect the new state */
          return fetch('/cart.js?_=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); });
        }).then(function (newCart) {
          var ev = new CustomEvent('cart:update', {
            bubbles: true,
            detail: {
              resource: newCart,
              sourceId: 'apgo-cc-pdp-gift',
              data: { itemCount: newCart.item_count, source: 'apgo-cc-pdp-gift', sections: {} }
            }
          });
          document.dispatchEvent(ev);
          return newCart;
        });
      })
      .catch(function (err) { console.warn('[apgo-gift] reconcile failed', err); });
  }
  /* Expose so the buybar / cart drawer can also trigger after their own adds */
  window.apgoReconcileFreeGifts = reconcileFreeGifts;

  function playFlyToCart(srcBtn) {
    var cartIcon = document.querySelector('cart-icon, .header-actions__cart-icon, [data-testid="cart-icon"]');
    if (!cartIcon || !srcBtn) return;
    var thumbEl = document.querySelector('.apgo-hero-visual img, .apgo-product-image-main, [data-apgo-cc-confirm-image]');
    var imgSrc = thumbEl && (thumbEl.src || thumbEl.getAttribute('src'));
    if (!imgSrc) return;

    var btnRect = srcBtn.getBoundingClientRect();
    var iconRect = cartIcon.getBoundingClientRect();
    var startX = btnRect.left + btnRect.width / 2;
    var startY = btnRect.top + btnRect.height / 2;
    var endX = iconRect.left + iconRect.width / 2;
    var endY = iconRect.top + iconRect.height / 2;

    var ghost = document.createElement('div');
    ghost.className = 'apgo-fly-to-cart';
    var base =
      'position:fixed;width:56px;height:56px;border-radius:12px;' +
      'background:#fff center/cover no-repeat url("' + imgSrc + '");' +
      'box-shadow:0 8px 24px rgba(240,132,24,0.45),0 0 0 2px rgba(240,132,24,0.6);' +
      'z-index:100050;pointer-events:none;';

    function landAndBump(delay) {
      setTimeout(function () {
        ghost.remove();
        cartIcon.classList.add('apgo-cart-icon-bump');
        setTimeout(function () { cartIcon.classList.remove('apgo-cart-icon-bump'); }, 480);
      }, delay);
    }

    var supportsOffsetPath = (window.CSS && CSS.supports && CSS.supports('offset-path', 'path("M0 0")'));

    if (supportsOffsetPath) {
      /* True bezier ARC (matches the birthday page): quadratic curve whose
         control point is lifted above the midpoint, so the clone arcs
         upward toward the cart instead of cutting a straight diagonal.
         Peak lift scales with distance (clamped 70-240px). */
      var midX = (startX + endX) / 2, midY = (startY + endY) / 2;
      var dist = Math.sqrt((endX - startX) * (endX - startX) + (endY - startY) * (endY - startY));
      var lift = Math.min(240, Math.max(70, dist * 0.28));
      var ctrlX = midX, ctrlY = midY - lift;
      ghost.style.cssText = base +
        'left:0;top:0;offset-anchor:center;offset-rotate:0deg;offset-distance:0%;' +
        'offset-path:path("M ' + startX + ' ' + startY + ' Q ' + ctrlX + ' ' + ctrlY + ' ' + endX + ' ' + endY + '");';
      document.body.appendChild(ghost);
      ghost.animate([
        { offsetDistance: '0%',   transform: 'scale(1) rotate(-10deg)',  opacity: 1,   offset: 0 },
        { offsetDistance: '45%',  transform: 'scale(0.8) rotate(10deg)', opacity: 1,   offset: 0.45 },
        { offsetDistance: '85%',  transform: 'scale(0.4) rotate(30deg)', opacity: 0.9, offset: 0.85 },
        { offsetDistance: '100%', transform: 'scale(0.18) rotate(45deg)', opacity: 0,  offset: 1 }
      ], { duration: 850, easing: 'cubic-bezier(.42, 0, .58, 1)', fill: 'forwards' });
      landAndBump(880);
    } else {
      /* Fallback: straight-line springy transition (old browsers). */
      ghost.style.cssText = base +
        'left:' + (startX - 28) + 'px;top:' + (startY - 28) + 'px;' +
        'transition:transform .7s cubic-bezier(.55,-0.05,.3,1.4),opacity .25s ease .55s;' +
        'transform:translate(0,0) scale(1);opacity:1;';
      document.body.appendChild(ghost);
      void ghost.offsetWidth;
      ghost.style.transform = 'translate(' + (endX - startX) + 'px,' + (endY - startY) + 'px) scale(0.18) rotate(8deg)';
      ghost.style.opacity = '0';
      landAndBump(760);
    }
  }

  function addToCart(opts) {
    opts = opts || {};
    if (cartRequestInFlight) {
      return Promise.reject({ code: 'request_in_flight', silent: true });
    }
    var activeVariant = getCurrentVariant();
    if (isVariantSoldOut(activeVariant)) {
      syncPurchaseActions(activeVariant);
      return Promise.reject({ description: 'Sold out' });
    }
    /* Gift picker: block add until exactly the required number is chosen. */
    if (giftPickerActive && !giftReady()) {
      flashGiftHint();
      return Promise.reject({ description: 'choose-gifts' });
    }
    var btn = opts.btn;
    var fd = new FormData(form);
    cartRequestInFlight = true;
    setPurchaseRequestBusy(true, btn);

    /*
      Atomic GWP: if this X is mapped to a free gift Y, submit BOTH in a
      single POST /cart/add.js with `items: []`. Eliminates the ~500ms
      window where the cart UI shows only X before the reconciler post-
      hook adds Y. Shopify treats the multi-item add as one transaction:
      either both add or both fail (e.g. Y sold out).
      Falls back to standard FormData submit when no gift mapped.
    */
    var xId = fd.get('id');
    var xQty = parseInt(fd.get('quantity') || '1', 10) || 1;
    var giftId = window.APGO_GIFT_MAP && window.APGO_GIFT_MAP[xId];
    var pickerItems = giftPickerActive ? giftItems() : [];
    /* Atomic multi-item add (gift picker OR the GWP map) — skip the post-hook
       reconciler below so it doesn't fight AIOD / re-add these lines. */
    var addedGiftAtomically = !!giftId || pickerItems.length > 0;

    var fetchOptions;
    if (pickerItems.length) {
      /* Gift picker: main item + the customer's chosen free gifts, one txn. */
      var mainItem = { id: parseInt(xId, 10), quantity: xQty };
      fd.forEach(function (val, key) {
        if (key.indexOf('properties[') === 0 && key.charAt(key.length - 1) === ']') {
          mainItem.properties = mainItem.properties || {};
          mainItem.properties[key.slice(11, -1)] = val;
        }
      });
      fetchOptions = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ items: [mainItem].concat(pickerItems) })
      };
    } else if (giftId) {
      var xItem = { id: parseInt(xId, 10), quantity: xQty };
      /* Forward any line-item properties from the form onto X */
      fd.forEach(function (val, key) {
        if (key.indexOf('properties[') === 0 && key.charAt(key.length - 1) === ']') {
          xItem.properties = xItem.properties || {};
          xItem.properties[key.slice(11, -1)] = val;
        }
      });
      var yItem = {
        id: parseInt(giftId, 10),
        quantity: xQty,
        properties: {
          _free_gift: 'true',
          _gift_for: String(xId),
          _gift_from_product: (window.APGO_GIFT_PRODUCT_TITLES || {})[xId] || ''
        }
      };
      fetchOptions = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ items: [xItem, yItem] })
      };
    } else {
      fetchOptions = {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: fd
      };
    }

    var cartBeforeAdd = null;

    /* Capture the target variant quantity before the write. If a WebView
       later rejects the fetch with status 0, this baseline lets one safe
       /cart.js read distinguish "committed but response lost" from "not
       committed" without ever replaying the POST. If the baseline read
       itself fails, continue with the normal add and fall back to the
       existing retry message on an uncertain result. */
    return readCartForAddVerification()
      .then(function (cart) {
        cartBeforeAdd = cart;
      }, function () {
        cartBeforeAdd = null;
      })
      .then(function () {
        /* Per-order limit: what is already in the cart plus this add. */
        var max = maxFor(xId);
        if (max) {
          var inCart = cartBeforeAdd ? cartVariantQuantity(cartBeforeAdd, xId) : 0;
          if (inCart + xQty > max) {
            return Promise.reject({ code: 'max_per_order', inCart: inCart, max: max });
          }
        }
        return fetch('/cart/add.js', fetchOptions);
      })
      .then(function (r) {
        return r.json().then(function (data) {
          if (!r.ok) return Promise.reject(data);
          return data;
        });
      })
      .then(function () {
        return readCartForAddVerification();
      })
      .catch(function (error) {
        return confirmUnknownAddOutcome(error, cartBeforeAdd, xId, xQty);
      })
      .then(function (cart) {
        syncCartUi(cart);
        /* Fly-to-cart animation — animates a tiny "ghost" of the product
           thumbnail from the clicked button to the header cart icon for
           visual confirmation. No-op on mobile or if either DOM target
           is missing. */
        if (!opts.silent) {
          try { playFlyToCart(opts.btn); } catch (_) {}
        }
        /* Success toast at the top of the page. Skipped when opts.silent is
           true so Buy-now (which immediately redirects to /cart) doesn't
           flash a toast just before navigation. */
        if (!opts.silent) {
          var titleEl = document.querySelector('.apgo-product-name')
                       || document.querySelector('.apgo-cc-pdp__title');
          var name = (titleEl && titleEl.textContent.trim()) || 'Item';
          /* Direct add has no confirm sheet: name the option that went in
             (phones show only the first line). */
          if (directAdd && variants.length > 1 && activeVariant && activeVariant.title) {
            showAddedToCartToast(activeVariant.title, 'Added to cart · ' + name);
          } else {
            showAddedToCartToast(name, 'Added to cart');
          }
        }
        /*
          When X had a gift mapping, X+Y were added atomically in the
          same /cart/add.js call above — no separate reconcile needed
          and no flicker between "X added" and "Y appears". For non-
          mapped X (no GWP), reconcile in case the global map gains
          entries later or to clean up stale gifts.
        */
        if (addedGiftAtomically) return cart;
        var giftPromise;
        try { giftPromise = reconcileFreeGifts(); } catch (_) {}
        if (!giftPromise || typeof giftPromise.then !== 'function') {
          giftPromise = Promise.resolve();
        }
        return giftPromise.then(function () { return cart; });
      })
      .catch(function (err) {
        console.error('[apgo-cc-pdp] add failed:', err);
        throw err;
      })
      .finally(function () {
        cartRequestInFlight = false;
        setPurchaseRequestBusy(false, btn);
        syncPurchaseActions(getCurrentVariant());
        syncConfirmModal();
      });
  }

  if (addBtn) {
    addBtn.addEventListener('click', function (e) {
      e.preventDefault();
      addToCart({ btn: addBtn }).catch(function (error) {
        handleCartFailure(error);
      });
    });
  }
  if (buyBtn) {
    buyBtn.addEventListener('click', function () {
      addToCart({ btn: buyBtn, silent: true }).then(function () {
        window.location.href = '/cart';
      }).catch(function (error) {
        handleCartFailure(error, 'buy');
      });
    });
  }

  /* Enter in the quantity box would post this form natively (it has no
     submit button), skipping the per-order limit, the sold-out check and
     the gift picker: send it through Add to cart instead. */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (addBtn && !addBtn.disabled && !addBtn.hidden && addBtn.offsetParent !== null) addBtn.click();
  });

  /*
    Gallery -> variant sync. Runs on every product.

    Changing the slide selects the variant that owns the destination image,
    the reverse of the chip -> image flow in refreshVariant. Only fires when
    the destination slide IS a variant featured image; lifestyle and spec
    shots own no variant, so swiping past them changes nothing.

    Driven by the apgo:slidechange event the carousel emits (see goToSlide
    in the section). This used to monkey-patch goToSlide and poll for up to
    three seconds waiting for window.apgoCarousel to exist — both of which
    broke silently if either side was touched.
  */

  /* Set while refreshVariant is driving the carousel. goToSlide dispatches
     synchronously, so the flag is still up when our own listener runs and
     the round trip stops here. Previously this relied on refreshVariant
     happening to set window.currentVariantId before calling goToSlide — a
     contract nothing enforced, and an infinite loop if the two lines were
     ever reordered. */
  var drivingCarousel = false;

  function findVariantBySlide(idx) {
    /* By the slide's media id when it has one (snippets/apgo-v3-gallery.liquid):
       images tagged for the other market are left out, so positions can be off. */
    var slide = document.querySelectorAll('#apgoCarouselTrack .apgo-carousel-slide')[idx];
    var mid = slide && slide.getAttribute('data-media-id');
    if (mid) {
      for (var k = 0; k < variants.length; k++) {
        if (variants[k].featured_media && String(variants[k].featured_media.id) === mid) return variants[k];
      }
      return null;
    }
    var pos = idx + 1; /* Shopify featured_image.position is 1-indexed */
    for (var i = 0; i < variants.length; i++) {
      var vv = variants[i];
      var fimg = vv.featured_image || vv.featured_media;
      var p = fimg && (fimg.position || (fimg.preview_image && fimg.preview_image.position));
      if (p === pos) return vv;
    }
    return null;
  }

  function syncVariantToSlide(idx) {
    if (drivingCarousel) return; /* this slide change came from us */
    var v = findVariantBySlide(idx);
    if (!v) return;                              /* slide owns no variant */
    if (v.id === window.currentVariantId) return; /* already on it */
    /* A sold-out option's photo selects it too (the bar then says Sold out,
       as on its ?variant= link): otherwise Add to cart would add the
       previous option while the gallery shows this one. Tapping its chip
       still does nothing. */
    /* Flip radios across every option group so all options end up matching v */
    form.querySelectorAll('[data-apgo-cc-option-group]').forEach(function (g, gi) {
      var targetValue = (v.options || [])[gi];
      var radios = g.querySelectorAll('input[type="radio"][data-apgo-cc-option-input]');
      for (var i = 0; i < radios.length; i++) radios[i].checked = false;
      if (targetValue == null) return;
      for (var j = 0; j < radios.length; j++) {
        if (radios[j].value === targetValue) { radios[j].checked = true; break; }
      }
    });
    refreshVariant();
  }

  document.addEventListener('apgo:slidechange', function (e) {
    var idx = e && e.detail && e.detail.index;
    if (typeof idx !== 'number') return;
    try { syncVariantToSlide(idx); } catch (_) {}
  });

  /*
    Purchase-confirm modal — opens when bottom buybar Add/Buy is clicked.
    The modal mirrors the picker state (variant chips, quantity, active
    Variation section) and provides the final Add to cart / Buy now commit.
    The page-level inline picker no longer renders quantity or CTAs; this is
    the single commit step for both mobile and desktop.

    Architecture:
      - Modal markup is rendered server-side with chips for each option value
        (so labels survive view-source / no-JS bots), but everything else
        (active state, current value, variation content) is JS-driven at
        open time and on variant change.
      - refreshVariant() (defined above) already syncs the inline picker.
        We wrap its tail so the modal mirrors the same updates without
        rerunning the full logic.
      - Modal Add/Buy fetches /cart/add.js with the hidden form's variant id
        + the modal's qty input value (also written back into the hidden
        `quantity` input so subsequent buybar paths read the right qty).
  */
  var confirmModal      = document.querySelector('[data-apgo-cc-confirm-modal]');
  var confirmCloseEls   = confirmModal ? confirmModal.querySelectorAll('[data-apgo-cc-confirm-close]') : [];
  var confirmQtyInput   = confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-qty-input]') : null;
  var confirmQtyBtns    = confirmModal ? confirmModal.querySelectorAll('[data-apgo-cc-confirm-qty]') : [];
  var confirmAddBtn     = confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-add]') : null;
  var confirmBuyBtn     = confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-buy]') : null;
  var confirmVariationEl= confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-variation]') : null;
  var confirmGroups     = confirmModal ? confirmModal.querySelectorAll('[data-apgo-cc-confirm-option-group]') : [];
  var confirmImageEl    = confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-image]') : null;
  var confirmPriceEl    = confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-price]') : null;

  var confirmStockEl    = confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-stock]') : null;
  var confirmStockTxtEl = confirmModal ? confirmModal.querySelector('[data-apgo-cc-confirm-stock-text]') : null;
  /* APGO_LOW_STOCK_THRESHOLD already defined at the top of this IIFE next
     to the inventory map parse — re-declaration was redundant. */

  function syncConfirmModal() {
    if (!confirmModal) return;
    /* Sync chip active state + current-value label per option group from inline radios */
    confirmGroups.forEach(function (g, gi) {
      var sourceGroup = form.querySelectorAll('[data-apgo-cc-option-group]')[gi];
      if (!sourceGroup) return;
      var checked = sourceGroup.querySelector('input[type="radio"]:checked');
      var currentVal = checked ? checked.value : '';
      var curEl = g.querySelector('[data-apgo-cc-confirm-option-current]');
      /* Single-variant products: show the chip's label (theme setting, e.g.
         "Standard") instead of Shopify's "Default Title" (2026-10-29). */
      var curChipLabel = currentVal === 'Default Title' && g.querySelector('[data-apgo-cc-confirm-chip] span');
      if (curEl) curEl.textContent = curChipLabel ? curChipLabel.textContent : currentVal;
      g.querySelectorAll('[data-apgo-cc-confirm-chip]').forEach(function (chip) {
        var val = chip.getAttribute('data-option-value');
        chip.classList.toggle('is-active', val === currentVal);
      });
    });
    /* Mirror image + price from the current variant. Reads cents/img from the
       same `variants` array + the inline price element so it always tracks the
       live selection regardless of which input (chip click / swipe) drove it. */
    var curV = getCurrentVariant();
    if (curV) {
      if (confirmPriceEl) {
        confirmPriceEl.setAttribute('data-cents', curV.price);
        confirmPriceEl.textContent = fmtMoney(curV.price);
      }
      syncUsualPrice(curV);
      if (confirmImageEl) {
        var fimg = curV.featured_image || (curV.featured_media && curV.featured_media.preview_image);
        var src = (fimg && fimg.src)
                  || (priceEl && priceEl.closest('.apgo-product-section') && (priceEl.closest('.apgo-product-section').querySelector('.apgo-hero-visual img') || {}).src)
                  || confirmImageEl.getAttribute('src');
        if (src) {
          /* Cheap on mobile, still sharp in the 125px box on a 2x screen. */
          var sized = src.replace(/(\.[a-z]+)(\?|$)/i, '_320x$1$2');
          if (confirmImageEl.getAttribute('src') !== sized) confirmImageEl.setAttribute('src', sized);
        }
      }
      /* Stock indicator. Variants without tracked inventory have
         inventory_management === null; we hide the line in that case to
         avoid showing misleading "0 in stock". */
      if (confirmStockEl) {
        var tracked = curV.inventory_management != null;
        var qty = curV.inventory_quantity;
        function setStock(state, txt) {
          confirmStockEl.removeAttribute('hidden');
          confirmStockEl.setAttribute('data-stock-state', state);
          if (confirmStockTxtEl) confirmStockTxtEl.textContent = txt;
        }
        /* Order matters: check `available` first. A variant where Shopify
           reports available=false should ALWAYS read as Sold out — even if
           inventory_management isn't set (untracked) or qty isn't numeric. */
        if (isVariantSoldOut(curV)) {
          setStock('out', 'Sold out');
        } else if (!tracked || typeof qty !== 'number') {
          /* Tracked-but-unknown qty (or fully untracked) → safe default */
          setStock('in', 'In stock');
        } else if (qty <= 0) {
          setStock('out', 'Sold out');
        } else if (qty <= APGO_LOW_STOCK_THRESHOLD) {
          setStock('low', 'Only ' + qty + ' left in stock');
        } else {
          setStock('in', 'In stock');
        }
      }
    }
    /* Mirror the inline picker's currently-visible Variation section */
    if (confirmVariationEl) {
      var activeSection = document.querySelector('[data-apgo-cc-variation-sections] .apgo-cc-pdp__variation-section.is-active');
      if (activeSection) {
        confirmVariationEl.innerHTML = activeSection.innerHTML;
      } else {
        confirmVariationEl.innerHTML = '';
      }
    }

    /*
      Out-of-stock state for the modal's Add / Buy buttons. When the
      active variant is unavailable, both CTAs collapse to a single
      disabled "Out of stock" pill so the customer can't try to commit
      to a variant that Shopify will reject anyway.
    */
    if (confirmAddBtn || confirmBuyBtn) {
      var soldOut = isVariantSoldOut(curV);
      [confirmAddBtn, confirmBuyBtn].forEach(function (b) {
        if (!b) return;
        if (soldOut) {
          b.disabled = true;
          b.dataset.apgoOrigLabel = b.dataset.apgoOrigLabel || b.textContent.trim();
          b.textContent = 'Out of stock';
          b.classList.add('apgo-cc-pdp__cta--out');
        } else if (b.dataset.apgoOrigLabel) {
          b.disabled = false;
          b.textContent = b.dataset.apgoOrigLabel;
          b.classList.remove('apgo-cc-pdp__cta--out');
        }
      });
      if (confirmModal) confirmModal.setAttribute('data-out-of-stock', soldOut ? 'true' : 'false');
    }
  }

  /*
    Lock the variation block to the height of the TALLEST variant's section so
    switching variants doesn't cause the modal to grow/shrink. Measures once
    when the modal first opens (DOM has been laid out + fonts are ready) by
    temporarily swapping each section's HTML into the variation slot off-screen.
    Cached to a module-level flag so we only do this once.
  */
  var confirmVariationHeightLocked = false;
  function lockConfirmVariationHeight() {
    if (confirmVariationHeightLocked || !confirmVariationEl) return;
    var sections = document.querySelectorAll('[data-apgo-cc-variation-sections] .apgo-cc-pdp__variation-section');
    if (!sections.length) return;
    /* Save original content + styles so we can restore after measuring */
    var origHTML = confirmVariationEl.innerHTML;
    var origVisibility = confirmVariationEl.style.visibility;
    var maxH = 0;
    /* Measure each section by mounting it in the live slot (preserves the
       slot's actual width/font/padding) but hidden via visibility. */
    confirmVariationEl.style.visibility = 'hidden';
    sections.forEach(function (sec) {
      confirmVariationEl.innerHTML = sec.innerHTML;
      var h = confirmVariationEl.getBoundingClientRect().height;
      if (h > maxH) maxH = h;
    });
    confirmVariationEl.innerHTML = origHTML;
    confirmVariationEl.style.visibility = origVisibility;
    if (maxH > 0) {
      confirmVariationEl.style.minHeight = Math.ceil(maxH) + 'px';
      confirmVariationHeightLocked = true;
    }
  }

  function openConfirmModal(intent) {
    if (!confirmModal) return;
    /* Desktop uses inline CTA buttons in the form, not the modal. Guard here
       so any accidental call from buybar / API consumers no-ops on desktop. */
    if (window.matchMedia && window.matchMedia('(min-width: 1024px)').matches) return;
    /* Direct add: products whose buy bar carries data-apgo-cc-direct-add
       (snippets/apgo-cc-mobile-buybar.liquid, e.g. the 29-option
       Pocket-Friendly Deals) commit the variant chosen on the page straight
       away, without the sheet. A product with a free-gift picker keeps the
       sheet, because that is where the gifts are chosen on phones. */
    if (directAdd && !giftPickerActive) {
      commitDirect(intent === 'buy' ? 'buy' : 'add');
      return;
    }
    /* Intent values:
         'add'  → show only Add to cart
         'buy'  → show only Buy now
         'both' → show both buttons (used when the user taps the variant area)
       The CSS rule hides the non-matching button via data-intent. */
    var resolvedIntent = 'add';
    if (intent === 'buy') resolvedIntent = 'buy';
    else if (intent === 'both') resolvedIntent = 'both';
    confirmModal.setAttribute('data-intent', resolvedIntent);
    syncConfirmModal();
    /* Seed modal qty from the hidden form qty (default 1) so it isn't a fresh value each time */
    if (confirmQtyInput && qtyInput) confirmQtyInput.value = parseInt(qtyInput.value, 10) || 1;
    confirmModal.classList.add('is-open');
    confirmModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('apgo-cc-confirm-open');
    /* Lock variation block height to the tallest variant's section so switching
       variants doesn't bounce the modal layout. Done after open so the slot has
       its final laid-out width. requestAnimationFrame ensures we measure after
       the show transition has applied. */
    requestAnimationFrame(function () { lockConfirmVariationHeight(); });
  }
  function closeConfirmModal() {
    if (!confirmModal) return;
    confirmModal.classList.remove('is-open');
    confirmModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('apgo-cc-confirm-open');
  }
  /* Expose so the buybar JS (a separate file) can trigger the open */
  window.apgoOpenConfirmModal = openConfirmModal;
  window.apgoCloseConfirmModal = closeConfirmModal;

  /* Close interactions: X button, backdrop, Esc */
  confirmCloseEls.forEach(function (el) { el.addEventListener('click', closeConfirmModal); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && confirmModal && confirmModal.classList.contains('is-open')) closeConfirmModal();
  });

  /* Modal chip click → set the matching inline radio + run refreshVariant + re-sync modal */
  confirmGroups.forEach(function (g, gi) {
    g.querySelectorAll('[data-apgo-cc-confirm-chip]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var val = chip.getAttribute('data-option-value');
        var sourceGroup = form.querySelectorAll('[data-apgo-cc-option-group]')[gi];
        if (!sourceGroup) return;
        sourceGroup.querySelectorAll('input[type="radio"][data-apgo-cc-option-input]').forEach(function (r) {
          r.checked = (r.value === val);
        });
        refreshVariant(); /* propagates to chip is-active, price, image, Variation, etc. */
        syncConfirmModal();
      });
    });
  });

  /* Modal qty stepper */
  confirmQtyBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!confirmQtyInput) return;
      var n = parseInt(confirmQtyInput.value, 10) || 1;
      n += (btn.getAttribute('data-apgo-cc-confirm-qty') === 'up' ? 1 : -1);
      if (n < 1) n = 1;
      var max = maxFor(idInput && idInput.value);
      if (max && n > max) n = max;
      confirmQtyInput.value = n;
    });
  });

  /* Direct add from the buy bar (no sheet): same commit as the sheet, with the
     page's own quantity (1 unless something else set it). Buy now goes to the
     cart, like the sheet's Buy now. */
  var directAdd = !!document.querySelector('[data-apgo-cc-buybar][data-apgo-cc-direct-add]');
  function commitDirect(intent) {
    var trigger = document.querySelector(intent === 'buy' ? '[data-apgo-cc-buybar-checkout]' : '[data-apgo-cc-buybar-add]');
    addToCart({ btn: trigger, silent: intent === 'buy' }).then(function () {
      if (intent === 'buy') window.location.href = '/cart';
    }).catch(function (error) {
      handleCartFailure(error, intent);
    });
  }

  /* Modal Add / Buy — write the modal qty back into the hidden form qty, then commit */
  function commitFromConfirm(intent, triggerBtn) {
    if (qtyInput && confirmQtyInput) qtyInput.value = parseInt(confirmQtyInput.value, 10) || 1;
    addToCart({ btn: triggerBtn, silent: intent === 'buy' }).then(function () {
      closeConfirmModal();
      if (intent === 'buy') window.location.href = '/cart';
    }).catch(function (error) {
      handleCartFailure(error, intent);
    });
  }
  if (confirmAddBtn) confirmAddBtn.addEventListener('click', function () { commitFromConfirm('add', confirmAddBtn); });
  if (confirmBuyBtn) confirmBuyBtn.addEventListener('click', function () { commitFromConfirm('buy', confirmBuyBtn); });

  /* Whenever the inline picker refreshes (variant change from any source —
     chip click, image swipe, etc.) keep the modal mirrored. We wrap the
     existing refreshVariant so callers don't need to know about the modal. */
  var _origRefreshVariant = refreshVariant;
  refreshVariant = function () {
    _origRefreshVariant.apply(this, arguments);
    syncConfirmModal();
  };

  /* Initial sync (covers SSR-checked state) */
  refreshVariant();
})();

/*
  Image lightbox: hold the page still while it is open.
  The lightbox markup and open/close live in sections/apgo_product_page_v3.liquid
  (too large to edit). Opening only sets body { overflow: hidden }, but
  layout/theme.liquid gives html and body overflow-x: clip, so body's
  overflow no longer carries over to the page scroller and on iPhone the
  page kept scrolling behind the photo. While the lightbox has .active this
  locks the html scroller itself, drops one-finger drags on the lightbox,
  and on close puts the page back where it was: Safari still pans a
  pinch-zoomed page and ignores overflow: hidden while its toolbar is
  collapsed (and iOS 15 ignores it for touch altogether). Two-finger zoom,
  and panning a zoomed-in view, still work.

  The phone's back button closes the photo rather than leaving the page
  (Android, and the Facebook / Instagram in-app browsers ad visitors land
  in): opening adds a same-URL history entry; closing another way takes it
  back off.

  The lock is a class with its own !important rule rather than an inline
  style: apgo-cc-buybar.js writes html style.overflow, which would clear an
  inline lock, and the theme's html[scroll-lock] belongs to its dialogs and
  menu drawer, which remove it on their own.
*/
(function () {
  'use strict';
  var lightbox = document.getElementById('apgoImageLightbox');
  if (!lightbox || !('MutationObserver' in window)) return;
  var root = document.documentElement;
  var locked = false;
  var savedX = 0;
  var savedY = 0;

  var rule = document.createElement('style');
  rule.textContent = 'html.apgo-lightbox-lock { overflow-y: hidden !important; }';
  document.head.appendChild(rule);

  var historyEntry = false;

  function sync() {
    var open = lightbox.classList.contains('active');
    if (open === locked) return;
    locked = open;
    if (open) {
      savedX = window.pageXOffset;
      savedY = window.pageYOffset;
      root.classList.add('apgo-lightbox-lock');
      try {
        history.pushState({ apgoLightbox: true }, '');
        historyEntry = true;
      } catch (_) {}
      return;
    }
    root.classList.remove('apgo-lightbox-lock');
    if (historyEntry) {
      historyEntry = false;
      if (history.state && history.state.apgoLightbox) history.back();
    }
    if (Math.abs(window.pageYOffset - savedY) > 1 || Math.abs(window.pageXOffset - savedX) > 1) {
      /* Jump straight back: assets/base.css sets html { scroll-behavior: smooth }. */
      var prevBehavior = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(savedX, savedY);
      root.style.scrollBehavior = prevBehavior;
    }
  }
  new MutationObserver(sync).observe(lightbox, { attributes: true, attributeFilter: ['class'] });
  sync();

  window.addEventListener('popstate', function (e) {
    if (!historyEntry || (e.state && e.state.apgoLightbox)) return;
    historyEntry = false; /* the back press used our entry up */
    if (lightbox.classList.contains('active') && typeof window.apgoCloseLightbox === 'function') {
      window.apgoCloseLightbox();
    }
  });

  lightbox.addEventListener('touchmove', function (e) {
    if (!locked || e.touches.length !== 1) return;
    var vv = window.visualViewport;
    if (vv && vv.scale > 1.01) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
})();

/*
  Deal countdown — drives .apgo-cc-pdp__deal-timer
  Source:
    1) data-deal-end="<ISO>" → fixed end date/time. When reached, the badge hides.
    2) data-deal-evergreen-hours="<N>" → per-visitor evergreen countdown,
       restarts when localStorage entry first set; persists across reloads
       until N hours after first visit. Scoped per product id so different
       products have independent timers.
  Updates once per second; switches to "urgent" pulse animation in the
  final 60 minutes.
*/
(function () {
  'use strict';
  var timerEl = document.querySelector('[data-apgo-deal-timer]');
  if (!timerEl) return;
  var textEl = timerEl.querySelector('[data-apgo-deal-timer-text]') || timerEl;

  /*
    Resolve countdown end timestamp. Two modes:

    1) Per-product fixed-date (one-shot, preferred):
       - data-deal-end-ts  → Unix epoch seconds (most reliable)
       - data-deal-end-iso → ISO 8601 string (fallback)

    2) Weekly recurring (section editor baseline):
       - data-deal-weekday   → 0–6 (Sun=0…Sat=6)
       - data-deal-end-time  → "HH:MM" (24h, MY local)
       - data-deal-tz-offset → "+08:00"

    When a product has BOTH (fixed override + weekly baseline), we tick
    on the fixed date until it expires, then automatically downgrade to
    the weekly mode without the user seeing an empty slot.

    Returns 0 if the currently selected mode is unresolvable.
  */

  /* Does this element have fixed-date data? Set once on init, then
     flipped to false after the fixed-date phase expires. */
  var fixedAvailable = !!(timerEl.getAttribute('data-deal-end-ts') ||
                           timerEl.getAttribute('data-deal-end-iso'));
  var weeklyAvailable = (function () {
    var w = timerEl.getAttribute('data-deal-weekday');
    if (w === null || w === '') return false;
    var n = parseInt(w, 10);
    return !isNaN(n) && n >= 0 && n <= 6;
  })();

  /* Active mode — starts as fixed if available, falls back to weekly */
  var mode = fixedAvailable ? 'fixed' : (weeklyAvailable ? 'weekly' : 'none');

  function resolveFixedMs() {
    var tsAttr = timerEl.getAttribute('data-deal-end-ts');
    if (tsAttr) {
      var ts = parseInt(tsAttr, 10);
      if (!isNaN(ts) && ts > 0) return ts * 1000;
    }
    var isoAttr = timerEl.getAttribute('data-deal-end-iso');
    if (isoAttr) {
      var t = Date.parse(isoAttr);
      if (!isNaN(t)) return t;
    }
    return 0;
  }

  /* Normalize a merchant-typed HH:MM value.
     Accepts:  "23:59" | "23" (hour only, defaults minutes to 00) |
               "0"    | "00" | "6" (single-digit hours, padded)
     Rejects:  anything with letters or out-of-range hours/mins →
               falls back to a safe default so the timer never dies
               silently. */
  function normalizeHHMM(raw) {
    if (!raw) return '23:59';
    var s = String(raw).trim();
    if (!s) return '23:59';
    /* If there's no colon, treat the whole string as an hour and
       pad :00 for minutes. */
    if (s.indexOf(':') === -1) s = s + ':00';
    var parts = s.split(':');
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    if (isNaN(h) || h < 0 || h > 23) return '23:59';
    if (isNaN(m) || m < 0 || m > 59) m = 0;
    return (h < 10 ? '0' + h : String(h)) + ':' + (m < 10 ? '0' + m : String(m));
  }

  function resolveWeeklyMs() {
    var tz = timerEl.getAttribute('data-deal-tz-offset') || '+08:00';
    var time = normalizeHHMM(timerEl.getAttribute('data-deal-end-time'));
    var weekdayAttr = timerEl.getAttribute('data-deal-weekday');
    if (weekdayAttr === null || weekdayAttr === '') return 0;
    var targetDow = parseInt(weekdayAttr, 10);
    if (isNaN(targetDow) || targetDow < 0 || targetDow > 6) return 0;

    /* Today's date components describing MY local date */
    var nowMs = Date.now();
    var myNow = new Date(nowMs + 8 * 3600 * 1000);
    var y = myNow.getUTCFullYear();
    var m = myNow.getUTCMonth();
    var d = myNow.getUTCDate();
    var dow = myNow.getUTCDay(); /* 0=Sun … 6=Sat */

    function fmtDate(yr, mn, dy) {
      var t = new Date(Date.UTC(yr, mn, dy));
      return t.getUTCFullYear() + '-' +
             String(t.getUTCMonth() + 1).padStart(2, '0') + '-' +
             String(t.getUTCDate()).padStart(2, '0');
    }

    var addDays = (targetDow - dow + 7) % 7;
    /* Same weekday today → check if HH:MM already passed; if so skip a week */
    if (addDays === 0) {
      var todayISO = fmtDate(y, m, d) + 'T' + time + ':00' + tz;
      if (Date.parse(todayISO) <= Date.now()) addDays = 7;
    }
    var iso = fmtDate(y, m, d + addDays) + 'T' + time + ':00' + tz;
    var t = Date.parse(iso);
    return isNaN(t) ? 0 : t;
  }

  /* Single resolver that respects the currently-active mode */
  function resolveEndMs() {
    if (mode === 'fixed')  return resolveFixedMs();
    if (mode === 'weekly') return resolveWeeklyMs();
    return 0;
  }

  /* If the fixed date has already passed at page load, skip straight
     to weekly without showing a 0:00:00 frame. */
  if (mode === 'fixed') {
    var initMs = resolveFixedMs();
    if (!initMs || initMs - Date.now() <= 0) {
      mode = weeklyAvailable ? 'weekly' : 'none';
    }
  }
  if (mode === 'none') { timerEl.setAttribute('hidden', ''); return; }

  var endMs = resolveEndMs();
  if (!endMs) { timerEl.setAttribute('hidden', ''); return; }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function render() {
    var diff = endMs - Date.now();
    if (diff <= 0) {
      if (mode === 'fixed') {
        /* Fixed-date expired → automatically downgrade to weekly so the
           timer keeps ticking with the section editor's baseline. */
        if (weeklyAvailable) {
          mode = 'weekly';
          endMs = resolveWeeklyMs();
          if (!endMs) { timerEl.setAttribute('hidden', ''); return false; }
          diff = endMs - Date.now();
        } else {
          timerEl.setAttribute('hidden', '');
          return false;
        }
      } else if (mode === 'weekly') {
        /* Weekly / rolling mode — roll forward to the next cycle and keep ticking */
        endMs = resolveEndMs();
        if (!endMs) { timerEl.setAttribute('hidden', ''); return false; }
        diff = endMs - Date.now();
        if (diff <= 0) { timerEl.setAttribute('hidden', ''); return false; }
      } else {
        /* Fixed-date deal that has ended — hide the badge */
        timerEl.setAttribute('hidden', '');
        return false;
      }
    }
    var totalSec = Math.floor(diff / 1000);
    var days = Math.floor(totalSec / 86400);
    var hours = Math.floor((totalSec % 86400) / 3600);
    var mins  = Math.floor((totalSec % 3600) / 60);
    var secs  = totalSec % 60;
    var str;
    if (days > 0) {
      str = days + 'd ' + pad(hours) + ':' + pad(mins) + ':' + pad(secs);
    } else {
      str = pad(hours) + ':' + pad(mins) + ':' + pad(secs);
    }
    textEl.textContent = str;
    /* Final hour → pulsing urgent animation */
    timerEl.setAttribute('data-urgent', diff < 3600 * 1000 ? 'true' : 'false');
    return true;
  }

  if (render()) {
    setInterval(render, 1000);
  }
})();
