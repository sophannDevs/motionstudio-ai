#!/bin/sh
# Builds the minimal LGPL FFmpeg for macOS arm64 (DEV-033; DEC-029, DEC-044). The configure line is pinned here so a
# release can be rebuilt and its source and configure text hosted beside the binaries (LICENSES.md LIC-04).
#
# Usage: scripts/build-ffmpeg-macos.sh <ffmpeg-9.1 source folder> <empty work folder> <stage folder>
#   - the source folder is the extracted, signature-checked ffmpeg-9.1.tar.xz;
#   - the stage folder gets ffmpeg, ffprobe and the versioned dylibs, flat, for resources/bin (git-ignored vendor/).
# Run from anywhere; nothing is installed system-wide and nothing leaves the three folders.
set -eu

[ "$#" -eq 3 ] || { echo "usage: $0 <source> <work> <stage>" >&2; exit 2; }
SRC=$(cd "$1" && pwd)
WORK=$2
STAGE=$3
[ -x "$SRC/configure" ] || { echo "no configure script in $SRC" >&2; exit 2; }
mkdir -p "$WORK" "$STAGE"
WORK=$(cd "$WORK" && pwd)
STAGE=$(cd "$STAGE" && pwd)
[ -z "$(ls -A "$WORK")" ] || { echo "work folder must be empty" >&2; exit 2; }

# The macOS floor matches Electron's own (LSMinimumSystemVersion 13.0 in Electron 45.7.0). The prefix map keeps the
# build folder out of the binaries. Both go through the environment so `ffmpeg -buildconf` shows no local path.
export MACOSX_DEPLOYMENT_TARGET=13.0
export CFLAGS="-ffile-prefix-map=$SRC=src -ffile-prefix-map=$WORK=build"

cd "$WORK"
# No --enable-gpl, --enable-nonfree, --enable-version3 or external library: the licence stays LGPL 2.1 or later.
# --disable-autodetect turns VideoToolbox off, so it is enabled by name. The component lists are what the app uses
# (app/src/main/export/ffmpegArgs.ts, app/src/main/assets/audioProbe.ts); only an encode of every preset proves them.
"$SRC/configure" \
  --prefix=/usr/local --arch=arm64 \
  --enable-shared --disable-static \
  --disable-everything --disable-autodetect --disable-network \
  --disable-doc --disable-debug --disable-ffplay \
  --enable-ffmpeg --enable-ffprobe \
  --enable-videotoolbox --enable-swscale --enable-swresample --enable-avfilter \
  --enable-encoder=aac,h264_videotoolbox \
  --enable-decoder=rawvideo,pcm_u8,pcm_s16le,pcm_s24le,pcm_s32le,pcm_f32le,mp3float,mp3,flac,vorbis \
  --enable-demuxer=rawvideo,wav,mp3,ogg,flac \
  --enable-muxer=mp4 \
  --enable-parser=aac,mpegaudio,flac,vorbis \
  --enable-protocol=file,pipe \
  --enable-filter=vflip,scale,format,aresample,aformat,anull,null,buffer,buffersink,abuffer,abuffersink,fps \
  --enable-bsf=aac_adtstoasc,extract_extradata \
  --install-name-dir=@rpath \
  --extra-ldflags=-Wl,-rpath,@executable_path

make -j"$(sysctl -n hw.ncpu)"
make install DESTDIR="$WORK/install"

# Flat layout: the tools find their libraries beside them (@executable_path). Only the versioned names the tools
# link against are copied, as real files, so nothing depends on symlinks surviving packaging.
LIB="$WORK/install/usr/local/lib"
cp "$WORK/install/usr/local/bin/ffmpeg" "$WORK/install/usr/local/bin/ffprobe" "$STAGE/"
for f in "$LIB"/lib*.*.*.*.dylib; do
  base=$(basename "$f")                       # libavcodec.63.24.100.dylib
  name=${base%%.*}                            # libavcodec
  major=$(echo "$base" | cut -d. -f2)         # 63
  cp "$f" "$STAGE/$name.$major.dylib"
done

# Release checks (TECH_STACK.md §7.1 experiment 1 and 3): licence, configure line, encoders, no local path.
"$STAGE/ffmpeg" -hide_banner -L | grep -q "version 2.1 of the License" || { echo "FAIL: not LGPL 2.1 or later" >&2; exit 1; }
if "$STAGE/ffmpeg" -hide_banner -buildconf | grep -E -q -e "--enable-(gpl|nonfree|version3|libopenh264)"; then echo "FAIL: forbidden option in -buildconf" >&2; exit 1; fi
ENC=$("$STAGE/ffmpeg" -hide_banner -encoders)
echo "$ENC" | grep -q " h264_videotoolbox " && echo "$ENC" | grep -q " aac " || { echo "FAIL: encoders missing" >&2; exit 1; }
if "$STAGE/ffmpeg" -hide_banner -buildconf | grep -q -e "$SRC" -e "$WORK"; then echo "FAIL: local path in -buildconf" >&2; exit 1; fi
echo "ffmpeg checks passed; staged in $STAGE"
