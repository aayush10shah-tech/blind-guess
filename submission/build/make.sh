#!/bin/sh
# Records and assembles the demo. Run tts.py first, with the app served on port 8766.
set -e
node film.mjs
ffmpeg -y -loglevel error -f concat -safe 0 -i work/frames.txt -i work/voice.wav -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -crf 24 -preset medium -af "loudnorm=I=-15:TP=-1.5:LRA=11,apad=pad_dur=0.6" -c:a aac -b:a 128k -shortest -movflags +faststart ../BlindGuess_Demo.mp4
ffprobe -v error -show_entries format=duration,size -of csv=p=0 ../BlindGuess_Demo.mp4
ffmpeg -y -loglevel error -ss 3 -i ../BlindGuess_Demo.mp4 -vf "fps=1/9,scale=640:-1,tile=4x4" -frames:v 1 work/sheet.jpg
