# Everybody Is a King

**The Greenlands • First playable • 1–4 players**

Everyone gets a crown, a banner, three infantry and two archers. Lead your troops down the hill, cross the river and drive the bandits away. Choose a decree, then take on the Black Knight. Keep an eye on the size of his horse.

## Mac and Windows cross-play

[Host the game in Friendslop](https://play.friendslop.us/?host=https://github.com/spinthariscope/everybodyisaking/tree/main/games/my-game). Use a current desktop browser with WebGL 2 enabled. Chrome on both computers is a good first test. The host enters a name and room password, clicks **Host this game**, and shares the **room invite** with the other players. Guests open that invite on Mac or Windows. Only one player should create a room. Keep the host tab open until the match ends.

No local installation is needed to join. If the browser reports a WebGL error, check graphics acceleration, relaunch it and try again. If orders are unresponsive, click the view button once to focus the game. Each computer controls its own army and camera. On recognized software graphics drivers the game lowers the 3D resolution and draws fewer plants, rocks and clouds. The bridge, terrain, units and controls stay the same.

## Play in two windows

From the repository root on the host, use Node.js 24 and a WebGL 2 browser. On macOS, open Terminal. On Windows, use Command Prompt, or use `npm.cmd` in PowerShell. Run

```sh
npm run play -- --game=my-game
```

1. At [localhost:8080](http://localhost:8080/?game=my-game), choose **Everybody Is a King**. Enter a name and create a room. Enable **Little Kings** for half damage and automatic crown recovery.
2. Open the invite link in a second window, or enter the six-character room code under **Join room**. Use a different name. Each player gets their own camera. Only the focused window takes keyboard input. For simultaneous play, use separate computers.
3. Have the host press **Start match**. You can also start alone or add a bot in the lobby. All bots use the same tactics in this build.
4. Walk down the hill together. Try sending the first squad charging across the bridge while the second hangs back. Next round, send both together. Compare which soldiers get through.

## Play on separate computers

**Same home network.** On the host, use the host computer's LAN address in place of 192.168.1.50 below. This opens the server on that interface. Use a room password and share the LAN link only with your group.

In Windows PowerShell, run

```powershell
$env:ALLOWED_HOSTS = "192.168.1.50"
npm.cmd run play -- --host 192.168.1.50 --game=my-game
```

On macOS or Linux, run

```sh
ALLOWED_HOSTS=192.168.1.50 npm run play -- --host 192.168.1.50 --game=my-game
```

Each device should open `http://192.168.1.50:8080` using that same substituted address. Allow the port on the host’s private network if your firewall asks. Stop the server with Ctrl+C after playing.

**After an update.** Start a new hosted room from the link above to pick up the latest commit. Existing rooms keep the version they started with.

## Checking choppy play

The top-right counter shows the frames drawn per second and network round-trip time in milliseconds. The ping measures the connection to the server or relay. A guest's full delay also includes the host and the simulation. **CPU** means the browser reported a software graphics driver.

Click the counter or press **F** to switch between **Auto** and **Fast** on your computer. Auto adjusts 3D resolution as performance changes. Fast uses a smaller fixed drawing buffer. The interface stays sharp in both modes. Hover over the counter to check the current buffer size. Compare the readings after a few seconds at the same spot on the hill, then again in combat.

## Controls

| Key | Action |
| --- | --- |
| WASD or arrows | Move. W heads toward the castle. Walk out of the river to swim ashore. |
| 1 | Follow. Troops form up behind you and engage nearby threats. |
| 2 | Charge. Attack the nearest enemy, even on the far bank. |
| 3 | Hold the current position. |
| 4 | Defend in a ring around the king. |
| 5 | Retreat at a sprint, then resume following. |
| Space or left click | Swing at a nearby target. Hold to keep fighting. |
| E | Fire the catapult on the right bank. Everyone close to the basket can fly. |
| F or FPS counter | Switch between Auto and Fast graphics. |
| V or view button | Toggle chase and tactical views independently. |
| Mouse wheel or two-finger scroll | Scroll down for tactical view and up for chase view. Momentum from one swipe keeps the selected view. |
| Tab / Enter / Esc | Scores, chat and the multiplayer menu. |

After the bandits fall, use 1–3 or click a decree. Every king chooses separately. Missing the 22-second window grants two infantry. When the Black Knight winds up, get clear of the red circle. If a king falls, stand by the crown for 1.25 seconds. Losing every crown ends a Normal match. In Little Kings, a fallen king returns after four seconds.

## Develop

Start with [the kit guide](../../docs/making-a-game.md). Run `npm run dev` from the repository root, then reload the browser after client changes. The prototype adds no runtime dependencies.

| File | Change here |
| --- | --- |
| server.js | Authoritative movement, squads, combat, rescues, upgrades, win and loss conditions |
| shared/field.js | Terrain, colors, river and catapult coordinates |
| client/art.js | Procedural low-poly models and landscape |
| client/index.js | Camera, interpolation, controls, effects and sound |
| client/hud.js | Orders, objectives, decrees and results |
| bot.js | Optional AI ally |
| tests/greenlands.test.js | Gameplay regression tests |

Run the game tests with `node --test games/my-game/tests/greenlands.test.js` and the kit tests with `npm test`. To try the hosted path locally, start with `DEV_CDN=1 npm start` in a POSIX shell or `$env:DEV_CDN="1"; npm start` in PowerShell. Enter `games/my-game` in the GitHub field.

## Desktop browser checks

The [two-player check](../../scripts/desktop-test/play.js) starts a temporary local server. Its browser dependencies are separate from the game. Run these commands in macOS Terminal or Windows Command Prompt from the repository root.

```sh
npm ci
cd scripts/desktop-test
npm ci
npx playwright install chromium --only-shell
node play.js chromium chromium local
node play.js chromium chromium relay
```

On macOS, also run `npx playwright install webkit` and `node play.js webkit chromium relay` in the test directory. The relay check exercises the sandbox and host worker with local game files. Playwright WebKit tests the engine used by Safari. Validate installed Safari and real device input separately.

The Windows GitHub runner uses software graphics and limits browser animation callbacks to two per second so two clients can share the VM. It checks controls, WebGL and connectivity at that rate. Local runs and the game itself have no such limit. Use real hardware to evaluate smoothness.

For a mixed-device test, use one Mac and one Windows PC. Have one king hold position while the other changes view, then cross the bridge and charge together. Both players should see the same battle and the same result. Repeat with the other computer hosting.

## What this test covers

This is one short, fixed encounter. The camera tracks each king from the south and can rise to a tactical view. The physics model uses simple separation, launch arcs, knockback and slow swimming. Scenery is decorative. Friendly sword damage, ghost controls, free camera orbit, shops, campaign saves and shared-screen play are outside this build.

The next test is whether a child can identify their own troops after the two armies cross. If that works, try larger armies and measure frame time and snapshot size on the slowest device before building more regions. The current collision pass compares every pair of units. The link-hosted version also depends on one player's browser staying connected.
