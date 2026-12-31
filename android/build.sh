#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STEAD_DIR="$(cd "$ROOT_DIR/.." && pwd)"
WEB_SRC="$STEAD_DIR/web"
ASSETS_WWW="$ROOT_DIR/app/src/main/assets/www"
RES_DIR="$ROOT_DIR/app/src/main/res"
JAVA_DIR="$ROOT_DIR/app/src/main/java"
MANIFEST="$ROOT_DIR/app/src/main/AndroidManifest.xml"
BUILD_DIR="$ROOT_DIR/build"
KEYSTORE_DIR="$ROOT_DIR/keystore"
KEYSTORE="$KEYSTORE_DIR/stead-debug.jks"
RELEASES_DIR="$STEAD_DIR/releases"
FINAL_APK="$RELEASES_DIR/Stead-Android16.apk"

ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
ANDROID_JAR="$ANDROID_HOME/platforms/android-36/android.jar"
BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0"

AAPT2="$BUILD_TOOLS/aapt2"
D8="$BUILD_TOOLS/d8"
ZIPALIGN="$BUILD_TOOLS/zipalign"
APKSIGNER="$BUILD_TOOLS/apksigner"

for tool in "$AAPT2" "$D8" "$ZIPALIGN" "$APKSIGNER" javac keytool python3; do
  command -v "$tool" >/dev/null 2>&1 || [ -x "$tool" ] || {
    echo "ERROR: Required tool not found: $tool" >&2
    exit 1
  }
done

[ -f "$ANDROID_JAR" ] || { echo "ERROR: Missing $ANDROID_JAR" >&2; exit 1; }
[ -d "$WEB_SRC" ] || { echo "ERROR: Missing web source directory $WEB_SRC" >&2; exit 1; }

echo "==> [1/7] Syncing web assets -> assets/www/"
rm -rf "$ASSETS_WWW"
mkdir -p "$ASSETS_WWW"
python3 - "$WEB_SRC" "$ASSETS_WWW" <<'PY'
import os, shutil, sys
src, dst = sys.argv[1], sys.argv[2]
skip_names = {".DS_Store", "Thumbs.db", "server.js", "node_modules", "qa"}
skip_exts = {".map", ".tmp"}
count = 0
for root, dirs, files in os.walk(src):
    dirs[:] = [d for d in sorted(dirs) if d not in skip_names and not d.startswith(".")]
    rel_root = os.path.relpath(root, src)
    target_root = dst if rel_root == "." else os.path.join(dst, rel_root)
    os.makedirs(target_root, exist_ok=True)
    for f in sorted(files):
        if f in skip_names or f.startswith("."):
            continue
        if any(f.endswith(ext) for ext in skip_exts):
            continue
        shutil.copy2(os.path.join(root, f), os.path.join(target_root, f))
        count += 1
print(f"    Synced {count} web asset files cleanly.")
PY

echo "==> [2/7] Compiling Android resources with aapt2 (API 36)"
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$RELEASES_DIR"
"$AAPT2" compile --dir "$RES_DIR" -o "$BUILD_DIR/res.zip"

echo "==> [3/7] Linking resources, manifest, and assets (minSdk=26, targetSdk=36)"
"$AAPT2" link \
  --auto-add-overlay \
  -I "$ANDROID_JAR" \
  --manifest "$MANIFEST" \
  --java "$BUILD_DIR/gen" \
  -A "$ROOT_DIR/app/src/main/assets" \
  --min-sdk-version 26 \
  --target-sdk-version 36 \
  --version-code 1 \
  --version-name 1.0.0 \
  -o "$BUILD_DIR/base.apk" \
  "$BUILD_DIR/res.zip"

echo "==> [4/7] Compiling Java sources (OpenJDK 21 -> Java 17 bytecode)"
mapfile -t JAVA_FILES < <(find "$BUILD_DIR/gen" "$JAVA_DIR" -name '*.java' | sort)
javac \
  --release 17 \
  -Xlint:all \
  -Xlint:-deprecation \
  -Xlint:-options \
  -cp "$ANDROID_JAR" \
  -d "$BUILD_DIR/classes" \
  "${JAVA_FILES[@]}"

echo "==> [5/7] Dexing bytecode with d8 (--min-api 26)"
mapfile -t CLASS_FILES < <(find "$BUILD_DIR/classes" -name '*.class' | sort)
"$D8" \
  --min-api 26 \
  --lib "$ANDROID_JAR" \
  --output "$BUILD_DIR/dex" \
  "${CLASS_FILES[@]}"

echo "==> [6/7] Packaging classes.dex and aligning APK"
cp "$BUILD_DIR/base.apk" "$BUILD_DIR/unaligned.apk"
python3 - "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/dex" <<'PY'
import os, sys, zipfile
apk_path, dex_dir = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk_path, "a", compression=zipfile.ZIP_DEFLATED) as zf:
    for fname in sorted(os.listdir(dex_dir)):
        if fname.endswith(".dex"):
            zf.write(os.path.join(dex_dir, fname), fname)
print("    Added dex files into APK.")
PY
"$ZIPALIGN" -f -p 4 "$BUILD_DIR/unaligned.apk" "$BUILD_DIR/aligned.apk"

echo "==> [7/7] Signing & verifying APK (v1 + v2 + v3)"
mkdir -p "$KEYSTORE_DIR"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -noprompt \
    -keystore "$KEYSTORE" \
    -storepass android \
    -keypass android \
    -alias steaddebug \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -dname "CN=Stead Debug,O=Stead Living,C=IN" >/dev/null 2>&1
fi

"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-pass pass:android \
  --ks-key-alias steaddebug \
  --key-pass pass:android \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$FINAL_APK" \
  "$BUILD_DIR/aligned.apk"

"$APKSIGNER" verify --print-certs "$FINAL_APK"
echo ""
echo "APK built successfully: $FINAL_APK"
ls -lh "$FINAL_APK"
sha256sum "$FINAL_APK"
