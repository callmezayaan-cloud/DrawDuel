# Draw Duel

A five-round drawing game for Windows and Android. Players join a room, copy the same reference picture, and earn points for accuracy. The highest total wins. There is no final boss.

This project is an installable web app (PWA). Players open the same HTTPS link on either device and can install it from a supported browser. It does not produce an EXE or APK and is not listed in an app store.

## 1. What you need

On your Windows laptop, install the current **Node.js LTS** from [nodejs.org](https://nodejs.org/en/download/). Choose the Windows installer and keep the npm option. Restart your terminal after installation. A code editor such as [Visual Studio Code](https://code.visualstudio.com/) is optional.

Open PowerShell and check that these commands work.

```powershell
node --version
npm.cmd --version
```

Use Node 22 or newer. Cloudflare currently supports Wrangler on Windows 11. See [Wrangler system requirements](https://developers.cloudflare.com/workers/wrangler/install-and-update/).

## 2. Open the project

1. Download and extract the DrawDuel ZIP using **Extract All** in File Explorer.
2. Open the extracted folder until you can see `package.json`, `wrangler.jsonc`, and the `public` folder.
3. Click the File Explorer address bar, type `powershell`, and press Enter. PowerShell opens in that folder.
4. Run the commands below one at a time.

```powershell
npm.cmd install
npm.cmd test
npm.cmd run local
```

The first command downloads Wrangler from npm. The second runs the game tests. The third starts the local game. Open [http://127.0.0.1:8787](http://127.0.0.1:8787) in Chrome or Edge. Keep PowerShell open while playing. Press Ctrl+C in PowerShell to stop the server.

## 3. Test multiplayer on your laptop

1. In your regular browser window, enter a nickname and select **Create room**.
2. Open a private/incognito window and visit the same local address.
3. Enter a different nickname and the room code shown in the first window, then select **Join room**.
4. In the first window, select **Start match**. Both players see the same picture and 60-second timer.
5. Draw with the mouse, choose colors and brush sizes, and use Undo or Clear if needed. Select **Submit drawing** when ready. The game also submits when time runs out.
6. View the scores after each round. After five rounds, the highest total wins. Results advance automatically.

You can start alone for practice. Local addresses only work on the laptop running the server. Use the published HTTPS link below to play with Android or other devices.

## 4. Publish online for free

This project uses Cloudflare Workers and SQLite-backed Durable Objects for rooms. Cloudflare offers a free plan with usage limits. Keep the account on the Free plan and check the current [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/). If free limits are exceeded, requests can fail until limits reset. A public game can use up the quota.

1. Create or sign in to a [Cloudflare account](https://dash.cloudflare.com/). Review the account requirements and terms. If you need a parent or guardian's permission, involve them before creating an account.
2. In the project folder, open `wrangler.jsonc` in a text editor. Change the `"name": "draw-duel"` value to a unique lowercase name such as `"name": "draw-duel-artist-42"`. This helps avoid overwriting an existing Worker with the same name. Save the file.
3. In PowerShell, stop the local server with Ctrl+C if it is running. From the same project folder, run the following command.

```powershell
npx.cmd wrangler login
```

4. Follow the browser sign-in and authorization prompts yourself. Return to PowerShell when it reports success.
5. Deploy the project.

```powershell
npm.cmd run deploy
```

6. If prompted, choose your Cloudflare `workers.dev` subdomain and enable the free workers.dev address. Check the name before confirming a deployment. Wrangler uploads both the website and the multiplayer server.
7. Copy the HTTPS URL printed by Wrangler. Open it on your laptop and Android phone. Create a room on one device and join using the code on the other.

Cloudflare's [deployment guide](https://developers.cloudflare.com/workers/static-assets/get-started/) explains the same local development and deployment commands. No GitHub account or paid domain is needed for this route.

## 5. Install on your devices

- **Windows** — Open the published HTTPS link in Chrome or Edge. Use the install icon in the address bar or the browser's app-install menu.
- **Android** — Open the HTTPS link in Chrome. Open the browser menu and select **Install app** or **Add to Home screen**.

The exact menu wording can vary. Multiplayer needs an internet connection to the server. The app shell can be cached, but rooms do not work offline. See [PWA installation guidance](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

## 6. Change the game

Open the project in your editor. Save changes and refresh the local page to see them. Run `npm.cmd test` after changing game logic. Run `npm.cmd run deploy` again when you want to publish changes.

| File | What to edit |
| --- | --- |
| `public/index.html` | Screen text and layout structure |
| `public/style.css` | Colors, spacing, and mobile layout |
| `public/app.js` | Canvas controls, timer display, and room screens |
| `public/art.js` | Reference pictures, colors, and scoring |
| `src/worker.js` | Room rules, five-round flow, server timer, and submissions |
| `public/manifest.webmanifest` | Installed app name and icons |
| `public/sw.js` | Cached app files |
| `wrangler.jsonc` | Cloudflare deployment settings |

The round lasts 60 seconds. The server shows results for about 10 seconds before the next round. The match always has five rounds. The browser sends a drawing draft every four seconds when it changes. A short grace period allows the final submission to arrive.

The scoring code compares a 96 × 96 raster of the reference and the player's drawing. It rewards overlapping colors and penalizes missing or extra marks. White background is excluded from the score. It is an approximate drawing similarity score from 0 to 100, so a hand-drawn copy may not reach 100. Highest total across five rounds wins.

## 7. Troubleshooting

- **Node or npm is not recognized** — Install Node LTS, close PowerShell, and open it again.
- **PowerShell blocks npm.ps1** — Use the `npm.cmd` and `npx.cmd` commands shown above.
- **Cannot find package.json** — Open PowerShell in the extracted folder that contains that file.
- **Port 8787 is in use** — Run `$env:PORT=8788` followed by `npm.cmd run local`, then open `http://127.0.0.1:8788`. Reset the variable later with `Remove-Item Env:PORT`.
- **Room not found** — Check the six-character code and make sure both players use the same deployed URL or local server. Rooms expire after six hours and can only be joined before the match starts.
- **Deploy fails** — Check the Cloudflare login, the Worker name, and the error message. Free-tier limits can also stop requests. Review the [Cloudflare limits](https://developers.cloudflare.com/durable-objects/platform/limits/).
- **Install option missing** — Use the HTTPS URL in a supported browser. Refresh once and check the browser menu.

## Project notes

Rooms support up to eight players. The host starts the match. If the host leaves, the next player becomes host. Players use nicknames and a room code. A private session token is stored in the browser tab's session storage to reconnect after a refresh. Room data is deleted when everyone leaves or after six hours. Submitted drawings are shown to everyone in the room during results. Avoid using personal information as nicknames.

The local server is for testing. Cloudflare hosts the public version. This is a starter project for small games. Before a large public launch, add stronger abuse prevention, monitoring, and moderation appropriate to your audience.
