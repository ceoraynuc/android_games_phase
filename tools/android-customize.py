#!/usr/bin/env python3
"""Applies the per-game Android tweaks to a Capacitor android/ project (idempotent).

Usage: python3 tools/android-customize.py games/<folder>

- copies <game>/android-res/** (launcher icons, splash) into android/app/src/main/res
- locks the main activity to landscape (sensorLandscape)
- makes the app theme fullscreen and keeps the screen awake while playing
"""
import os, re, shutil, sys

game = os.path.abspath(sys.argv[1])
android = os.path.join(game, 'android')
res_src = os.path.join(game, 'android-res')
res_dst = os.path.join(android, 'app', 'src', 'main', 'res')
if not os.path.isdir(android):
    sys.exit(f'no android/ project in {game} (run: npx cap add android)')

if os.path.isdir(res_src):
    for root, _, files in os.walk(res_src):
        rel = os.path.relpath(root, res_src)
        os.makedirs(os.path.join(res_dst, rel), exist_ok=True)
        for f in files:
            shutil.copyfile(os.path.join(root, f), os.path.join(res_dst, rel, f))
    print('copied launcher icon + splash resources')

manifest = os.path.join(android, 'app', 'src', 'main', 'AndroidManifest.xml')
m = open(manifest, encoding='utf-8').read()
if 'android:screenOrientation' not in m:
    m = re.sub(r'(<activity\b)', r'\1\n            android:screenOrientation="sensorLandscape"', m, count=1)
if 'android.permission.WAKE_LOCK' not in m:
    m = m.replace('</manifest>', '    <uses-permission android:name="android.permission.WAKE_LOCK" />\n</manifest>')
open(manifest, 'w', encoding='utf-8').write(m)
print('manifest: landscape locked')

styles = os.path.join(res_dst, 'values', 'styles.xml')
if os.path.exists(styles):
    s = open(styles, encoding='utf-8').read()
    if 'android:windowFullscreen' not in s:
        s = re.sub(r'(<style name="AppTheme.NoActionBar"[^>]*>)',
                   r'\1\n        <item name="android:windowFullscreen">true</item>\n        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>', s, count=1)
        open(styles, 'w', encoding='utf-8').write(s)
    print('styles: fullscreen theme')
