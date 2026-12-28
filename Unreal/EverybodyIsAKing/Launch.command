#!/bin/bash
set -eu
cd "$(dirname "$0")"
ROOT="${UE_5_9_ROOT:-/Users/Shared/Epic Games/UE_5.9}"
PROJECT="$PWD/EverybodyIsAKing.uproject"
bash "$ROOT/Engine/Build/BatchFiles/Mac/Build.sh" EverybodyIsAKingEditor Mac Development -Project="$PROJECT" -WaitMutex
exec "$ROOT/Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor" "$PROJECT" "$@"
