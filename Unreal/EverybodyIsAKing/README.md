# Everybody Is a King • Unreal Engine 5.9

A native C++ prototype of the Greenlands campaign. Each player controls a king with a personal banner and five troops. This directory stands alone. No Node.js, browser or Friendslop account is needed.

## Windows

1. Extract the entire folder to a writable local path such as `C:\Games\EverybodyIsAKing`. Keep Source, Config and Content together. Use UE 5.9 and a compatible Visual Studio C++ toolchain with Game development with C++, MSVC and the Windows SDK.
2. Double-click **Launch.cmd**. It looks for the Epic installation and prompts for the UE folder if needed. For a custom installation you can set `UE_5_9_ROOT` to the directory containing Engine.
3. Pick **1** to build and play solo, **2** for two windows on this computer, **3** for the editor, **4** to host on a trusted LAN, **5** to join by host IPv4 address or **6** just to build. The first build and shader preparation can take several minutes. Close previous editor and game processes before rebuilding.
4. Inside the editor, click **Play**. The empty Entry map is intentional. The game creates the world at runtime. For editor multiplayer choose two players, Play As Listen Server and New Editor Window. The two-window launcher uses separate processes and waits for the host to spawn before starting the guest.
5. On LAN use matching builds and allow the game on the private network. The listen server uses UDP 7777. Keep the host open. No public matchmaking, passwords or Internet relay. If only one keyboard is available, click each window in turn.

If a build fails, keep **Saved/Build.txt**. For launch issues collect the latest log in Saved/Logs or Saved/KingHost-*.log. The Windows launcher runs UnrealBuildTool locally. This archive contains source and no compiled executable.

## Mac

Install the matching engine and Xcode toolchain. From the project directory run `bash Launch.command` to build and open the editor. For a direct game launch use `bash Launch.command /Engine/Maps/Entry -game -windowed` or replace the map with the host's LAN IPv4 address. Set UE_5_9_ROOT for a nonstandard installation.

## First playtest

Walk down the hill. Point across the bridge, check the cyan landing marker and right-click. Follow your soldiers and hold Space. Plant with Q after recalling with R to recover nearby helmets. At the fork one player can explore each side. Clearing either road unlocks the next boss. Look for the striped cart, chests and optional gold posts. Defeat the Black Knight and his defenders to finish.

| Input | Effect |
| --- | --- |
| WASD or arrows | Move your king. Water slows the party. |
| Left click or Space | Hold for repeated melee swings. |
| Q | Tap to guard or retrieve. Hold 0.3 s and release to throw. |
| Right click | Throw up to 15 m. Cyan marks the preview and gold the active radius. |
| R | Recall and briefly disengage. |
| E | Fire the catapult near the east end of the starting hill. |
| M | Open the live trade and perks panel. P cycles perks. B buys a recruit and H buys a feast within 5 m of the merchant. |
| G / V | Expand the map / switch camera height. |
| Enter | King 1 can restart after victory. |

Carried, guarding and charging banners engage at 5, 6 and 11 metres respectively. Hold a planted guard banner on an uncontested unlocked post for five seconds. Forge improves melee, Range removes archers at Bonk, Infirmary speeds recovery, Powder Mill removes bombers at Duke, Barracks removes gate shields and Bell Tower removes the final escort. Gold goes to each player's purse. Fallen kings recover beside an ally or return to camp after six seconds.

## Scope and verification

This first port uses generated low-poly geometry and Unreal replication. It simplifies the merchant stock, roaming army tactics, campaign rewards and knockback. The browser lobby, bot players, skirmish selection, full ragdolls, audio and some special encounters are not included. The native and browser clients cannot play in the same session.

The campaign rules are in Source/Crown/Realm.h. Source/Crown/Green.cpp owns the authoritative 20 Hz simulation, input, replication and camera. Source/Crown/GreenHud.cpp draws the instanced field and HUD. No external content packs required. Runtime-generated scenery does not appear while editing the empty map.

Run the portable tests from this folder with `g++ -std=c++20 -O2 Tests/sim.cpp -o sim && ./sim`. These tests exercise the same C++ rules as the server. They do not build the Unreal module or test graphics, input, or networking. The Unreal editor build, Windows and Mac launchers, and multiplayer playtest still need validation with the installed engine.
