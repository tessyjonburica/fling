# Brand sources

- `mark.svg` is the app icon (a polaroid being flung). It is copied to `app/icon.svg`.
- `og.html` is the link-preview card. Render it at 1200x630 to make `app/opengraph-image.jpg` and `app/twitter-image.jpg` (JPEG keeps it small for chat apps).
- The PNG/ICO icons (`app/favicon.ico`, `app/apple-icon.png`, `public/icons/*`) are renders of `mark.svg`. The apple icon is square (iOS rounds it) and the maskable icon keeps the art inside the 80% safe zone.
