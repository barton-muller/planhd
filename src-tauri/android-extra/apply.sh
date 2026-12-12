#!/usr/bin/env bash
# Run after `tauri android init`: adds the PlanHD launcher icons, the status-bar padding, and the home-screen widget (with its
# page bridge) to the generated Android project in src-tauri/gen/android, which is not kept in git.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
app="$here/../gen/android/app"
main=$(find "$here/../gen/android" -name MainActivity.kt | head -1)
pkg=$(grep -m1 '^package' "$main" | awk '{print $2}')
dir=$(dirname "$main")
for f in "$here"/kotlin/*.kt; do sed -e "s/__PKG__/$pkg/g" -e "s/__SHELL_BUILD__/${PLANHD_SHELL_BUILD:-dev}/g" "$f" > "$dir/$(basename "$f")"; done
cp -r "$here/../icons/android/." "$app/src/main/res/"
cp -r "$here/res/." "$app/src/main/res/"
mkdir -p "$app/src/main/assets"
cp "$here/../../THIRD_PARTY_LICENSES.md" "$here/../../LICENSE" "$app/src/main/assets/"
python3 - "$app" "$here" <<'PY'
import re, sys
app, here = sys.argv[1], sys.argv[2]
mf = f'{app}/src/main/AndroidManifest.xml'
s = open(mf).read()
if 'TodayWidget' not in s:
    s = s.replace('</application>', open(f'{here}/manifest-additions.xml').read() + '\n    </application>')
    s = s.replace('<application', '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n    <application', 1)
    open(mf, 'w').write(s)
gf = f'{app}/build.gradle.kts'
g = open(gf).read()
if 'net.openid:appauth' not in g:
    g = re.sub(r'dependencies\s*\{', 'dependencies {\n    implementation("androidx.webkit:webkit:1.12.1")\n    implementation("net.openid:appauth:0.11.1")', g, count=1)
    # AppAuth's redirect receiver listens for this scheme (the reversed client ID, as Google requires).
    g = re.sub(r'defaultConfig\s*\{', 'defaultConfig {\n        manifestPlaceholders["appAuthRedirectScheme"] = "com.googleusercontent.apps.%s"' % '1066519369127-qg94ced87q4irg92fn6lnanl987mke5u', g, count=1)
    open(gf, 'w').write(g)
PY
echo "android extras applied for package $pkg"
