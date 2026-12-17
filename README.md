# Rivedi on the web

Your [Rivedi](https://github.com/savar95x/rivedi) watch journal in a browser: the Diary, the Watchlist, title pages,
logging and editing, adding films and shows. Everything comes from and goes to Rivedi's hidden app folder in your own
Google Drive (scope `drive.appdata`), the same files the Android app syncs. There is no other server.

Live at **https://apps.savar.is-a.dev/rivedi-web/**: every push to `main` copies the site into the `rivedi-web`
folder of `savar95x/react-apps` (`.github/workflows/deploy-apps.yml`, secret `API_TOKEN_GITHUB`) on its `main` branch, which Vercel serves.
GitHub Pages still serves the old address, https://savar.is-a.dev/rivedi-web/.

- Static files, no build step: `index.html`, `app.css`, `js/*.js` (ES modules). Serve the folder with any static server.
- `js/model.js` reads and writes the app's record format (`Model.kt`, format v2) field for field; edits change only the
  fields they touch, so nothing the phone wrote is lost. Deletes are tombstones; the web never deletes Drive files.
- `js/drive.js` is `Drive.kt`'s sync: one JSON file per title/watch, `appProperties.u` = updatedAt, last write wins.
- `js/wiki.js` is `Wiki.kt` / `Maze.kt` / `Extras.kt`: Wikipedia, Wikidata and TVmaze, no keys.
- Google sign-in: a "Web application" OAuth client in the same Cloud project as the Android client (the app folder
  belongs to the project), with `https://apps.savar.is-a.dev`, `https://savar.is-a.dev` and `https://savar95x.github.io` as authorised JavaScript
  origins (`js/config.js`).
- Staying signed in: Google gives a browser-only app a one-hour access token, whether or not the Cloud project is in
  production, and no refresh token. The token is kept in `localStorage` (it survives reloads and restarts), and when
  it has ended or ends within ten minutes, the next click or key press asks Google again with `prompt=none`: a popup
  opens and closes by itself with nothing to choose. Reconnect only shows if Google refuses that (signed out of
  Google, or access removed). Renewing with no click at all would need a small server that keeps a refresh token,
  which this site doesn't have.
- Layout: a sidebar (Diary, Watchlist, Tonight, account) on screens 900px and wider, a top bar and bottom tabs below
  that. DM Sans for text, Newsreader for names and page titles. Keyboard: `/` search, `N` add, `D` `W` `T` pages,
  `?` the list. See `DESIGN.md` in the Android repo for the shared rules.
