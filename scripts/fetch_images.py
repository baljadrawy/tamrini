#!/usr/bin/env python3
"""Download exercise thumbnail images from wger.de and map them to our exercises."""

import urllib.request
import json
import os
import time

OUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'public', 'exercises')
os.makedirs(OUT_DIR, exist_ok=True)

# Manual mapping: our exercise id → wger image URL (best match by English name)
IMAGES = {
    # Chest
    1:  'https://wger.de/media/exercise-images/192/Bench-press-1.png',       # Barbell Bench Press
    2:  'https://wger.de/media/exercise-images/192/Bench-press-1.png',       # Machine Chest Press
    3:  'https://wger.de/media/exercise-images/97/Dumbbell-bench-press-1.png', # Dumbbell Press
    4:  'https://wger.de/media/exercise-images/100/Decline-bench-press-1.png', # Decline Chest Press
    5:  'https://wger.de/media/exercise-images/41/Incline-bench-press-1.png',  # Incline Barbell Press
    6:  'https://wger.de/media/exercise-images/16/Incline-press-1.png',        # Incline Machine Press
    7:  'https://wger.de/media/exercise-images/97/Butterfly-machine-2.png',   # Machine Chest Fly
    # Biceps
    8:  'https://wger.de/media/exercise-images/81/Biceps-curl-1.png',          # Dumbbell Biceps Curl
    9:  'https://wger.de/media/exercise-images/129/Standing-biceps-curl-1.png', # Barbell Biceps Curl
    10: 'https://wger.de/media/exercise-images/86/Bicep-hammer-curl-1.png',    # Hammer Curl
    11: 'https://wger.de/media/exercise-images/81/Biceps-curl-1.png',          # Concentrated Curl
    # Back
    12: 'https://wger.de/media/exercise-images/143/Cable-seated-rows-2.png',   # Lat Pulldown (closest)
    13: 'https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-1.png', # Dumbbell Row
    14: 'https://wger.de/media/exercise-images/61/Close-grip-bench-press-1.png', # Close Grip Lat Pulldown
    15: 'https://wger.de/media/exercise-images/143/Cable-seated-rows-2.png',   # Seated Cable Row
    16: 'https://wger.de/media/exercise-images/106/T-bar-row-1.png',           # T-Bar Row
    17: 'https://wger.de/media/exercise-images/128/Hyperextensions-1.png',     # Back Extension
    18: 'https://wger.de/media/exercise-images/143/Cable-seated-rows-2.png',   # Seated Row Machine
    # Triceps
    19: 'https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-1.png', # Reverse Grip Pushdown
    20: 'https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-1.png', # Tricep Pushdown Rope
    21: 'https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-1.png', # Straight Bar Pushdown
    22: 'https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-1.png', # Overhead Extension
    23: 'https://wger.de/media/exercise-images/84/Lying-close-grip-triceps-press-to-chin-1.png', # Seated Machine
    # Shoulders
    24: 'https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-2.png', # Front Raises
    25: 'https://wger.de/media/exercise-images/119/seated-barbell-shoulder-press-large-1.png', # Shoulder Press Machine
    26: 'https://wger.de/media/exercise-images/123/dumbbell-shoulder-press-large-1.png', # Dumbbell Shoulder Press
    27: 'https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-2.png', # Lateral Raises
    28: 'https://wger.de/media/exercise-images/148/lateral-dumbbell-raises-large-2.png', # Plate Front Raise
    29: 'https://wger.de/media/exercise-images/109/Barbell-rear-delt-row-1.png', # Rear Delt Fly
    # Traps
    30: 'https://wger.de/media/exercise-images/150/Barbell-shrugs-1.png',      # Barbell Shrugs
    31: 'https://wger.de/media/exercise-images/151/Dumbbell-shrugs-2.png',     # Dumbbell Shrugs
    # Legs
    32: 'https://wger.de/media/exercise-images/154/lying-leg-curl-machine-large-1.png', # Leg Extension
    33: 'https://wger.de/media/exercise-images/130/Narrow-stance-hack-squats-1-1024x721.png', # Hack Squats
    34: 'https://wger.de/media/exercise-images/191/Front-squat-1-857x1024.png',  # Squats
    35: 'https://wger.de/media/exercise-images/130/Narrow-stance-hack-squats-1-1024x721.png', # Leg Press
    36: 'https://wger.de/media/exercise-images/154/lying-leg-curl-machine-large-1.png', # Leg Curls
    37: 'https://wger.de/media/exercise-images/113/Walking-lunges-1.png',      # Lunges
    38: 'https://wger.de/media/exercise-images/154/lying-leg-curl-machine-large-1.png', # Hip Adductor
    39: 'https://wger.de/media/exercise-images/128/Hyperextensions-1.png',    # Calf Raise
}

def download(ex_id, url):
    ext = url.split('.')[-1].lower()
    if ext not in ('jpg', 'jpeg', 'png', 'gif'):
        ext = 'jpg'
    out = os.path.join(OUT_DIR, f'{ex_id}.{ext}')
    if os.path.exists(out):
        print(f'  [{ex_id}] already exists, skip')
        return os.path.basename(out)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=10) as r, open(out, 'wb') as f:
            f.write(r.read())
        print(f'  [{ex_id}] ✓ {os.path.basename(out)}')
        return os.path.basename(out)
    except Exception as e:
        print(f'  [{ex_id}] ✗ {e}')
        return None

results = {}
for ex_id, url in IMAGES.items():
    fname = download(ex_id, url)
    if fname:
        results[ex_id] = fname
    time.sleep(0.1)

print(f'\nDownloaded {len(results)}/{len(IMAGES)} images')

# Write results as JSON for the DB update step
with open('/tmp/exercise_images.json', 'w') as f:
    json.dump(results, f)
print('Results saved to /tmp/exercise_images.json')
