---
domain: frontend
module: web
feature: side-menu
summary: Collapsible left side menu (rail on tablets, drawer on phones) that replaces the header on pages with data-app-shell.
paths: [ui/public/js/shared/app-shell.js, ui/public/js/shared/app-shell-model.js, ui/public/js/shared/app-shell-view.js, ui/public/js/shared/app-shell-overlay.js, ui/public/js/shared/app-shell-project.js, ui/public/css/app-shell.css, ui/public/css/app-shell-modes.css, tests/app-shell.test.js, tests/app-shell-pages-browser.test.js, tests/app-shell-menu-browser.test.js, tests/helpers/app-shell-browser.js]
keywords: [side menu, sidebar, menu lateral, drawer, rail, collapse, navigation, EP-22, gaveta, top bar]
updated: 2026-11-28
---
# Side menu (EP-22)

A page opts in with `<header data-app-header data-current="<id>" data-app-shell>` plus the `project-picker.css` and `app-shell.css` links. `app-header.js` then mounts this menu instead of the header, and falls back to the header if the module fails to load. The Office does not opt in. The `left` slot moves under the brand with the project button, the `right` slot moves under "Nesta tela"; `data-shell-primary` marks the action highlighted and mirrored in the phone top bar; `data-own-ctrlk` leaves `Ctrl+K` to the page (launcher).

| File | Responsibility |
|---|---|
| `ui/public/js/shared/app-shell.js` | `mountAppShell`: builds the menu, moves the slots, collapse button, engines in the foot and as top bar dots, reacts to resize. |
| `ui/public/js/shared/app-shell-model.js` | Pure rules: `shellMode` (desktop above 1099 px, tablet 761 to 1099, phone up to 760, lying phone up to 500 px tall), `shellView`, collapsed choice in `localStorage`. |
| `ui/public/js/shared/app-shell-view.js` | Markup: top bar, veil, panel; engine dots with a spoken label. |
| `ui/public/js/shared/app-shell-overlay.js` | Menu over the page: inert background, Tab trap, Esc and veil close it, focus returns; dialogs and popovers keep working. |
| `ui/public/js/shared/app-shell-project.js` | Screens without a project list: hidden `<select data-project-picker="navigate">` that opens `/?p=<slug>`. |
| `ui/public/css/app-shell.css` | Panel look: brand, project, items, screen actions, primary action, engines, coarse pointer targets. |
| `ui/public/css/app-shell-modes.css` | Room each page reserves, Design and Studio heights, rail, top bar, drawer and overlay, lying phone, reduced motion. |
| `tests/app-shell.test.js` | Rules, markup, project helpers, page wiring, file size and icons. |
| `tests/app-shell-pages-browser.test.js`, `tests/app-shell-menu-browser.test.js`, `tests/helpers/app-shell-browser.js` | CP-05 to CP-16 of `docs/features/menu-lateral/02-bdd.feature` in Chrome on a temporary root; screenshots with `HARNESS_CAPTURE_DIR`. |
