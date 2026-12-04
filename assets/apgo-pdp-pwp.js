/*
 * PWP cards on v3 product pages (snippets/apgo-pdp-pwp.liquid).
 *
 * Each card's Add button puts only that PWP item in the cart (quantity 1)
 * with the hidden line property _apgo_pwp_max, which the cart uses to cap
 * the line (snippets/cart-products.liquid). The PWP price itself comes from
 * an AIOD discount; nothing here changes prices.
 *
 * Add stays off ("Add the coating first") until one of the card's coatings
 * (data-needs, product ids) or one of the block's extra options
 * (data-needs-variants, variant ids, e.g. the Glass set's 4th Anniversary
 * option but not its plain one) is in the cart.
 *
 * The card shows how many are already in the cart ("1 of 2 in your cart")
 * and turns the button off at the limit. It reads /cart.js once on load and
 * again after each add or any cart:updated event.
 *
 * Header count, toasts: window.apgoSyncCartUi / apgoShowCartToast /
 * apgoShowCartErrorToast from assets/apgo-cc-pdp-picker.js, with a plain
 * fallback if that script has not run.
 */
(function () {
  var root = document.querySelector('[data-apgo-pdp-pwp]');
  if (!root) return;
  var cards = Array.prototype.slice.call(root.querySelectorAll('[data-apgo-pwp-card]'));
  if (!cards.length) return;
  var busy = false;

  function readCart() {
    return fetch('/cart.js', { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
      .then(function (r) {
        if (!r.ok) return Promise.reject({ status: r.status });
        return r.json();
      });
  }

  /* Only lines added from these cards count toward the PWP limit; the same
     item bought on its own is a separate line without the property. */
  function pwpQuantity(cart, variantId) {
    return (cart && cart.items ? cart.items : []).reduce(function (n, item) {
      var props = item.properties || {};
      return item.variant_id === variantId && props._apgo_pwp_max ? n + item.quantity : n;
    }, 0);
  }

  function cardState(card) {
    return {
      id: parseInt(card.getAttribute('data-variant-id'), 10),
      max: parseInt(card.getAttribute('data-max'), 10) || 0,
      title: card.getAttribute('data-title') || 'PWP item',
      image: card.getAttribute('data-image') || '',
      imageSg: card.getAttribute('data-image-sg') || '',
      needs: ids(card.getAttribute('data-needs')),
      needsVariants: ids(card.getAttribute('data-needs-variants'))
    };
  }

  function ids(text) {
    return (text || '').split(',').map(Number).filter(Boolean);
  }

  /* PWP opens only once one of the card's coatings (product ids in
     data-needs) or one of its extra options (variant ids in
     data-needs-variants) is in the cart; PWP lines themselves don't count. */
  function unlocked(cart, c) {
    if (!c.needs.length && !c.needsVariants.length) return true;
    return (cart && cart.items ? cart.items : []).some(function (item) {
      if ((item.properties || {})._apgo_pwp_max) return false;
      return c.needs.indexOf(item.product_id) !== -1 || c.needsVariants.indexOf(item.variant_id) !== -1;
    });
  }

  /* Hidden line properties: the limit, and the PWP pictures the cart page
     shows for this line (Malaysia / Singapore, snippets/cart-products.liquid). */
  function lineProperties(c) {
    var props = { _apgo_pwp_max: String(c.max) };
    if (c.image) props._apgo_offer_image = c.image;
    if (c.imageSg) props._apgo_offer_image_sg = c.imageSg;
    return props;
  }

  function render(cart) {
    cards.forEach(function (card) {
      var c = cardState(card);
      var btn = card.querySelector('[data-apgo-pwp-add]');
      var count = card.querySelector('[data-apgo-pwp-count]');
      if (!btn || btn.getAttribute('data-sold-out') === 'true') return;
      var n = pwpQuantity(cart, c.id);
      var full = c.max > 0 && n >= c.max;
      var open = unlocked(cart, c);
      btn.disabled = full || !open;
      /* Short labels: the cards are narrow on phones. */
      btn.textContent = full ? (c.max === 1 ? '✓ In your cart' : 'Limit reached') : '+ Add';
      if (count) {
        /* Before adding: why it's off, or the limit, as a grey note.
           After: how many are in. */
        count.classList.toggle('is-info', n === 0);
        if (n === 0 && !open) count.textContent = 'Add the coating first';
        else if (n === 0) count.textContent = c.max > 0 ? 'Limit ' + c.max + ' per order' : '';
        else if (c.max === 1) count.textContent = 'Limit 1 per order';
        else count.textContent = c.max > 0 ? n + ' of ' + c.max + ' in your cart' : n + ' in your cart';
        count.hidden = !count.textContent;
      }
    });
  }

  function syncUi(cart) {
    if (typeof window.apgoSyncCartUi === 'function') {
      window.apgoSyncCartUi(cart);
      return;
    }
    document.dispatchEvent(new CustomEvent('cart:update', {
      bubbles: true,
      detail: { resource: cart, sourceId: 'apgo-pdp-pwp', data: { itemCount: cart.item_count, source: 'apgo-pdp-pwp', sections: {} } }
    }));
    document.dispatchEvent(new CustomEvent('cart:updated', { detail: { cart: cart } }));
  }

  function toast(title, sub) {
    if (typeof window.apgoShowCartToast === 'function') window.apgoShowCartToast(title, sub);
  }

  function errorToast(message) {
    if (typeof window.apgoShowCartErrorToast === 'function') {
      window.apgoShowCartErrorToast(message);
    } else {
      window.alert(message);
    }
  }

  readCart().then(render).catch(function () {});
  document.addEventListener('cart:updated', function (event) {
    var cart = event && event.detail && event.detail.cart;
    if (cart && cart.items) render(cart);
    else readCart().then(render).catch(function () {});
  });

  root.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-apgo-pwp-add]');
    if (!btn || btn.disabled || busy) return;
    var card = btn.closest('[data-apgo-pwp-card]');
    if (!card) return;
    var c = cardState(card);
    if (!c.id) return;

    busy = true;
    btn.setAttribute('aria-busy', 'true');
    var label = btn.textContent;
    btn.textContent = 'Adding…';

    readCart()
      .then(function (cart) {
        if (!unlocked(cart, c)) {
          render(cart);
          return Promise.reject({ code: 'locked' });
        }
        if (c.max > 0 && pwpQuantity(cart, c.id) >= c.max) {
          render(cart);
          return Promise.reject({ code: 'max', max: c.max });
        }
        return fetch('/cart/add.js', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            items: [{ id: c.id, quantity: 1, properties: lineProperties(c) }]
          })
        }).then(function (r) {
          return r.json().then(function (data) {
            return r.ok ? data : Promise.reject(data);
          });
        });
      })
      .then(readCart)
      .then(function (cart) {
        syncUi(cart);
        render(cart);
        toast(c.title, 'Added to cart · PWP');
      })
      .catch(function (error) {
        if (error && error.code === 'max') {
          errorToast('Limited to ' + error.max + ' per order.');
          return;
        }
        if (error && error.code === 'locked') {
          errorToast('Add the coating to your cart first.');
          return;
        }
        btn.textContent = label;
        var message = error && (error.description || error.message);
        errorToast(message && !/failed to fetch|network|load failed/i.test(String(message))
          ? String(message)
          : 'Please check your connection and try again.');
        readCart().then(render).catch(function () {});
      })
      .then(function () {
        busy = false;
        btn.removeAttribute('aria-busy');
      });
  });
})();
