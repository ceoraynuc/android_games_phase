#!/usr/bin/env python3
"""Repairs a Playwright headless recording and converts it to MP4.

Chromium's screencast under software rendering sometimes delivers frames at half size; Playwright
paints those into the top-left quarter of the fixed-size video. This detects such frames (the rest of
the frame is flat) and scales the quarter back up to full size.

Usage: python3 tools/fix-video.py in.webm out.mp4 [start_seconds] [duration_seconds]
"""
import subprocess, sys
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
ss = sys.argv[3] if len(sys.argv) > 3 else '0'
dur = sys.argv[4] if len(sys.argv) > 4 else None
W, H, FPS = 844, 390, 25

cmd = ['ffmpeg', '-v', 'error', '-ss', ss, '-i', src]
if dur: cmd += ['-t', dur]
cmd += ['-vf', f'fps={FPS},scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
dec = subprocess.Popen(cmd, stdout=subprocess.PIPE)
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dst], stdin=subprocess.PIPE)
size = W * H * 3
hw, hh = W // 2, H // 2
fixed = total = 0
while True:
    buf = dec.stdout.read(size)
    if len(buf) < size:
        break
    f = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    total += 1
    right = f[:, hw + 6:, :].reshape(-1, 3).astype(np.int16)
    bottom = f[hh + 6:, :hw, :].reshape(-1, 3).astype(np.int16)
    bg = np.median(right, axis=0)
    flat = lambda a: (np.abs(a - bg).max(axis=1) < 10).mean()
    if flat(right) > 0.97 and flat(bottom) > 0.97:
        q = f[:hh, :hw, :]
        f = q.repeat(2, axis=0).repeat(2, axis=1)
        if f.shape[0] < H: f = np.vstack([f, f[-1:].repeat(H - f.shape[0], axis=0)])
        if f.shape[1] < W: f = np.hstack([f, f[:, -1:].repeat(W - f.shape[1], axis=1)])
        f = np.ascontiguousarray(f[:H, :W])
        fixed += 1
    enc.stdin.write(f.tobytes())
enc.stdin.close(); enc.wait(); dec.wait()
print(f'{total} frames, {fixed} half-size frames upscaled -> {dst}')
