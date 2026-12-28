@echo off
setlocal
pushd "%~dp0"
set "GOOS=windows"
set "GOARCH=amd64"
set "CGO_ENABLED=0"
if not exist Tools mkdir Tools
go build -trimpath -ldflags="-s -w -H windowsgui" -o KingLauncher.exe ./cmd/play
if errorlevel 1 exit /b 1
go build -trimpath -ldflags="-s -w" -o Tools/Package.exe ./cmd/publish
if errorlevel 1 exit /b 1
popd
