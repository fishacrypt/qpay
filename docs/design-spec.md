# QPay design specification

Source of truth: the production CSS bundles served by https://taostats.io/ (fetched and parsed on 2026-11-30). A graphical browser was not available in the build environment, so values were read from the published stylesheets (CSS custom properties, `@font-face` rules and component rules) rather than from a live computed-style panel. Layout behaviour (breakpoints, shell dimensions) comes from the same stylesheets. Anything not verifiable that way is listed under Limitations.

## Typography

| Role | TaoStats | QPay |
| --- | --- | --- |
| UI and headings | TWK Everett (Thin 200, Light 300, Regular 400, Medium 500, Bold 700, Black 800), a commercial typeface | Manrope 400 to 800 (open licence), chosen as a closer geometric substitute for TWK Everett. TWK Everett is proprietary and was not copied. |
| Data, tables, hashes, numerals | IBM Plex Mono (`--font-ibm-plex-mono`) | IBM Plex Mono 400, 500, 600 (identical) |

Table cells and header rows use 12px / 14px mono. Table headers are tertiary-white at about 40 percent opacity.

## Colour tokens (all `--nl-*` variables from the reference)

| Token | Value |
| --- | --- |
| App background | `rgb(14 15 17)` / `#0E0F11` |
| Card surface | `rgb(24 25 27)` / `#18191B` |
| Card (raised) | `rgb(39 39 39)` |
| Input background | `rgb(46 46 46)` |
| Secondary fill | `#ffffff0a`, tertiary `#ffffff0d`, hover `#ffffff26` |
| Border | `#f3f8ff0f` primary, `#f3f8ff14` secondary |
| Text | primary `#fff`, secondary `#ffffff99`, tertiary `#f3f8ff66`, placeholder `#f3f8ff4d`, disabled `#f3f8ff33` |
| Brand accent | `#00DBBC` (rgb 0 219 188), tinted fill `#00dbbc1f` |
| Success | `#00DBBC` |
| Error | `#FF3D57`, tinted fill `#ff3d571c` |
| Warning | yellow `#FACC15`, orange `#F77C36` |
| Info | blue `#47C6EB` |
| Tooltip | `#25262ad9`, chart tooltip `#25262ab8`, shadow `0 10px 30px #141518d6` |
| Table row hover | `#ffffff0d`, zebra rows `#ffffff0a`, selected `#00dbbc1a` |

## Layout

- Content max width 1600px (wide band 2800px).
- Page gutter: 12px mobile, 48px tablet, 160px wide desktop (QPay uses 12 / 24 / 48 to suit its denser sidebar layout).
- Vertical page padding 32px (mobile), 48px (desktop).
- Shell header height 98px to 100px; sidebar 252px expanded, 66px collapsed, 0 on mobile (drawer).
- Table grid unit 4px, row heights 28 / 38 / 46px, header 32px.

## Components

- Cards: flat dark surface, 1px low-opacity border, no heavy shadow; compact 12px corner radius.
- Tabs and segmented controls: translucent pill track (`#ffffff0f`), active segment brighter.
- Buttons: primary is the brand accent with dark text; secondary uses the `#ffffff0d` fill with `#ffffff26` hover.
- Tables: mono, uppercase-free tertiary headers, zebra rows, hover fill, brand-tinted selection.
- Charts: one accent, crosshair `#ffffff12`, translucent tooltip with blur, semantic green/red only.

## Limitations

- No live computed-style inspection or screenshots (no graphical browser in the sandbox). Mobile and tablet behaviour is derived from the shell variables and standard breakpoints.
- TWK Everett is licensed; QPay substitutes Manrope. IBM Plex Mono is retained for data and numeric content.
- TaoStats branding, copy and assets are not reused.
