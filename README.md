# Klondike solitaire

Klondike for phones. A new animated deck comes out every day, and a calendar marks the ones you've beaten.

[Play it](https://coderclarkpfohl.github.io/klondike-solitaire/), or put it on your Home Screen as an app.

<p>
  <img src="screenshots/table.png" width="260" alt="A game in progress on a phone. The day's animated deck is at the top right, over a snowy mountain valley.">
  <img src="screenshots/calendar.png" width="260" alt="The deck calendar. Beaten decks have a green check, missed ones are faint, and later days are still closed.">
  <img src="screenshots/won.png" width="260" alt="The win screen, with the time, the moves and the deck that was beaten.">
</p>

- Tap a card and it goes where it fits, or drag or flick it. It can also be played from the keyboard or with a screen reader.
- Draw 1 or draw 3, with easy, medium and hard deals that a solver has checked can be won.
- Hints look for a move that still leads to a win. If there isn't one, they offer to go back to the last point where there was.
- The sky goes from night to sunrise as the foundations fill.
- After 30 seconds without a touch, the snow lands and the deck holds still, so the phone can rest.

## Put it on a phone

Open the link above. The game shows the steps, and they're also in Menu under **Get the app**.

- **iPhone:** in Safari, tap Share, then **Add to Home Screen**, then **Add**.
- **Android:** in Chrome, tap the three dots, then **Add to Home screen**, then **Install**.

It gets its own icon, fills the screen, plays without a connection and updates itself.

## Change it

`index.html` is the whole game in one page. It's built from the files in `src/`. Edit those, then run:

```sh
node build.mjs
```

GitHub Pages serves this repo from the `main` branch, so a push updates the game. Phones that have it installed fetch the new version the next time it's opened and show it the time after that.

| File | What's in it |
| --- | --- |
| `src/page.html` | Markup and styles |
| `src/rules.js` | Dealing, legal moves, undo, saved games and the solver behind the hints |
| `src/art.js` | Card faces |
| `src/scene.js` | The valley and its colors |
| `src/decks.js` | The 50 animated decks |
| `src/game.js` | Layout, animation, touch, keyboard, sound, sheets, calendar and saving |
| `manifest.webmanifest`, `sw.js`, `icons/` | What makes it an app: its name, icons and offline copy |
| `solver/` | The C solver that graded deals 1 to 8192 |

### Decks

Each deck in `src/decks.js` is a name and a function that draws the scene `t` seconds in, on a panel 90 wide and 132 tall:

```js
['Hot cocoa', t => { /* draw */ }]
```

An optional third value is the moment to show when the deck stands still. The calendar follows the length of the list, so decks can be added or taken away. `FIRST` in `src/game.js` is the day the first deck came out, December 24, 2026.

### Saving

Games, settings and stats stay on the phone, in the browser's local storage. The same `index.html` also runs as an artifact on [claude.ai](https://claude.ai/artifact/TbFQ7CnroBYH5KYXAjgeG9), where they're kept in the page's private store for people who are signed in. That copy isn't connected to this repo.

## Test it

```sh
npm install
npx playwright install chromium
npm test
```

The tests play a whole game by touch, play at random while comparing the screen with the game, and check the calendar, saving, offline play, installing and accessibility (axe-core).

`npm run icons` draws the icons and the link preview again. `npm run grade` works out the grades again. That needs a C compiler and takes a few minutes.

## Font

The page includes part of [Besley](https://github.com/indestructible-type), under the SIL Open Font License. The license is in `src/besley-OFL.txt`.
