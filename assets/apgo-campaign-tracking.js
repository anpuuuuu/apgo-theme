(function () {
  'use strict';

  if (window.apgoCampaignTrackingLoaded) return;
  window.apgoCampaignTrackingLoaded = true;

  var campaignId = 'golden_bull_award';
  var entryStorageKey = 'apgo_campaign_entry';
  var publishQueue = [];
  var publishAttempts = 0;
  var publishTimer = null;
  var gaQueue = [];
  var gaAttempts = 0;
  var gaTimer = null;
  // GA4 ends a session after 30 minutes without a hit; an exit event sent
  // later opens a new session with no traffic source, so it is skipped.
  var EXIT_IDLE_LIMIT = 25 * 60 * 1000;
  var lastHitAt = Date.now();
  // Same item IDs as the Shopify Google app (shopify_<target country>_
  // <product>_<variant>), so banner and card events match its cart and
  // checkout items in GA4.
  var GOOGLE_ITEM_PREFIX = 'shopify_ZZ_';
  // Banners clicked before an order, on this cart attribute (order page →
  // Additional details). The list restarts when the cart changes.
  var PROMO_ATTRIBUTE = 'apgo_promo_clicked';
  var PROMO_LIMIT = 8;

  function compact(payload) {
    var result = {};
    Object.keys(payload || {}).forEach(function (key) {
      var value = payload[key];
      if (value !== undefined && value !== null && value !== '') {
        result[key] = value;
      }
    });
    return result;
  }

  function flushQueue() {
    var analytics = window.Shopify && window.Shopify.analytics;
    if (analytics && typeof analytics.publish === 'function') {
      var queued = publishQueue.splice(0);
      queued.forEach(function (item) {
        try {
          var published = analytics.publish(item.name, item.data);
          if (published && typeof published.catch === 'function') {
            published.catch(function () {});
          }
        } catch (error) {}
      });
      publishAttempts = 0;
      publishTimer = null;
      return;
    }

    publishAttempts += 1;
    if (publishAttempts < 30 && publishQueue.length > 0) {
      publishTimer = window.setTimeout(flushQueue, 200);
    } else {
      publishQueue.length = 0;
      publishTimer = null;
    }
  }

  function publish(name, data) {
    var privacy = window.apgoTelemetryPrivacy;
    if (!privacy) return;
    lastHitAt = Date.now();
    var payload = compact(privacy.payload(Object.assign({
      campaign_id: campaignId,
      page_path: window.location.pathname,
      page_location: window.location.href
    }, data || {})));

    publishQueue.push({ name: name, data: payload });
    if (!publishTimer) flushQueue();
    queueGaEvent(name, payload);

    try {
      window.dispatchEvent(new CustomEvent('apgo:campaign-event', {
        detail: { name: name, data: payload }
      }));
    } catch (error) {}
  }

  function googleItemId(productId, variantId) {
    if (!productId) return undefined;
    return variantId ? GOOGLE_ITEM_PREFIX + productId + '_' + variantId : String(productId);
  }

  function cartToken() {
    try {
      var match = /(?:^|;\s*)cart=([^;]*)/.exec(document.cookie || '');
      return match ? decodeURIComponent(match[1]).split('?')[0] : '';
    } catch (error) {
      return '';
    }
  }

  function rememberPromotionClick(promotionId) {
    var id = String(promotionId || '').replace(/[^A-Za-z0-9_.:-]+/g, '_').slice(0, 80);
    if (!id || typeof window.fetch !== 'function') return;
    var token = cartToken();
    var saved = {};
    try {
      saved = JSON.parse(window.localStorage.getItem(PROMO_ATTRIBUTE) || '{}') || {};
    } catch (error) {}
    var ids = Array.isArray(saved.ids) ? saved.ids : [];
    if (saved.cart && saved.cart !== token) ids = [];
    ids = ids.filter(function (entry) { return entry !== id; });
    ids.push(id);
    ids = ids.slice(-PROMO_LIMIT);
    try {
      window.localStorage.setItem(PROMO_ATTRIBUTE, JSON.stringify({ cart: token, ids: ids }));
    } catch (error) {}
    var attributes = {};
    attributes[PROMO_ATTRIBUTE] = ids.join(', ');
    try {
      // keepalive lets the write finish while the click opens the next page.
      var sent = window.fetch('/cart/update.js', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ attributes: attributes })
      });
      if (sent && typeof sent.catch === 'function') sent.catch(function () {});
    } catch (error) {}
  }

  // Event-page Add to cart / Buy now (assets/apgo-event-cart.js) call this
  // once the item is in the cart, so orders bought with those buttons also
  // show the block they came from.
  window.apgoRememberPromotion = rememberPromotionClick;

  // GA4 reads these event parameters as where the visit came from: homepage
  // events (source: 'homepage') turned ad visits into "homepage / (not set)",
  // and every event page's campaign_id started a "(not set)" visit. GA4 gets
  // them as apgo_*; the Shopify event keeps the original names.
  var GA_TRAFFIC_KEYS = [
    'source', 'medium', 'campaign', 'term', 'content', 'campaign_id',
    'campaign_name', 'campaign_source', 'campaign_medium', 'campaign_term',
    'campaign_content'
  ];

  // GA4 fills page_location / page_referrer / page_title itself. Ours are
  // path only (privacy filter), and sending them left these events without
  // a hostname in GA4 (about 113,000 in December, found 2026-12-29). GA4
  // gets the referrer path as apgo_referrer_path; the Shopify event keeps
  // all three.
  var GA_PAGE_KEYS = ['page_location', 'page_referrer', 'page_title'];

  function gaEvent(name, payload) {
    var params = Object.assign({}, payload);
    var eventName = name;
    var promotionItem;
    GA_TRAFFIC_KEYS.forEach(function (key) {
      if (!(key in params)) return;
      params['apgo_' + key] = params[key];
      delete params[key];
    });
    if (params.page_referrer) params.apgo_referrer_path = params.page_referrer;
    GA_PAGE_KEYS.forEach(function (key) {
      delete params[key];
    });

    if (name === 'apgo_promotion_view') {
      eventName = 'view_promotion';
      params.creative_name = payload.promotion_name;
      params.creative_slot = payload.section_id || payload.placement || 'hero';
      promotionItem = compact({
        promotion_id: payload.promotion_id,
        promotion_name: payload.promotion_name,
        creative_name: payload.promotion_name,
        creative_slot: params.creative_slot,
        item_id: googleItemId(payload.product_id, payload.variant_id),
        item_name: payload.product_name
      });
      params.items = [promotionItem];
    } else if (name === 'apgo_promotion_click') {
      eventName = 'select_promotion';
      params.creative_name = payload.promotion_name;
      params.creative_slot = payload.section_id || payload.placement || 'hero';
      promotionItem = compact({
        promotion_id: payload.promotion_id,
        promotion_name: payload.promotion_name,
        creative_name: payload.promotion_name,
        creative_slot: params.creative_slot,
        item_id: googleItemId(payload.product_id, payload.variant_id),
        item_name: payload.product_name
      });
      params.items = [promotionItem];
    } else if (name === 'apgo_product_click') {
      eventName = 'select_item';
      params.item_list_id = payload.section_id;
      params.item_list_name = payload.section_name;
      params.items = [{
        item_id: googleItemId(payload.product_id, payload.variant_id),
        item_name: payload.product_name,
        item_variant: payload.variant_id,
        index: payload.card_position
      }];
    } else if (name === 'apgo_item_list_view') {
      eventName = 'view_item_list';
      params.item_list_id = payload.section_id;
      params.item_list_name = payload.section_name;
      params.items = payload.items;
    } else if (name === 'apgo_campaign_exit') {
      params.transport_type = 'beacon';
    }

    return { name: eventName, params: compact(params) };
  }

  function flushGaQueue() {
    if (typeof window.gtag === 'function') {
      var queued = gaQueue.splice(0);
      queued.forEach(function (item) {
        try {
          window.gtag('event', item.name, item.params);
        } catch (error) {}
      });
      gaAttempts = 0;
      gaTimer = null;
      return;
    }

    gaAttempts += 1;
    if (gaAttempts < 50 && gaQueue.length > 0) {
      gaTimer = window.setTimeout(flushGaQueue, 200);
    } else {
      gaQueue.length = 0;
      gaTimer = null;
    }
  }

  function queueGaEvent(name, payload) {
    gaQueue.push(gaEvent(name, payload));
    if (!gaTimer) flushGaQueue();
  }

  function writeEntrySource(source, placement) {
    try {
      window.sessionStorage.setItem(entryStorageKey, JSON.stringify({
        source: source,
        placement: placement,
        timestamp: Date.now()
      }));
    } catch (error) {}
  }

  function readEntrySource() {
    try {
      var raw = window.sessionStorage.getItem(entryStorageKey);
      if (!raw) return {};
      window.sessionStorage.removeItem(entryStorageKey);
      var stored = JSON.parse(raw);
      if (!stored || Date.now() - stored.timestamp > 30 * 60 * 1000) return {};
      return {
        entry_source: stored.source,
        entry_placement: stored.placement
      };
    } catch (error) {
      return {};
    }
  }

  function getCampaignContext(root) {
    return {
      market: root.getAttribute('data-market'),
      currency: root.getAttribute('data-currency')
    };
  }

  function getSectionContext(element) {
    var section = element && element.closest
      ? element.closest('[data-apgo-campaign-section]')
      : null;
    return {
      section_id: section && section.getAttribute('data-section-id'),
      section_name: section && section.getAttribute('data-section-name'),
      section_position: section && Number(section.getAttribute('data-section-position'))
    };
  }

  function getProductContext(element) {
    var card = element && element.closest
      ? element.closest('.apgo-event-listing-card')
      : null;
    if (!card) {
      var linkedZone = element && element.closest
        ? element.closest('.apgo-event-linked-banner-zone')
        : null;
      return {
        product_id: linkedZone && linkedZone.getAttribute('data-product-id'),
        product_name: linkedZone && linkedZone.getAttribute('data-product-name'),
        product_handle: linkedZone && linkedZone.getAttribute('data-product-handle'),
        variant_id: (element && element.getAttribute && element.getAttribute('data-variant-id')) ||
          (linkedZone && linkedZone.getAttribute('data-apgo-track-variant-id'))
      };
    }
    return {
      product_id: card.getAttribute('data-product-id'),
      product_name: card.getAttribute('data-product-name'),
      product_handle: card.getAttribute('data-product-handle'),
      variant_id: card.getAttribute('data-variant-id'),
      card_position: Number(card.getAttribute('data-card-position'))
    };
  }

  function initHomepageLinks(scope) {
    var links = scope.querySelectorAll('[data-apgo-homepage-campaign-link]');
    var viewObserver = null;
    if ('IntersectionObserver' in window) {
      viewObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.5) return;
          var link = entry.target;
          if (link.getAttribute('data-apgo-homepage-view-recorded') === 'true') return;
          link.setAttribute('data-apgo-homepage-view-recorded', 'true');
          publish('apgo_homepage_campaign_view', {
            campaign_id: 'homepage',
            source: 'homepage',
            placement: link.getAttribute('data-campaign-placement') || 'homepage_carousel',
            promotion_id: link.getAttribute('data-campaign-promotion-id'),
            promotion_name: link.getAttribute('data-campaign-promotion-name'),
            slide_position: Number(link.getAttribute('data-slide-position')),
            destination_path: link.getAttribute('href')
          });
          viewObserver.unobserve(link);
        });
      }, { threshold: [0.5] });
    }

    Array.prototype.forEach.call(links, function (link) {
      if (link.getAttribute('data-apgo-tracking-ready') === 'true') return;
      link.setAttribute('data-apgo-tracking-ready', 'true');
      if (viewObserver) {
        viewObserver.observe(link);
      } else if (link.getAttribute('data-slide-position') === '1') {
        link.setAttribute('data-apgo-homepage-view-recorded', 'true');
        publish('apgo_homepage_campaign_view', {
          campaign_id: 'homepage',
          source: 'homepage',
          placement: link.getAttribute('data-campaign-placement') || 'homepage_carousel',
          promotion_id: link.getAttribute('data-campaign-promotion-id'),
          promotion_name: link.getAttribute('data-campaign-promotion-name'),
          slide_position: Number(link.getAttribute('data-slide-position')),
          destination_path: link.getAttribute('href')
        });
      }
      link.addEventListener('click', function () {
        var placement = link.getAttribute('data-campaign-placement') || 'homepage_carousel';
        writeEntrySource('homepage_carousel', placement);
        rememberPromotionClick(link.getAttribute('data-campaign-promotion-id') || link.getAttribute('data-campaign-promotion-name'));
        publish('apgo_homepage_campaign_click', {
          campaign_id: 'homepage',
          source: 'homepage',
          placement: placement,
          promotion_id: link.getAttribute('data-campaign-promotion-id'),
          promotion_name: link.getAttribute('data-campaign-promotion-name'),
          slide_position: Number(link.getAttribute('data-slide-position')),
          destination_path: link.getAttribute('href')
        });
      });
    });
  }

  /* Homepage product rows (sections/apgo-home-rail.liquid): GA4
     view_item_list once a row is on screen, select_item when a card is
     opened, plus which card button was used. No campaign root needed. */
  function getHomeItemContext(card) {
    return {
      product_id: card.getAttribute('data-product-id'),
      product_name: card.getAttribute('data-product-name'),
      product_handle: card.getAttribute('data-product-handle'),
      variant_id: card.getAttribute('data-variant-id'),
      card_position: Number(card.getAttribute('data-card-position'))
    };
  }

  function initHomepageLists(scope) {
    var lists = scope.querySelectorAll('[data-apgo-home-list]');
    Array.prototype.forEach.call(lists, function (list) {
      if (list.getAttribute('data-apgo-tracking-ready') === 'true') return;
      list.setAttribute('data-apgo-tracking-ready', 'true');
      var listContext = {
        campaign_id: 'homepage',
        source: 'homepage',
        section_id: list.getAttribute('data-list-id'),
        section_name: list.getAttribute('data-list-name')
      };

      function recordView() {
        if (list.getAttribute('data-apgo-list-view-recorded') === 'true') return;
        var cards = list.querySelectorAll('[data-apgo-home-item]');
        if (!cards.length) return;
        list.setAttribute('data-apgo-list-view-recorded', 'true');
        var items = Array.prototype.map.call(cards, function (card) {
          var item = getHomeItemContext(card);
          return compact({
            item_id: googleItemId(item.product_id, item.variant_id),
            item_name: item.product_name,
            index: item.card_position,
            item_list_id: listContext.section_id,
            item_list_name: listContext.section_name
          });
        });
        publish('apgo_item_list_view', Object.assign({}, listContext, {
          item_count: items.length,
          items: items
        }));
      }

      if ('IntersectionObserver' in window) {
        var observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            recordView();
          });
        }, { threshold: 0.4 });
        observer.observe(list);
      } else {
        recordView();
      }

      list.addEventListener('click', function (event) {
        var target = event.target;
        if (!(target instanceof Element)) return;
        var card = target.closest('[data-apgo-home-item]');
        if (!card) return;
        var payload = Object.assign({}, listContext, getHomeItemContext(card));
        var cta = target.closest('.apgo-hp-card__btn');
        if (cta) {
          var ctaType = 'view_product';
          if (cta.hasAttribute('data-apgo-quick-add-variant')) {
            ctaType = 'add_to_cart';
          } else if (cta.hasAttribute('data-apgo-collection-drawer-open')) {
            ctaType = 'choose_options';
          }
          publish('apgo_home_card_cta_click', Object.assign({}, payload, { cta_type: ctaType }));
          if (ctaType !== 'view_product') return;
        }
        var link = target.closest('a[href]');
        if (link) {
          publish('apgo_product_click', Object.assign({}, payload, {
            destination_path: link.getAttribute('href')
          }));
        }
      });
    });
  }

  /* Homepage category tiles (sections/apgo-home-categories.liquid). */
  function initHomepageCategories(scope) {
    var tiles = scope.querySelectorAll('[data-apgo-home-category]');
    Array.prototype.forEach.call(tiles, function (tile) {
      if (tile.getAttribute('data-apgo-tracking-ready') === 'true') return;
      tile.setAttribute('data-apgo-tracking-ready', 'true');
      tile.addEventListener('click', function () {
        publish('apgo_home_category_click', {
          campaign_id: 'homepage',
          source: 'homepage',
          category_handle: tile.getAttribute('data-category-handle'),
          category_name: tile.getAttribute('data-category-name'),
          position: Number(tile.getAttribute('data-position')),
          destination_path: tile.getAttribute('href')
        });
      });
    });
  }

  function initSectionViews(root, context) {
    var sections = root.querySelectorAll('[data-apgo-campaign-section]');
    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(sections, function (section) {
        publish('apgo_campaign_section_view', Object.assign({}, context, getSectionContext(section), {
          promotion_id: section.getAttribute('data-promotion-id'),
          promotion_name: section.getAttribute('data-section-name')
        }));
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) return;
        var section = entry.target;
        if (section.getAttribute('data-apgo-view-recorded') === 'true') return;
        section.setAttribute('data-apgo-view-recorded', 'true');
        publish('apgo_campaign_section_view', Object.assign({}, context, getSectionContext(section), {
          promotion_id: section.getAttribute('data-promotion-id'),
          promotion_name: section.getAttribute('data-section-name')
        }));
        observer.unobserve(section);
      });
    }, { threshold: [0.5] });

    Array.prototype.forEach.call(sections, function (section) {
      observer.observe(section);
    });
  }

  function initPromotionViews(scope, context) {
    var links = scope.querySelectorAll('[data-apgo-campaign-promotion-link]');
    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(links, function (link) {
        if (link.getAttribute('data-apgo-promotion-view-recorded') === 'true') return;
        link.setAttribute('data-apgo-promotion-view-recorded', 'true');
        publish('apgo_promotion_view', Object.assign(
          {},
          context,
          getSectionContext(link),
          getProductContext(link),
          {
            promotion_id: link.getAttribute('data-promotion-id'),
            promotion_name: link.getAttribute('data-promotion-name')
          }
        ));
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) return;
        var link = entry.target;
        if (link.getAttribute('data-apgo-promotion-view-recorded') === 'true') return;
        link.setAttribute('data-apgo-promotion-view-recorded', 'true');
        publish('apgo_promotion_view', Object.assign(
          {},
          context,
          getSectionContext(link),
          getProductContext(link),
          {
            promotion_id: link.getAttribute('data-promotion-id'),
            promotion_name: link.getAttribute('data-promotion-name')
          }
        ));
        observer.unobserve(link);
      });
    }, { threshold: [0.5] });

    Array.prototype.forEach.call(links, function (link) {
      observer.observe(link);
    });
  }

  function initCampaignEngagement(root, context) {
    if (root.getAttribute('data-apgo-engagement-ready') === 'true') return;
    root.setAttribute('data-apgo-engagement-ready', 'true');

    var activeSeconds = 0;
    var maxScrollPercent = 0;
    var hadInteraction = false;
    var exitRecorded = false;
    var milestones = {
      3: 'apgo_campaign_3s',
      10: 'apgo_campaign_10s',
      30: 'apgo_campaign_30s',
      60: 'apgo_campaign_60s'
    };

    function updateScrollDepth() {
      var scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      maxScrollPercent = Math.max(
        maxScrollPercent,
        Math.min(100, Math.round((window.scrollY / scrollable) * 100))
      );
    }

    function recordInteraction() {
      hadInteraction = true;
    }

    function recordExit() {
      if (exitRecorded) return;
      exitRecorded = true;
      if (Date.now() - lastHitAt > EXIT_IDLE_LIMIT) return;
      var bucket = 'under_3_seconds';
      if (activeSeconds >= 60) {
        bucket = '60_seconds_or_more';
      } else if (activeSeconds >= 30) {
        bucket = '30_to_59_seconds';
      } else if (activeSeconds >= 10) {
        bucket = '10_to_29_seconds';
      } else if (activeSeconds >= 3) {
        bucket = '3_to_9_seconds';
      }
      updateScrollDepth();
      publish('apgo_campaign_exit', Object.assign({}, context, {
        active_seconds: activeSeconds,
        visit_duration_bucket: bucket,
        max_scroll_percent: maxScrollPercent,
        had_interaction: hadInteraction ? 'yes' : 'no'
      }));
    }

    var timer = window.setInterval(function () {
      if (document.hidden) return;
      activeSeconds += 1;
      if (milestones[activeSeconds]) {
        publish(milestones[activeSeconds], Object.assign({}, context, {
          engagement_seconds: activeSeconds
        }));
      }
    }, 1000);

    window.addEventListener('scroll', updateScrollDepth, { passive: true });
    window.addEventListener('pointerdown', recordInteraction, { passive: true });
    window.addEventListener('keydown', recordInteraction);
    window.addEventListener('pagehide', function () {
      window.clearInterval(timer);
      recordExit();
    }, { once: true });
  }

  function initCarouselTracking(root, context) {
    var viewports = root.querySelectorAll('[data-apgo-scroll-viewport]');
    Array.prototype.forEach.call(viewports, function (viewport) {
      if (viewport.getAttribute('data-apgo-campaign-ready') === 'true') return;
      var track = viewport.querySelector('[data-apgo-scroll-track]');
      if (!track) return;

      viewport.setAttribute('data-apgo-campaign-ready', 'true');
      var sectionContext = getSectionContext(viewport);
      var cardsTotal = track.querySelectorAll('.apgo-event-scroll-zone__card').length;
      var milestones = [25, 50, 75, 100];
      var recorded = {};
      var started = false;
      var inputMethod = '';
      var initialScrollLeft = track.scrollLeft;
      var frame = 0;

      function recordStart(method) {
        if (started) return;
        started = true;
        publish('apgo_carousel_start', Object.assign({}, context, sectionContext, {
          input_method: method || 'scroll',
          cards_total: cardsTotal
        }));
      }

      function recordProgress() {
        frame = 0;
        var maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        if (maxScroll <= 8) return;
        var distance = Math.abs(track.scrollLeft - initialScrollLeft);
        if (distance > 4) recordStart(inputMethod || 'scroll');
        var percent = Math.min(100, Math.max(0, Math.round((track.scrollLeft / maxScroll) * 100)));

        milestones.forEach(function (milestone) {
          if (percent < milestone || recorded[milestone]) return;
          recorded[milestone] = true;
          publish('apgo_carousel_progress', Object.assign({}, context, sectionContext, {
            progress_percent: milestone,
            input_method: inputMethod || 'scroll',
            cards_total: cardsTotal
          }));
          if (milestone === 100) {
            publish('apgo_carousel_complete', Object.assign({}, context, sectionContext, {
              input_method: inputMethod || 'scroll',
              cards_total: cardsTotal
            }));
          }
        });
      }

      track.addEventListener('pointerdown', function (event) {
        inputMethod = event.pointerType === 'touch' ? 'swipe' : 'drag';
        initialScrollLeft = track.scrollLeft;
      }, { passive: true });
      track.addEventListener('touchstart', function () {
        inputMethod = 'swipe';
        initialScrollLeft = track.scrollLeft;
      }, { passive: true });
      track.addEventListener('wheel', function () {
        inputMethod = 'wheel';
        initialScrollLeft = track.scrollLeft;
      }, { passive: true });
      track.addEventListener('scroll', function () {
        if (!frame) frame = window.requestAnimationFrame(recordProgress);
      }, { passive: true });

      var previousButton = viewport.querySelector('[data-apgo-scroll-previous]');
      var nextButton = viewport.querySelector('[data-apgo-scroll-next]');
      [
        { button: previousButton, direction: 'previous' },
        { button: nextButton, direction: 'next' }
      ].forEach(function (control) {
        if (!control.button) return;
        control.button.addEventListener('click', function () {
          inputMethod = control.direction + '_arrow';
          initialScrollLeft = track.scrollLeft;
          recordStart(inputMethod);
          publish('apgo_carousel_arrow_click', Object.assign({}, context, sectionContext, {
            direction: control.direction,
            cards_total: cardsTotal
          }));
        });
      });
    });
  }

  function initGalleryTracking(scope) {
    var rails = scope.querySelectorAll('[data-apgo-gallery-rail][data-apgo-gallery-section-id]');
    if (!rails.length) return;

    var campaignRoot = document.querySelector('[data-apgo-campaign-root]');
    var baseContext = campaignRoot ? getCampaignContext(campaignRoot) : {};

    Array.prototype.forEach.call(rails, function (track) {
      if (track.getAttribute('data-apgo-gallery-tracking-ready') === 'true') return;
      track.setAttribute('data-apgo-gallery-tracking-ready', 'true');

      var sectionContext = {
        section_id: track.getAttribute('data-apgo-gallery-section-id'),
        section_name: track.getAttribute('data-apgo-gallery-section-name'),
        section_position: Number(track.getAttribute('data-apgo-gallery-section-position')) || undefined
      };
      var cardsTotal = track.querySelectorAll('.apgo-gallery__card').length;
      var milestones = [25, 50, 75, 100];
      var recorded = {};
      var started = false;
      var inputMethod = '';
      var initialScrollLeft = track.scrollLeft;
      var frame = 0;

      function recordStart(method) {
        if (started) return;
        started = true;
        publish('apgo_carousel_start', Object.assign({}, baseContext, sectionContext, {
          input_method: method || 'scroll',
          cards_total: cardsTotal
        }));
      }

      function recordProgress() {
        frame = 0;
        var maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
        if (maxScroll <= 8) return;
        var distance = Math.abs(track.scrollLeft - initialScrollLeft);
        if (distance > 4) recordStart(inputMethod || 'scroll');
        var percent = Math.min(100, Math.max(0, Math.round((track.scrollLeft / maxScroll) * 100)));

        milestones.forEach(function (milestone) {
          if (percent < milestone || recorded[milestone]) return;
          recorded[milestone] = true;
          publish('apgo_carousel_progress', Object.assign({}, baseContext, sectionContext, {
            progress_percent: milestone,
            input_method: inputMethod || 'scroll',
            cards_total: cardsTotal
          }));
          if (milestone === 100) {
            publish('apgo_carousel_complete', Object.assign({}, baseContext, sectionContext, {
              input_method: inputMethod || 'scroll',
              cards_total: cardsTotal
            }));
          }
        });
      }

      track.addEventListener('pointerdown', function (event) {
        inputMethod = event.pointerType === 'touch' ? 'swipe' : 'drag';
        initialScrollLeft = track.scrollLeft;
      }, { passive: true });
      track.addEventListener('touchstart', function () {
        inputMethod = 'swipe';
        initialScrollLeft = track.scrollLeft;
      }, { passive: true });
      track.addEventListener('wheel', function () {
        inputMethod = 'wheel';
        initialScrollLeft = track.scrollLeft;
      }, { passive: true });
      track.addEventListener('scroll', function () {
        if (!frame) frame = window.requestAnimationFrame(recordProgress);
      }, { passive: true });

      var shell = track.closest('[data-apgo-gallery-rail-shell]');
      var previousButton = shell ? shell.querySelector('[data-apgo-gallery-rail-previous]') : null;
      var nextButton = shell ? shell.querySelector('[data-apgo-gallery-rail-next]') : null;
      [
        { button: previousButton, direction: 'previous' },
        { button: nextButton, direction: 'next' }
      ].forEach(function (control) {
        if (!control.button) return;
        control.button.addEventListener('click', function () {
          inputMethod = control.direction + '_arrow';
          initialScrollLeft = track.scrollLeft;
          recordStart(inputMethod);
          publish('apgo_carousel_arrow_click', Object.assign({}, baseContext, sectionContext, {
            direction: control.direction,
            cards_total: cardsTotal
          }));
        });
      });
    });
  }

  function initCampaignClicks(root, context) {
    document.addEventListener('click', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;

      var promotionLink = target.closest('[data-apgo-campaign-promotion-link]');
      if (promotionLink) {
        rememberPromotionClick(promotionLink.getAttribute('data-promotion-id') || promotionLink.getAttribute('data-promotion-name'));
        publish('apgo_promotion_click', Object.assign(
          {},
          context,
          getSectionContext(promotionLink),
          getProductContext(promotionLink),
          {
            promotion_id: promotionLink.getAttribute('data-promotion-id'),
            promotion_name: promotionLink.getAttribute('data-promotion-name'),
            destination_path: promotionLink.getAttribute('href')
          }
        ));
        return;
      }

      var cta = target.closest(
        '.apgo-event-listing-card__btn--add,' +
        '.apgo-event-listing-card__btn--buy,' +
        '.apgo-event-featured-banner__btn--add,' +
        '.apgo-event-featured-banner__btn--buy,' +
        '.apgo-event-linked-banner-zone__button--add,' +
        '.apgo-event-linked-banner-zone__button--buy'
      );
      if (cta) {
        var ctaType = cta.className.indexOf('--buy') !== -1 ? 'buy_now' : 'add_to_cart';
        publish('apgo_campaign_cta_click', Object.assign(
          {},
          context,
          getSectionContext(cta),
          getProductContext(cta),
          { cta_type: ctaType }
        ));
        return;
      }

      var productLink = target.closest('.apgo-event-listing-card a');
      if (productLink) {
        publish('apgo_product_click', Object.assign(
          {},
          context,
          getSectionContext(productLink),
          getProductContext(productLink),
          { destination_path: productLink.getAttribute('href') }
        ));
      }
    });

    window.addEventListener('apgo:cart-error', function (event) {
      publish('apgo_cart_error', Object.assign({}, context, event.detail || {}));
    });
  }

  function initCampaignPage(scope) {
    var root = scope.querySelector('[data-apgo-campaign-root]');
    if (!root || root.getAttribute('data-apgo-campaign-initialized') === 'true') return;
    root.setAttribute('data-apgo-campaign-initialized', 'true');

    campaignId = root.getAttribute('data-campaign-id') || campaignId;

    var context = getCampaignContext(root);
    publish('apgo_campaign_view', Object.assign(
      {},
      context,
      readEntrySource(),
      { page_referrer: document.referrer }
    ));
    initCampaignEngagement(root, context);
    initSectionViews(root, context);
    initPromotionViews(document, context);
    initCarouselTracking(root, context);
    initCampaignClicks(root, context);
  }

  function init(scope) {
    var target = scope && scope.querySelectorAll ? scope : document;
    initHomepageLinks(target);
    initHomepageLists(target);
    initHomepageCategories(target);
    initGalleryTracking(target);
    initCampaignPage(target);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      init(document);
    });
  } else {
    init(document);
  }

  document.addEventListener('shopify:section:load', function (event) {
    init(event.target);
  });
})();
