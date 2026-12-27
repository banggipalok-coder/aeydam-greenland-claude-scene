#!/bin/bash
# suara + musik + efek -> work/mix.wav (sepanjang video, tanpa ekor)
set -e; cd "$(dirname "$0")"
python3 audio.py && python3 mix.py assets/voiceover.wav work/music.wav work/sfx.wav --out work/mix_raw.wav --dur $(python3 -c "import json;print(json.load(open('work/sfx.json'))['TOTAL']/30)")
P=$(ffmpeg -hide_banner -i work/mix_raw.wav -af loudnorm=I=-14:TP=-2.2:LRA=11:print_format=json -f null - 2>&1 | tail -12 | tr -d ' ",\t')
g() { echo "$P" | grep "^$1:" | cut -d: -f2; }
ffmpeg -v error -y -i work/mix_raw.wav -af "loudnorm=I=-14:TP=-2.2:LRA=11:linear=true:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset)" -ar 48000 -ac 2 work/mix.wav
ffprobe -v error -show_entries format=duration -of csv=p=0 work/mix.wav
