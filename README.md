# Lamp Butt — Lampa plugin

On its own, Lampa lets you pin **one** source from the **Смотреть** menu to the movie card. You long-press an item in the menu and it appears before **Смотреть**. This plugin lets you pin as many as you like.

- **Pin a button:** open **Смотреть** and long-press (hold OK on) a source. It's added before **Смотреть** and removed from the menu. The menu stays open, so you can pin several in a row.
- **Unpin a button:** long-press the pinned button on the card. It goes back into the **Смотреть** menu.
- Pinned buttons appear in the order you pinned them.
- When every source is pinned, **Смотреть** is hidden. If only one unpinned source is left, **Смотреть** starts it directly, the same way Lampa does.
- Pins are kept across cards and restarts, in the `lamp_butt_pinned` storage key. A button that Lampa pinned natively before you installed the plugin is carried over.
- If a source plugin changes its version text (subtitle), that button counts as new and you need to pin it again. Lampa's own single pin works the same way.

## Install

In Lampa, go to **Настройки → Расширения → Добавить плагин** and add:

```
https://cdn.jsdelivr.net/gh/mahmon-code/lamp_butt@main/lamp_butt.js
```

jsDelivr caches `@main` for up to about 12 hours. After you push a change, clear the cache by opening `https://purge.jsdelivr.net/gh/mahmon-code/lamp_butt@main/lamp_butt.js`.
