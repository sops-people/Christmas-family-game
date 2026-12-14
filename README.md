# 🎄 Family Deck

A Christmas party game for the whole family: the TV shows the game, and everyone plays on their phone.
It has three short games (3 to 5 minutes each) that all use one deck of family cards: quotes, stories, traditions, photos and voice notes.

| Game | How it plays |
|---|---|
| 💬 **Who Said It?** | A quote, story, photo or voice note appears on the TV. Everyone votes on their phone for who said it or who it's about. Right guesses score points. The person it's about scores for every wrong guess, and then tells the story. |
| 🎭 **Family Charades** | Two teams. One phone secretly shows a family item (a tradition, a mishap, a catchphrase, or a relative to imitate). The player acts it out, or draws it on the phone and the drawing appears live on the TV. Their team guesses. The stories behind the items show on the TV at the end of the turn. |
| 🕵️ **Mystery Memory** | Every phone shows the same family memory, except one, which shows a different one. Each player describes their memory in one sentence, then everyone votes for the odd one out. The real story is revealed at the end. |
| 🎲 **Mix it up** | Random rounds, back to back. |

Languages: English and Castellano (switch on the TV, and every phone follows).

---

## On the night

1. Connect the laptop to the TV (HDMI or AirPlay) and to the home Wi-Fi.
2. Double-click **`Start Family Deck.command`** in this folder. The TV screen opens in the browser.
   - The first time, macOS may ask whether to open it: right-click it, choose **Open**, then **Open** again.
   - If the Mac asks whether to allow incoming connections for Python, click **Allow**. The phones need this.
   - Or, from Terminal: `python3 server.py`, then open http://localhost:8080/tv
3. Everyone scans the QR code on the TV with their phone camera, types their name and picks a festive face.
4. Pick a game on the TV. Use the button bar at the bottom, or the keyboard:
   - **Space** or **Enter**: next step (reveal, next round, start the timer…)
   - **S**: scores · **Esc**: back to the menu · **P**: replay the voice note
5. To stop, close the Terminal window (or press Ctrl+C).

**Tips**
- Use Chrome on the laptop for the best sound and voice-note playback.
- In the lobby, tap a name to move that player to the other team, so kids and grandparents can share a team.
- Set the pace to **🐢 Relaxed** for longer timers if grandparents or small kids are playing.
- Someone can run the game from their phone: open the "Remote" address shown in the lobby (it ends in `/tv?remote`).
- Phones and laptop must be on the same Wi-Fi. Guest networks often block this.
- Players who reload or lose Wi-Fi rejoin automatically. Their points are kept.

## Preparing the cards (15 to 30 minutes)

The deck starts with **14 example cards**, so you can try the game right away. Replace them with your own family's cards.

**On the night, or at home before the guests arrive:** while the game is running, anyone on the Wi-Fi can open the address shown on the TV followed by `/add` (or tap "Add a card" on their phone). Their cards go straight into the deck.

**Relatives adding cards in advance, from their own homes:** the add page works on its own too.
1. Send them the online page: **https://family-deck-cards.netlify.app** (published from this repository by Netlify, using `netlify.toml`). Or send them the file `public/add.html` itself.
2. They fill in cards. The cards stay on their phone until they tap **📤 Send my cards**, which makes one file (photos and voice notes included) to send you by WhatsApp or email.
3. On the laptop, open **🗂️ Manage cards** (http://localhost:8080/cards) and click **📥 Import card files from relatives**. Duplicates are skipped.

**What makes a good card**
- 💬 *Something someone said*: the quote, who said it, and the story behind it. Feeds Who Said It?, and Charades if it has a short title.
- 📖 *A story or mishap*: a short title without names ("The turkey that caught fire"), who it's about, and the story. Feeds all three games.
- 🎄 *A tradition or recipe*: a short title and how it started. Feeds Charades and Mystery Memory.
- Use the same names for people on the cards as they use when they join the game ("Grandma", "Tío Pepe"). That way they get the "it's about you" screen and their points.
- For Mystery Memory, similar memories work best (two Christmas Eves, two kitchen disasters). The game pairs cards of the same type.

In **Manage cards** you can edit or delete cards, remove all the examples in one click, and **💾 download a backup** (one file with everything, which you can import again next year).

## What each game needs

| Game | Players on phones | Cards |
|---|---|---|
| Who Said It? | 1+ | 1+ card with a person, and 2+ different people in total |
| Family Charades | 2+ | any card with a title (players' names are added as "imitate this person") |
| Mystery Memory | 3+ | 2+ cards with a title |

## Scoring

| | Points |
|---|---|
| Who Said It?: right guess | 100 |
| Who Said It?: the person it's about, per wrong guess | 50 |
| Charades: each item guessed, to every member of the team | 50 |
| Mystery Memory: voting for the odd one out | 100 |
| Mystery Memory: odd one out not caught | 250 |

You can change these numbers at the top of `server.py`, along with the timer lengths.

## How it's built

- `server.py`: the game server. It uses only the Python standard library (Python 3.8+ comes with macOS), with no installs. Phones get live updates through Server-Sent Events.
- `public/tv.html` + `tv.js`: the TV screen and host controls.
- `public/play.html` + `play.js`: the phone screen.
- `public/add.html`: the add-a-card page, which also works on its own away from the game.
- `public/cards.html`: managing the deck.
- `public/i18n.js`: all game text in English and Castellano.
- `data/`: your cards (`cards.json`) and their photos and voice notes (`media/`). This folder is never committed to git, so family content stays on this computer.
- `examples/cards.json`: the starter cards.

To use another port: `PORT=9000 python3 server.py`.
