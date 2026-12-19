#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.local/bin:$HOME/Android/Sdk/platform-tools:$HOME/Android/Sdk/emulator:$PATH"
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
export DISPLAY="${DISPLAY:-:0}"

PROJECT_DIR="/home/nipun/schemer"
mkdir -p "$PROJECT_DIR/.data"

# 1. Start Express + Supabase API server if not listening on 3000
if ! ss -tln | grep -q ':3000 '; then
  cd "$PROJECT_DIR"
  nohup env COREPACK_ENABLE_DOWNLOAD_PROMPT=0 PORT=3000 NODE_ENV=development npx tsx server/_core/index.ts > "$PROJECT_DIR/.data/api-server.log" 2>&1 &
  sleep 2
fi

# 2. Start Expo Metro bundler if not listening on 8081
if ! ss -tln | grep -q ':8081 '; then
  cd "$PROJECT_DIR"
  nohup env EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 EXPO_USE_METRO_WORKSPACE_ROOT=1 EXPO_PORT=8081 npx expo start --localhost --port 8081 > "$PROJECT_DIR/.data/expo-metro.log" 2>&1 &
  sleep 3
fi

# 3. Start visible persistent Android emulator if offline
if ! adb devices | grep -q 'device$'; then
  android emulator start medium_phone
fi

# 4. Forward Metro (8081) + API/Supabase SSE (3000) to Android
adb reverse tcp:3000 tcp:3000
adb reverse tcp:8081 tcp:8081

# 5. Launch FarmAssist inside Expo Go
adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081" host.exp.exponent || true
