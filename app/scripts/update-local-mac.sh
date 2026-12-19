#!/bin/sh
# Rebuilds MotionStudio AI and installs it into /Applications, for use on this Mac only (not a release build).
# The result is an ad-hoc signed app (app/electron-builder.yml, the internal alpha profile) with the LGPL FFmpeg
# from app/vendor/ffmpeg-macos-arm64/ bundled. Projects and settings live outside the app and are not touched.
#
# Usage (from anywhere):  app/scripts/update-local-mac.sh [--build-only]
#   --build-only   build the app in app/release/ and stop; do not touch /Applications.
# It stops if the app is running: quit MotionStudio AI first. It never kills a process.
set -eu

APP_DIR=$(cd "$(dirname "$0")/.." && pwd)
cd "$APP_DIR"
NAME="MotionStudio AI"
BUILT="$APP_DIR/release/mac-arm64/$NAME.app"
TARGET="/Applications/$NAME.app"
BUILD_ONLY=0
[ "${1:-}" = "--build-only" ] && BUILD_ONLY=1

[ "$(uname -s)" = "Darwin" ] && [ "$(uname -m)" = "arm64" ] || { echo "this script is for an Apple-silicon Mac" >&2; exit 2; }
[ -f vendor/ffmpeg-macos-arm64/ffmpeg ] || {
  echo "no FFmpeg in vendor/ffmpeg-macos-arm64: build it first with scripts/build-ffmpeg-macos.sh" >&2
  echo "(the app would build, but export would report that no H.264 encoder is available)" >&2
  exit 2
}
if [ "$BUILD_ONLY" -eq 0 ] && pgrep -f "$NAME.app/Contents/MacOS/$NAME" >/dev/null 2>&1; then
  echo "$NAME is running: quit it, then run this again" >&2
  exit 1
fi

echo "1. build"
node node_modules/electron-vite/bin/electron-vite.js build
echo "2. package (ad-hoc signed, with the bundled FFmpeg)"
node node_modules/electron-builder/cli.js --mac dmg --arm64 --publish never
[ -d "$BUILT" ] || { echo "the build did not produce $BUILT" >&2; exit 1; }
codesign --verify --deep --strict "$BUILT"
[ -x "$BUILT/Contents/Resources/bin/ffmpeg" ] || { echo "FFmpeg is missing from the built app" >&2; exit 1; }

if [ "$BUILD_ONLY" -eq 1 ]; then
  echo "built: $BUILT"
  exit 0
fi

echo "3. install into /Applications"
# Copy beside the old app first, then swap, so a failed copy never leaves you without an app.
NEW="$TARGET.new"
rm -rf "$NEW"
ditto "$BUILT" "$NEW"
rm -rf "$TARGET"
mv "$NEW" "$TARGET"
echo "installed: $TARGET"
echo "open it from Launchpad or Spotlight. If macOS warns, right-click the app, choose Open, then confirm."
