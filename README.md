# Lamp Butt — Lampa plugin

Newer Lampa versions hide the source buttons on a movie card (Торренты, Онлайн, Трейлеры and buttons added by other plugins) behind the **Смотреть** button: you can only reach them through the popup menu it opens.

This plugin also shows those buttons in the card's main button row, right after **Смотреть**, so you can press them directly.

- The original buttons stay where they are, so the **Смотреть** menu still works. Each extra button passes the press on to its original.
- Buttons that other plugins add later (online sources and so on) show up automatically.
- Setting: **Настройки → Интерфейс → Скрыть кнопку «Смотреть»** hides **Смотреть** when at least one source button is visible.
- Older Lampa layouts, which already show all buttons, are left unchanged.

## Install

Host `lamp_butt.js` somewhere Lampa can reach it, for example GitHub Pages or a raw link, then add the URL in **Настройки → Расширения → Добавить плагин**.
