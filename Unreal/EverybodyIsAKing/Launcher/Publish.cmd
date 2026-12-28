@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0"
set "KIT=%CD%"
title Everybody Is a King - Publish a Windows playtest
if not exist "KingLauncher.exe" goto incomplete
if not exist "Tools\Package.exe" goto incomplete
set "PROJECT=%~f1"
if not defined PROJECT if exist "%CD%\EverybodyIsAKing.uproject" set "PROJECT=%CD%\EverybodyIsAKing.uproject"
if not defined PROJECT if exist "%CD%\..\EverybodyIsAKing.uproject" set "PROJECT=%CD%\..\EverybodyIsAKing.uproject"
if not defined PROJECT (
  echo Select the EverybodyIsAKing.uproject that you built successfully.
  for /f "usebackq delims=" %%F in (`powershell.exe -NoProfile -STA -Command "Add-Type -AssemblyName System.Windows.Forms; $d=New-Object System.Windows.Forms.OpenFileDialog; $d.Filter='Everybody Is a King|EverybodyIsAKing.uproject'; if ($d.ShowDialog() -eq 'OK') {$d.FileName}"`) do set "PROJECT=%%F"
)
if not defined PROJECT goto end
if not exist "%PROJECT%" goto incomplete
for %%P in ("%PROJECT%") do set "ROOT=%%~dpP"
if not exist "%ROOT%Source\Crown\Green.cpp" goto incomplete
set "UE=%UE_5_9_ROOT%"
if exist "%UE%\Engine\Build\BatchFiles\RunUAT.bat" goto build
set "UE=%USERPROFILE%\Documents\Unreal Engine 5\UE_5.9"
if exist "%UE%\Engine\Build\BatchFiles\RunUAT.bat" goto build
set "UE=%ProgramFiles%\Epic Games\UE_5.9"
if exist "%UE%\Engine\Build\BatchFiles\RunUAT.bat" goto build
set /p "UE=Path to UE_5.9 folder: "
set "UE=%UE:"=%"
:build
if not exist "%UE%\Engine\Build\BatchFiles\RunUAT.bat" goto incomplete
set "STAGE=%LOCALAPPDATA%\GreenlandsPublisher\Stage-%RANDOM%-%RANDOM%"
if exist "%STAGE%" goto incomplete
mkdir "%STAGE%" || goto incomplete
echo Building %PROJECT%
echo Close the Unreal Editor. The first package can take several minutes.
echo Packaging log: "%CD%\Package.log"
call "%UE%\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun -project="%PROJECT%" -noP4 -platform=Win64 -clientconfig=Development -build -cook -map=/Engine/Maps/Entry -stage -pak -iostore -compressed -prereqs -archive -archivedirectory="%STAGE%" -nodebuginfo -unattended -utf8output > "Package.log" 2>&1
if errorlevel 1 goto failed
cd /d "%KIT%"
"%KIT%\Tools\Package.exe" "%STAGE%"
if errorlevel 1 goto end
echo After testing you can remove the staging folder "%STAGE%".
goto end
:failed
echo Packaging failed. Check Package.log in this folder.
powershell.exe -NoProfile -Command "Get-Content -LiteralPath 'Package.log' -Tail 24"
goto end
:incomplete
echo Verify the extracted kit, the UE_5.9 folder and your working .uproject.
:end
pause
popd
endlocal
