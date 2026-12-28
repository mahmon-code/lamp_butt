/*
 * Lamp Butt — Lampa plugin
 *
 * In newer Lampa versions the full card shows only a "Смотреть" button; every
 * source button (Торренты, Онлайн, Трейлеры, buttons added by other plugins)
 * lives in a hidden `.buttons--container` and is only reachable through the
 * popup menu that opens on "Смотреть".
 *
 * This plugin mirrors those buttons into the main button row of the card, so
 * they can be pressed directly. The originals are left untouched (the
 * "Смотреть" menu keeps working); each mirrored button simply forwards the
 * press to its original.
 */
(function () {
  'use strict';

  if (window.lamp_butt_plugin) return;
  window.lamp_butt_plugin = true;

  var PROXY_CLASS = 'lamp-butt--proxy';
  var ID_ATTR = 'data-lamp-butt';
  var SETTING_HIDE_PLAY = 'lamp_butt_hide_play';
  var uid = 0;

  function isHidden(el) {
    return el.hasClass('hide');
  }

  function idOf(orig) {
    var id = orig.attr(ID_ATTR);
    if (!id) {
      id = 'lb' + ++uid;
      orig.attr(ID_ATTR, id);
    }
    return id;
  }

  function makeProxy(id, container) {
    // Do NOT copy the original's classes (view--torrent, view--online, ...):
    // other plugins look buttons up by those classes and would find duplicates.
    var proxy = $('<div class="full-start__button selector ' + PROXY_CLASS + '"></div>');
    proxy.attr(ID_ATTR, id);

    function forward(eventName) {
      return function () {
        var orig = container.children('[' + ID_ATTR + '="' + id + '"]');
        if (orig.length) orig.trigger(eventName);
      };
    }

    proxy.on('hover:enter', forward('hover:enter'));
    proxy.on('hover:long', forward('hover:long'));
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
    proxy.toggleClass('hide', isHidden(orig));
  }

  function refreshController(scope, play) {
    try {
      var enabled = Lampa.Controller.enabled();
      if (!enabled || enabled.name !== 'full_start') return;
      if (!$.contains(document.documentElement, scope[0])) return;

      Lampa.Controller.collectionSet(scope);

      // If the focused "Смотреть" button just got hidden, move focus.
      if (play.length && isHidden(play) && play.hasClass('focus')) {
        var first = scope.find('.full-start-new__buttons .selector').not('.hide').first();
        if (first.length) Lampa.Controller.collectionFocus(first[0], scope);
      }
    } catch (e) {}
  }

  function sync(ctx) {
    var main = ctx.main;
    var container = ctx.container;
    var play = ctx.play;
    var last = play.length ? play : null;
    var ids = {};
    var visible = 0;

    container.children('.full-start__button').each(function () {
      var orig = $(this);
      var id = idOf(orig);
      ids[id] = true;

      var proxy = main.children('.' + PROXY_CLASS + '[' + ID_ATTR + '="' + id + '"]');
      if (!proxy.length) proxy = makeProxy(id, container);

      updateProxy(proxy, orig);
      if (!isHidden(orig)) visible++;

      // Keep the same order as in the "Смотреть" menu, right after it.
      if (last) {
        if (last.next()[0] !== proxy[0]) last.after(proxy);
      } else if (main.children().first()[0] !== proxy[0]) {
        main.prepend(proxy);
      }
      last = proxy;
    });

    main.children('.' + PROXY_CLASS).each(function () {
      var proxy = $(this);
      if (!ids[proxy.attr(ID_ATTR)]) proxy.remove();
    });

    if (play.length) {
      var hidePlay = Lampa.Storage.field(SETTING_HIDE_PLAY) === true;
      play.toggleClass('hide', hidePlay && visible > 0);
    }

    refreshController(ctx.scope, play);
  }

  function attach(render) {
    if (!render || !render.length) return;

    var main = render.find('.full-start-new__buttons').first();
    var container = render.find('.buttons--container').first();
    if (!main.length || !container.length) return; // old layout: buttons are already visible
    if (main.data('lamp-butt')) return;

    var ctx = {
      main: main,
      container: container,
      play: main.children('.button--play').first(),
      scope: main.closest('.full-start-new').length ? main.closest('.full-start-new') : render
    };
    main.data('lamp-butt', ctx);

    sync(ctx);

    // Online/torrent plugins add or un-hide their buttons asynchronously.
    if (window.MutationObserver) {
      var timer;
      var observer = new MutationObserver(function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          sync(ctx);
        }, 50);
      });
      observer.observe(container[0], {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
      ctx.observer = observer;
    }
  }

  function addStyles() {
    var css =
      '<style id="lamp-butt-style">' +
      '.full-start-new__buttons{flex-wrap:wrap}' +
      '</style>';
    if (!$('#lamp-butt-style').length) $('body').append(css);
  }

  function addSettings() {
    if (!Lampa.SettingsApi) return;
    Lampa.SettingsApi.addParam({
      component: 'interface',
      param: {
        name: SETTING_HIDE_PLAY,
        type: 'trigger',
        default: false
      },
      field: {
        name: 'Скрыть кнопку «Смотреть»',
        description: 'Источники показаны прямо в карточке, поэтому кнопку «Смотреть» можно скрыть'
      }
    });
  }

  function start() {
    addStyles();
    addSettings();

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
