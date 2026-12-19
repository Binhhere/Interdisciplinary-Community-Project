# Local portal fonts

Licensed under the SIL Open Font License 1.1; the three upstream notices are in this directory.

- Be Vietnam Pro: https://github.com/google/fonts/tree/main/ofl/bevietnampro. Full Vietnamese and Latin coverage, regular UI weights 400–800 and regular italic.
- JetBrains Mono: https://github.com/google/fonts/tree/main/ofl/jetbrainsmono. Variable face narrowed to the identifier weights 500–600.
- Plus Jakarta Sans: https://github.com/google/fonts/tree/main/ofl/plusjakartasans. Italic 800 subset for the Together wordmark only.

Upstream font files are packaged as WOFF2. The source CSS uses relative paths so both portal entry points work without a third-party font request. The portal build copies this directory to both Netlify entry-point directories; Railway serves it from the portal root.
