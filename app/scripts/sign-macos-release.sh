#!/bin/sh
# Release signing for the macOS build (DEV-033 stage 2b; SR-48, SYS-11 AC3; DEPLOYMENT.md §16). Run by the owner on
# their own Mac. No credential is read from, or written to, this file or the repository: the signing identity is
# a name in the login keychain, and notarization uses a keychain profile made once with
#   xcrun notarytool store-credentials <profile-name>
# (Apple asks for the credentials there; they stay in the keychain). The profile name is not a secret.
#
# Before this script, build the app with the RELEASE profile so library validation stays on:
#   node node_modules/electron-builder/cli.js --mac dir --arm64 --publish never \
#     -c.mac.identity="Developer ID Application: <name> (<TEAMID>)" \
#     -c.mac.entitlements=packaging/entitlements.mac.plist -c.mac.entitlementsInherit=packaging/entitlements.mac.plist
#
# Usage (from app/): scripts/sign-macos-release.sh <path to the .app> <identity> <output folder> [notary profile]
#   identity: the full "Developer ID Application: ..." name, or "-" for a DRY RUN with an ad-hoc signature (the
#             steps run, nothing is notarized, and the result is not a release).
#   notary profile: required for a real identity; omitted, the script stops after signing and checking.
#
# What it does, in Apple's order (inside out, never --deep; TECH_STACK.md §7.1):
#   1. Re-signs Resources/bin (the dylibs, then ffmpeg and ffprobe) with the hardened runtime and NO entitlements:
#      electron-builder gives every executable the app's JIT entitlements, which FFmpeg does not need.
#   2. Re-seals the app bundle with the release entitlements (nested code keeps its signatures).
#   3. Checks: the signature, every Mach-O has the hardened runtime, one Team ID throughout (the precondition for
#      library validation), no disable-library-validation, and FFmpeg carries no entitlements.
#   4. Notarizes and staples the app, builds a DMG, signs, notarizes and staples it, and runs spctl.
# UNTESTED with a Developer ID until the Apple account exists (DEV-034). The dry run with "-" was tested (2026-12-19):
# it proves the mechanics (re-signing, entitlements, the checks). Its FFmpeg cannot start, by design: with no
# entitlements it keeps library validation, and an ad-hoc signature has no Team ID, so dyld refuses its dylibs
# ("different Team IDs"). That is the failure a Developer ID signature is expected to fix, not a script fault.
set -eu

[ "$#" -ge 3 ] && [ "$#" -le 4 ] || { sed -n '2,3p;12,16p' "$0" >&2; exit 2; }
APP=$1
IDENTITY=$2
OUT=$3
PROFILE=${4:-}
ENT="$(cd "$(dirname "$0")/.." && pwd)/packaging/entitlements.mac.plist"

[ -d "$APP/Contents/MacOS" ] || { echo "not an app bundle: $APP" >&2; exit 2; }
[ -f "$ENT" ] || { echo "missing $ENT" >&2; exit 2; }
BIN="$APP/Contents/Resources/bin"
[ -f "$BIN/ffmpeg" ] && [ -f "$BIN/ffprobe" ] || { echo "no bundled FFmpeg in $BIN" >&2; exit 2; }
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd)

DRY=0
if [ "$IDENTITY" = "-" ]; then
  DRY=1
  TS="--timestamp=none"
  echo "DRY RUN: ad-hoc signature, no notarization; this is not a release." >&2
else
  TS="--timestamp"
  security find-identity -v -p codesigning | grep -q -F "$IDENTITY" || { echo "identity not found in the keychain: $IDENTITY" >&2; exit 2; }
  [ -n "$PROFILE" ] || echo "no notary profile given: signing and checks only, no notarization." >&2
fi

fail() { echo "FAIL: $*" >&2; exit 1; }

echo "1. re-sign Resources/bin without entitlements"
for f in "$BIN"/*.dylib "$BIN/ffmpeg" "$BIN/ffprobe"; do
  codesign --force --options runtime $TS --sign "$IDENTITY" "$f"
done

echo "2. re-seal the app with the release entitlements"
codesign --force --options runtime $TS --entitlements "$ENT" --sign "$IDENTITY" "$APP"

echo "3. checks"
codesign --verify --deep --strict "$APP" || fail "signature does not verify"
TEAMS=""
COUNT=0
# Every Mach-O file in the bundle: the hardened runtime on each, and the Team ID set.
while IFS= read -r f; do
  COUNT=$((COUNT + 1))
  INFO=$(codesign -dv "$f" 2>&1) || fail "unsigned Mach-O: $f"
  echo "$INFO" | grep -q "flags=.*runtime" || fail "no hardened runtime: $f"
  TEAMS="$TEAMS
$(echo "$INFO" | sed -n 's/^TeamIdentifier=//p')"
done <<EOF
$(find "$APP" -type f -exec sh -c 'file -b "$1" | grep -q "Mach-O" && printf "%s\n" "$1"' _ {} \;)
EOF
[ "$COUNT" -gt 0 ] || fail "no Mach-O files found"
DISTINCT=$(echo "$TEAMS" | sed '/^$/d' | sort -u | wc -l | tr -d ' ')
if [ "$DRY" -eq 0 ]; then
  [ "$DISTINCT" -eq 1 ] || fail "expected one Team ID across $COUNT Mach-O files, found $DISTINCT"
  echo "$TEAMS" | sed '/^$/d' | sort -u | grep -q "not set" && fail "a Mach-O file has no Team ID"
fi
APP_ENT=$(codesign -d --entitlements :- "$APP" 2>/dev/null || true)
echo "$APP_ENT" | grep -q "disable-library-validation" && fail "the app carries disable-library-validation"
for f in "$BIN/ffmpeg" "$BIN/ffprobe"; do
  if codesign -d --entitlements :- "$f" 2>/dev/null | grep -q "<key>"; then fail "$f carries entitlements"; fi
done
echo "   $COUNT Mach-O files, all with the hardened runtime; Team IDs: $DISTINCT; ffmpeg and ffprobe carry no entitlements"

if [ "$DRY" -eq 1 ]; then echo "dry run finished; nothing notarized"; exit 0; fi
[ -n "$PROFILE" ] || { echo "signed and checked; stopping before notarization (no profile)"; exit 0; }

NAME=$(basename "$APP" .app)
echo "4. notarize and staple the app"
ZIP="$OUT/$NAME.zip"
rm -f "$ZIP"
ditto -c -k --keepParent "$APP" "$ZIP"
xcrun notarytool submit "$ZIP" --keychain-profile "$PROFILE" --wait
xcrun stapler staple "$APP"
spctl -a -vv "$APP"

echo "5. build, sign, notarize and staple the DMG"
STAGE=$(mktemp -d "$OUT/dmg.XXXXXX")
ditto "$APP" "$STAGE/$NAME.app"
ln -s /Applications "$STAGE/Applications"
DMG="$OUT/$NAME.dmg"
rm -f "$DMG"
hdiutil create -volname "$NAME" -srcfolder "$STAGE" -ov -format UDZO "$DMG"
rm -rf "$STAGE"
codesign --force $TS --sign "$IDENTITY" "$DMG"
xcrun notarytool submit "$DMG" --keychain-profile "$PROFILE" --wait
xcrun stapler staple "$DMG"
spctl -a -t open --context context:primary-signature -vv "$DMG"
echo "done: $DMG"
echo "next: run scripts/smoke-packaged.mjs on the signed app, and read the fuses again (they must be unchanged)."
