#!/bin/zsh
# Builds "Comics Reader.app" into release/. Needs Node.js and Apple's Command Line Tools.
set -e
cd "${0:A:h}/.."

if ! xcrun --find swiftc >/dev/null 2>&1; then
  echo "Building the app needs Apple's Command Line Tools. Run: xcode-select --install"
  exit 1
fi

npm run build

app="release/Comics Reader.app"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"

# One app for both Apple silicon and Intel Macs.
compiling=()
for arch in arm64 x86_64; do
  xcrun swiftc -O -swift-version 5 -target $arch-apple-macos14.0 desktop/main.swift -o "$work/$arch" &
  compiling+=($!)
done
for pid in $compiling; do wait $pid; done
lipo -create "$work/arm64" "$work/x86_64" -output "$app/Contents/MacOS/Comics Reader"

cp -R dist "$app/Contents/Resources/web"
rm "$app/Contents/Resources/web/sw.js" # only the browser version needs it
sed "s/VERSION/$(node -p "require('./package.json').version")/" desktop/Info.plist > "$app/Contents/Info.plist"

mkdir "$work/AppIcon.iconset"
for size in 16 32 128 256 512; do
  for scale in 1 2; do
    px=$((size * scale))
    name=icon_${size}x${size}$([[ $scale == 2 ]] && echo @2x || true).png
    sed "s/width=\"1024\" height=\"1024\"/width=\"$px\" height=\"$px\"/" desktop/icon.svg > "$work/icon.svg"
    sips -s format png "$work/icon.svg" --out "$work/AppIcon.iconset/$name" >/dev/null
  done
done
iconutil -c icns "$work/AppIcon.iconset" -o "$app/Contents/Resources/AppIcon.icns"

codesign --force --sign - "$app"
echo "Built $app"
