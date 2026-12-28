@echo off
setlocal
pushd "%~dp0"
set "PROJECT=%CD%\EverybodyIsAKing.uproject"
if not exist "EverybodyIsAKing.uproject" (echo Missing EverybodyIsAKing.uproject & goto incomplete)
if not exist "Source\Crown\Crown.Build.cs" (echo Missing Source\Crown\Crown.Build.cs & goto incomplete)
if not exist "Source\Crown\Crown.cpp" (echo Missing Source\Crown\Crown.cpp & goto incomplete)
if not exist "Source\Crown\Green.cpp" (echo Missing Source\Crown\Green.cpp & goto incomplete)
if not exist "Source\Crown\Green.h" (echo Missing Source\Crown\Green.h & goto incomplete)
if not exist "Source\Crown\GreenHud.cpp" (echo Missing Source\Crown\GreenHud.cpp & goto incomplete)
if not exist "Source\Crown\Realm.h" (echo Missing Source\Crown\Realm.h & goto incomplete)
if not exist "Source\EverybodyIsAKing.Target.cs" (echo Missing Source\EverybodyIsAKing.Target.cs & goto incomplete)
if not exist "Source\EverybodyIsAKingEditor.Target.cs" (echo Missing Source\EverybodyIsAKingEditor.Target.cs & goto incomplete)
set "UE=%UE_5_9_ROOT%"
if exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto found
set "UE=%USERPROFILE%\Documents\Unreal Engine 5\UE_5.9"
if exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto found
for /f "tokens=2,*" %%A in ('reg query "HKLM\SOFTWARE\EpicGames\Unreal Engine\5.9" /v InstalledDirectory 2^>nul') do set "UE=%%B"
if exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto found
set "UE=%ProgramFiles%\Epic Games\UE_5.9"
if exist "%UE%\Engine\Build\BatchFiles\Build.bat" goto found
echo Choose the UE 5.9 folder containing Engine.
set /p "UE=Engine folder: "
set "UE=%UE:"=%"
:found
set "EDITOR=%UE%\Engine\Binaries\Win64\UnrealEditor.exe"
if not exist "%EDITOR%" goto missing
echo.
echo    EVERYBODY IS A KING    /    THE GREENLANDS
echo.
echo    1   Play solo
echo    2   Two windows on this PC
echo    3   Open Unreal Editor
echo    4   Host a LAN game
echo    5   Join a LAN game
echo    6   Build only
echo.
choice /c 123456 /n /m "Choose 1-6: "
set "MODE=%errorlevel%"
if "%MODE%"=="5" goto address
goto build
:address
set /p "SERVERIP=Host IPv4 address: "
powershell.exe -NoProfile -Command "$addr=$null; if ($env:SERVERIP -notmatch '^([0-9]{1,3}\.){3}[0-9]{1,3}$' -or -not ([ipaddress]::TryParse($env:SERVERIP, [ref]$addr))) {exit 1}"
if errorlevel 1 goto address
:build
if not exist Saved mkdir Saved
echo Building with %UE%
echo First launch may take several minutes. See Saved\Build.txt for progress.
call "%UE%\Engine\Build\BatchFiles\Build.bat" EverybodyIsAKingEditor Win64 Development -Project="%PROJECT%" -WaitMutex -NoHotReloadFromIDE > "Saved\Build.txt" 2>&1
if errorlevel 1 goto failed
if "%MODE%"=="6" goto complete
if "%MODE%"=="3" goto editor
if "%MODE%"=="2" goto duo
if "%MODE%"=="4" goto host
if "%MODE%"=="5" goto join
start "" "%EDITOR%" "%PROJECT%" /Engine/Maps/Entry -game -windowed -ResX=1280 -ResY=800 -NoSplash
goto end
:editor
start "" "%EDITOR%" "%PROJECT%"
goto end
:host
start "" "%EDITOR%" "%PROJECT%" /Engine/Maps/Entry?listen -game -port=7777 -windowed -ResX=1280 -ResY=800 -NoSplash
goto end
:join
start "" "%EDITOR%" "%PROJECT%" %SERVERIP%:7777 -game -windowed -ResX=1280 -ResY=800 -NoSplash
goto end
:duo
set "RUNLOG=%CD%\Saved\KingHost-%RANDOM%.log"
start "" "%EDITOR%" "%PROJECT%" /Engine/Maps/Entry?listen -game -port=7777 -windowed -ResX=900 -ResY=640 -WinX=5 -WinY=30 -NoSplash -FORCELOGFLUSH -abslog="%RUNLOG%"
echo Waiting for the first king to spawn before joining...
powershell.exe -NoProfile -Command "for ($i=0;$i -lt 600;$i++){ if ((Test-Path -LiteralPath $env:RUNLOG) -and (Select-String -Quiet -LiteralPath $env:RUNLOG -SimpleMatch 'GREENLANDS_READY')) {exit 0}; Start-Sleep -Seconds 1 }; exit 1"
if errorlevel 1 goto timeout
start "" "%EDITOR%" "%PROJECT%" 127.0.0.1:7777 -game -windowed -ResX=900 -ResY=640 -WinX=920 -WinY=30 -NoSplash -log=KingGuest.log
goto end
:timeout
echo Host did not report ready. Check "%RUNLOG%".
goto wait
:complete
echo Build succeeded.
goto wait
:failed
type "Saved\Build.txt"
echo Build failed. See Saved\Build.txt for the first compiler or build rules error.
goto wait
:incomplete
echo Extract the entire project ZIP to a fresh folder and run its Launch.cmd.
goto wait
:missing
echo UnrealEditor.exe not found. Set UE_5_9_ROOT to the folder containing Engine.
:wait
pause
:end
popd
endlocal
