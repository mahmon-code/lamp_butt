/*
 * Lamp Butt — Lampa plugin
 *
 * Lampa lets you pin ONE source button from the "Смотреть" menu to the card:
 * long-press an item in the menu and it appears before "Смотреть".
 *
 * This plugin makes that work for as many buttons as you want:
 *   - long-press an item in the "Смотреть" menu → it is pinned before
 *     "Смотреть" and removed from the menu (the menu stays open, so you can
 *     pin several in a row);
 *   - long-press a pinned button on the card → it is unpinned and goes back
 *     to the menu;
 *   - when every source is pinned, "Смотреть" hides (nothing left inside).
 *
 * Pinned buttons are identified the same way Lampa does it natively: by a hash
 * of the button's HTML. A pinned button only presses its original, which stays
 * in Lampa's hidden `.buttons--container`.
 */
(function () {
  'use strict';

  if (window.lamp_butt_plugin) return;
  window.lamp_butt_plugin = true;

  var STORAGE_KEY = 'lamp_butt_pinned';
  var NATIVE_KEY = 'full_btn_priority';
  var PROXY_CLASS = 'lamp-butt--proxy';
  var ID_ATTR = 'data-lamp-butt';
  var PLAY_HIDDEN_CLASS = 'lamp-butt--play-hidden';

  var cards = []; // open full cards we manage

  /* ---------- pinned list ---------- */

  function getPinned() {
    var list = Lampa.Storage.get(STORAGE_KEY, '[]');
    if (typeof list === 'string') {
      try {
        list = JSON.parse(list);
      } catch (e) {
        list = [];
      }
    }
    return Array.isArray(list) ? list.map(String) : [];
  }

  function setPinned(list) {
    Lampa.Storage.set(STORAGE_KEY, list);
  }

  function pin(hash) {
    var list = getPinned();
    if (list.indexOf(hash) < 0) {
      list.push(hash);
      setPinned(list);
    }
    syncAll();
  }

  function unpin(hash) {
    setPinned(
      getPinned().filter(function (h) {
        return h !== hash;
      })
    );
    syncAll();
  }

  // Take over Lampa's single native pin, so it does not show up twice.
  function migrateNative() {
    var native = Lampa.Storage.get(NATIVE_KEY, '') + '';
    if (!native) return;
    var list = getPinned();
    if (list.indexOf(native) < 0) {
      list.push(native);
      setPinned(list);
    }
    Lampa.Storage.set(NATIVE_KEY, '');
  }

  // Same identity Lampa uses for its native priority button.
  function hashOf(btn) {
    return Lampa.Utils.hash(btn.clone().removeClass('focus').prop('outerHTML')) + '';
  }

  /* ---------- card buttons ---------- */

  function findOriginal(ctx, hash) {
    var found = null;
    ctx.container.children('.full-start__button').each(function () {
      if (!found && hashOf($(this)) === hash) found = $(this);
    });
    return found;
  }

  function makeProxy(ctx, hash) {
    // Do NOT copy the original's classes (view--torrent, view--online, ...):
    // other plugins look buttons up by those classes and would find duplicates.
    var proxy = $('<div class="full-start__button selector ' + PROXY_CLASS + '"></div>');
    proxy.attr(ID_ATTR, hash);

    proxy.on('hover:enter', function () {
      var orig = findOriginal(ctx, hash);
      if (orig) orig.trigger('hover:enter');
    });

    proxy.on('hover:long', function () {
      unpin(hash);
      focusAfterUnpin(ctx);
    });

    return proxy;
  }

  function updateProxy(proxy, orig) {
    var html = orig.html();
    if (proxy.data('lamp-butt-html') !== html) {
      proxy.html(html);
      proxy.data('lamp-butt-html', html);
    }
    var subtitle = orig.attr('data-subtitle');
    if (subtitle) proxy.attr('data-subtitle', subtitle);
  }

  function isAlive(ctx) {
    return $.contains(document.documentElement, ctx.main[0]);
  }

  function inCardController() {
    try {
      var en = Lampa.Controller.enabled();
      return !!(en && en.name === 'full_start');
    } catch (e) {
      return false;
    }
  }

  function isShown(el) {
    return el.length && !el.hasClass('hide') && !el.hasClass(PLAY_HIDDEN_CLASS);
  }

  function firstShown(ctx) {
    return ctx.main.children('.selector').filter(function () {
      return isShown($(this));
    }).first();
  }

  // Called only when the card's buttons really changed. Never on focus moves:
  // collectionSet clears the focus classes, so reacting to those would loop.
  function refreshController(ctx) {
    if (!inCardController() || !isAlive(ctx)) return;
    try {
      var focused = ctx.scope.find('.selector.focus').first();
      Lampa.Controller.collectionSet(ctx.scope);
      var target = focused.length && isShown(focused) && $.contains(document.documentElement, focused[0]) ? focused : firstShown(ctx);
      if (target.length) Lampa.Controller.collectionFocus(target[0], ctx.scope);
    } catch (e) {}
  }

  function focusAfterUnpin(ctx) {
    if (!inCardController()) return;
    try {
      var target = isShown(ctx.play) ? ctx.play : firstShown(ctx);
      Lampa.Controller.collectionSet(ctx.scope);
      if (target.length) Lampa.Controller.collectionFocus(target[0], ctx.scope);
    } catch (e) {}
  }

  function sync(ctx) {
    migrateNative();

    var main = ctx.main;
    var play = ctx.play;
    var pinned = getPinned();
    var byHash = {};
    var unpinnedVisible = 0;
    var visibleHashes = [];

    ctx.container.children('.full-start__button').each(function () {
      var orig = $(this);
      if (orig.hasClass('hide')) return;
      var h = hashOf(orig);
      byHash[h] = orig;
      visibleHashes.push(h);
      if (pinned.indexOf(h) < 0) unpinnedVisible++;
    });

    // Nothing changed since last time → leave the DOM and the focus alone.
    var signature = pinned.join(',') + '|' + visibleHashes.join(',');
    if (signature === ctx.signature && !main.children('.button--priority').length) return;
    ctx.signature = signature;

    var wanted = pinned.filter(function (h) {
      return byHash[h];
    });

    // Lampa's own single priority clone (if it slipped through).
    main.children('.button--priority').remove();

    main.children('.' + PROXY_CLASS).each(function () {
      if (wanted.indexOf($(this).attr(ID_ATTR)) < 0) $(this).remove();
    });

    // Pinned buttons go first, in the order they were pinned, then "Смотреть".
    var prev = null;
    wanted.forEach(function (h) {
      var proxy = main.children('.' + PROXY_CLASS + '[' + ID_ATTR + '="' + h + '"]');
      if (!proxy.length) proxy = makeProxy(ctx, h);
      updateProxy(proxy, byHash[h]);

      if (prev) {
        if (prev.next()[0] !== proxy[0]) prev.after(proxy);
      } else if (main.children().first()[0] !== proxy[0]) {
        main.prepend(proxy);
      }
      prev = proxy;
    });

    // Nothing left inside "Смотреть" → hide it (Kinopoisk cards: leave alone).
    // Own class, not "hide": Lampa resets "hide" on every focus of the card.
    if (play.length) {
      var hide = unpinnedVisible === 0 && !play.hasClass('button--kinopoisk');
      if (play.hasClass(PLAY_HIDDEN_CLASS) !== hide) play.toggleClass(PLAY_HIDDEN_CLASS, hide);
    }

    refreshController(ctx);
  }

  function syncAll() {
    cards = cards.filter(isAlive);
    cards.forEach(sync);
  }

  function attach(render) {
    if (!render || !render.length) return;

    var main = render.find('.full-start-new__buttons').first();
    var container = render.find('.buttons--container').first();
    if (!main.length || !container.length) return; // old layout: no "Смотреть" menu
    if (main.data('lamp-butt')) return;

    var ctx = {
      main: main,
      container: container,
      play: main.children('.button--play').first(),
      scope: main.closest('.full-start-new').length ? main.closest('.full-start-new') : render
    };
    main.data('lamp-butt', ctx);
    cards.push(ctx);

    sync(ctx);

    if (window.MutationObserver) {
      var timer;
      var observer = new MutationObserver(function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          if (isAlive(ctx)) sync(ctx);
        }, 30);
      });
      // Source plugins add / un-hide their buttons asynchronously.
      // (The hidden container is never focused, so this does not fire on focus.)
      observer.observe(container[0], {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }
  }

  /* ---------- "Смотреть" menu ---------- */

  function isSourceMenu(params) {
    return (
      params &&
      Array.isArray(params.items) &&
      params.items.some(function (i) {
        return i && i.btn && i.btn.jquery && i.btn.closest('.buttons--container').length;
      })
    );
  }

  // Returns true when the menu was handled and must not be shown.
  function adaptSourceMenu(params) {
    if (!isSourceMenu(params)) return false;

    // From the card's "Смотреть" button. (From an episode list every source is
    // listed, as in Lampa itself.)
    var fromCard = inCardController();

    if (fromCard) {
      var pinned = getPinned();
      params.items = params.items.filter(function (i) {
        return !i.btn || pinned.indexOf(hashOf(i.btn)) < 0;
      });

      if (!params.items.length) return true;

      // Like Lampa: a single source starts right away.
      if (params.items.length === 1 && params.items[0].btn) {
        params.items[0].btn.trigger('hover:enter', [{}]);
        return true;
      }
    }

    params.onLong = function (item, target) {
      if (!item || !item.btn) return;

      pin(hashOf(item.btn));
      try {
        Lampa.Noty.show('Закреплено: ' + item.btn.text().trim());
      } catch (e) {}

      if (!fromCard) return;

      // Keep the menu open without the pinned item, so more can be pinned.
      var el = $(target);
      var list = el.parent();
      el.remove();
      if (!list.find('.selector').length) Lampa.Select.close();
      else Lampa.Controller.toggle('select');
    };

    return false;
  }

  function wrapSelect() {
    var show = Lampa.Select.show;
    Lampa.Select.show = function (params) {
      var handled = false;
      try {
        handled = adaptSourceMenu(params);
      } catch (e) {
        console.log('lamp_butt', e);
      }
      if (handled) return;
      return show.apply(this, arguments);
    };
  }

  /* ---------- start ---------- */

  function addStyles() {
    if ($('#lamp-butt-style').length) return;
    $('body').append('<style id="lamp-butt-style">.full-start-new__buttons{flex-wrap:wrap}.full-start__button.' + PLAY_HIDDEN_CLASS + '{display:none!important}</style>');
  }

  function start() {
    migrateNative();
    addStyles();
    wrapSelect();

    Lampa.Listener.follow('full', function (e) {
      if (e.type === 'complite') attach(e.object.activity.render());
    });

    // Card that is already open when the plugin loads.
    try {
      var active = Lampa.Activity.active();
      if (active && active.component === 'full') attach(active.activity.render());
    } catch (e) {}
  }

  if (window.appready) start();
  else {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') start();
    });
  }
})();
