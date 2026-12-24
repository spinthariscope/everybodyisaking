# Everybody Is a King

**The Greenlands • 1–4 players**

In the lobby, choose **Adventure** for a continuous journey or **Skirmish** for the original bridge and boss fight. Each king starts with one banner, five troops and an independent camera.

## Adventure

1. Cross Bandit Bridge and choose a decree. Each king can leave as soon as they choose.
2. Take the left fork into **Whispering Woods** for an ambush and a rolling log, or turn right into **Windmill Village** for bomb throwers and spinning blades. The hazards can fling friends and enemies alike. Split up freely. Clearing either route unlocks the next fight. The other stays open for extra gold.
3. Explore the edges for treasure. The Jester joins the king who opens the village cage. Everyone gets gold. Look for the merchant at the next camp after the first route clears.
4. Defeat the guards and **Baron Bonk** beyond the second camp. In the Wildlands, clear **Mushroom Marsh** or **Cheese Ridge** and regroup at **Duke Dumpling**.
5. After defeating the Duke, enter the Black Kingdom. Break through **Iron Gate** and fight the **Black Knight** at the castle. His defeat ends the adventure for everyone, even if a side fight is still active.

### Roaming armies

In the Adventure lobby, select **Roaming armies**. **Wandering armies** sends a scout or patrol after the bridge, then dispatches armies at major milestones or after 60 seconds. **Rapid dispatches** cuts that interval to 15 seconds. Up to two commanders can be active. **Off** keeps the original encounters. Skirmish ignores this setting.

For a specific playtest, choose one of the eight **Test** entries. That army replaces the bridge defenders for one encounter. The adventure continues afterward without more wandering armies. Enable **Little Kings** to practice with automatic crown rescues.

| Army | Commander | What to watch for |
| --- | --- | --- |
| Scouting Party | Sir Runsalot | A chicken hat, a hasty retreat and an alert to nearby columns |
| Royal Patrol | General Pancake | A defensive circle and a flip that can launch his own soldiers |
| King Hunters | The Duke of Ducks | A beaked hunting party that favors isolated kings |
| Reclamation Army | Lord Plunger | Marches toward a friendly bonus post and guards it. Ownership stays with you. |
| Reinforcement Column | Captain Catastrophe | Heads for an active fight and sometimes bombs his own feet |
| Treasure Caravan | The Tax Goose | A fleeing wagon worth 30 gold per king |
| Royal Legion | Sir Cumference | A birthday cake, 14 followers and a powerful knockback |
| Rival King | King Me the Third | Three crowns and alternating charges and defensive circles |

The enemy follows its officer’s physical flag. Watch for the throw, charge and recall. On the map, **!** marks a sighting, **?** marks the last known position and **$** marks loot. Every king shares sightings.

Defeat the moustached officer first. Survivors can run away, fight on or wave white flags. Walk your king into the gold ring around the dropped flag. It becomes collectible after 1.25 seconds and expires after 30 seconds. Each captured banner pays 10 gold per king, or 30 for the caravan. The finder can recruit up to two surviving volunteers per flag and six per adventure. Shield bearers become Knights, archers become Wizards, bandits become Jesters and bombers become Cheesemongers.

### Optional banner posts

Walk into a gold circle, recall with **R** and tap **Q**. Defend the planted banner for five seconds. Enemies inside pause the capture. Removing the last guard banner resets it. A charge throw does not claim a post. Once the flag changes color, recall your banner and move on. Allies can take different posts at the same time.

| Post | Benefit for the whole party |
| --- | --- |
| A · Forge | Kings, Knights and Jesters deal 20% more melee damage. |
| B · Range | Remove archers from both waves at Bonk’s Camp. |
| C · Infirmary | Recover wounded troops in one second in the field or at camp. |
| D · Powder Mill | Remove bomb throwers from Duke Dumpling’s fight. |
| E · Barracks | Remove shield bearers from Iron Gate. |
| F · Bell Tower | Remove the Black Knight’s escort. |

Each post awards 10 gold per king once. Sabotage removes matching defenders even during a fight. After that encounter is cleared, the post still pays gold. Each region’s posts unlock after the previous boss, starting with the bridge.

Press **G** or click the map to expand it. The ring marks your king. Numbers show the party, red dots show wounded soldiers, green crosses mark active camps and M follows the merchant. Nearby secrets appear when a king scouts them. The world keeps moving while the map is open.

**Recovering soldiers** — A helmet marks each wounded soldier. Recall with **R**, then tap **Q** to plant a guard banner within six metres. After two seconds, nearby wounded soldiers from any army get back up with 60% health. Alternatively, stand within four metres of an active campfire for two seconds to recover all of your own missing troops at full health. A thrown banner orders a charge and cannot heal. Fallen kings still need a crown rescue.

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
3. Have the host press **Start match**. You can also start alone or add a bot in the lobby. Bots favor alternate branches based on their player number.
4. Walk down the hill together. Try throwing a banner across the bridge while the other king guards the near bank. Next round, send both together. Compare which soldiers get through.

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

## Try each opponent

In the lobby, choose **Bridge opponents** before starting. **Mixed patrol** puts archers, a shield bearer, a bomber and bandits at the bridge. In Skirmish, Baron Bonk also fights at the bridge. Select a practice encounter to face just that type on the bridge. **Bandits** restores the original lineup. The final Black Knight battle follows every lineup. **Little Kings** is useful for trying hits repeatedly.

| Lobby choice | Look for | Try this |
| --- | --- | --- |
| Archers | Green hats and longbows | Move sideways after they fire. Arrows hit the spot they aimed at. |
| Shield bearers | Tall blue shields with gold rims | Frontal hits deal 40% damage. Get behind them or attack during a knockback. |
| Bomb throwers | Goggles, orange helmets and lit bombs | Move out of the orange circle before the blast. The blast can toss the thrower's own troops. |
| Baron Bonk | Horned helmet and a giant gold hammer | Bait the red circle, recall your army, then charge after the slam. The Baron resists knockback and has extra health in practice. |

The host handles airborne movement, bounces and collisions. A hard landing can knock over one other character without extra damage. Fallen troops use short-lived jointed ragdolls on each screen, capped at ten. Only their poses can differ between players. Fallen kings still leave a crown for rescue.

## Try all five classes

Leave **Playtest • all five classes** enabled in the lobby for one of each class and a guaranteed Cheesemonger in the shop. With it off, a second Knight takes the fifth spot and the shop rolls a 20% chance of stocking a Cheesemonger for everyone in that match.

| Troop | What to watch for |
| --- | --- |
| Knight | Draws nearby enemies and takes 35% less damage. |
| Wizard | Fires explosive fireballs that splash onto nearby enemies. |
| Jester | Flips into a hammer smash that knocks back groups of bandits. |
| Chef | Tosses bread to the nearby ally with the lowest health percentage, including other kings. Each loaf heals up to 15 HP. Chefs never attack. |
| Cheesemonger | Rolls giant wheels through both armies. Enemies take damage and allies get tossed without losing health. |

## One banner per king

Your army follows the banner. Carry it to travel together, plant it to guard a spot, or throw it to charge. A recalled army disengages briefly to regroup around you. Press **M** to pick a perk. **Fortress** reduces incoming damage by 25% for troops in range. **Valor** increases troop damage by 25%. **Swift** increases troop movement speed by 25%.

Move the pointer over the field to preview a throw. The cyan pennant marks the landing point, even when the cursor is beyond the 15 metre limit. A dashed cyan circle shows the 11 metre attack radius. The count shows enemies currently inside it. Aim again by moving the pointer or holding **Q**. After landing, a solid gold ring marks the active area. Press **V** for a wider view.

## Shared rewards and the traveling merchant

Every king earns 10 gold for the first enemy defeated and 10 more for clearing the bridge. Each treasure chest (eleven in Adventure, two in Skirmish) adds 10 gold per king when anyone walks close. Chests open once. Everyone has a separate purse for the match.

Look for the red and cream cart on the left as you descend. Press **M** within five metres of it to trade. The merchant crosses the river after the bridge is clear. Everyone can also shop directly in the decree window before choosing a bonus. You can skip the shop and choose immediately.

Each cleared branch and Bonk’s Camp also pay everyone 10 gold. Each king can hire one recruit and buy one feast. These limits reset at the second camp and each later merchant stop. The cart always offers a Knight (10) and two randomly chosen classes from Wizard (15), Jester (15) and Chef (20). A rare Cheesemonger costs 20 when stocked. The feast (10) fully heals your surviving troops and king. Everyone sees the same goods and buying a recruit leaves it available for other players.

## Controls

| Key | Action |
| --- | --- |
| WASD or arrows | Move. W heads toward the castle. Walk out of the river to swim ashore. |
| M | Change banner perks and shop. The battle continues with the menu open. |
| Q | Plant to guard within 6 metres, or retrieve your banner. Hold for 0.3 seconds and release to throw toward the cursor. |
| Right click | Throw up to 15 metres away to charge enemies within 11 metres of the landing point. |
| R | Recall the banner even in flight and regroup around the king. |
| Space or left click | Swing at a nearby target. Hold to keep fighting. |
| E | Fire the catapult on the right bank. Everyone close to the basket can fly. |
| G | Expand or close the Adventure map. |
| F or FPS counter | Switch between Auto and Fast graphics. |
| V or view button | Toggle chase and tactical views independently. |
| Mouse wheel or two-finger scroll | Scroll down for tactical view and up for chase view. Momentum from one swipe keeps the selected view. |
| Tab / Enter / Esc | Scores, chat and the multiplayer menu. |

After the bridge is clear, shop if you wish, then click a decree. Every king chooses separately. Missing the 22-second window grants two knights. When the Black Knight winds up, get clear of the red circle. If a king falls, stand by the crown for 1.25 seconds. Losing every crown ends a Normal match. In Little Kings, a fallen king returns after four seconds.

## Develop

Start with [the kit guide](../../docs/making-a-game.md). Run `npm run dev` from the repository root, then reload the browser after client changes. The prototype adds no runtime dependencies.

| File | Change here |
| --- | --- |
| server.js | Authoritative movement, squads, combat, rescues, upgrades, win and loss conditions |
| shared/field.js | Terrain, colors, river and catapult coordinates |
| shared/companies.js | Classes, banner perks, prices, resources and recall |
| client/roster.js | Roster, banner perks and shop |
| shared/enemies.js | Enemy lineups, health, attack radii and shield coverage |
| client/ragdoll.js | Falling bodies, joints and ground contacts |
| client/art.js | Procedural low-poly models and landscape |
| client/index.js | Camera, interpolation, controls, effects and sound |
| client/hud.js | Banner controls, objectives, decrees and results |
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

For a mixed-device test, use one Mac and one Windows PC. Have one king plant a Guard banner while the other changes view, then cross the bridge and attack together. Both players should see the same battle and the same result. Repeat with the other computer hosting.

## What this test covers

Adventure has three hand-built regions. The Duke uses the Baron’s hammer attack. Skirmish keeps the original short encounter. The camera tracks each king from the south and can rise to a tactical view. The physics model uses simple separation, launch arcs, knockback and slow swimming. Scenery is decorative. Friendly sword damage, ghost controls, free camera orbit, campaign saves and shared-screen play are outside this build.

The next test is whether a child can identify their own troops after the two armies cross. If that works, try larger armies and measure frame time and snapshot size on the slowest device before building more regions. The current collision pass compares every pair of units. The link-hosted version also depends on one player's browser staying connected.
