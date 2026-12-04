@echo off
rem Records index.html into seamless 30-second looping videos for the LED (copy an MP4 to a USB stick and set the TV to repeat):
rem   navy:  mou-loop-hd.mp4 (1920x1080), mou-loop-4k.mp4 (3840x2160)
rem   white: mou-loop-light-hd.mp4, mou-loop-light-4k.mp4
rem   logos without their names: the same with "plain-" (mou-loop-plain-hd.mp4, mou-loop-light-plain-4k.mp4, ...)
rem Needs Node.js, Chrome or Edge, and ffmpeg. Uses the processor; export-video-gpu.bat uses the graphics card and is faster.
cd /d "%~dp0"
for %%V in ("hd" "4k" "hd light" "4k light" "hd plain" "4k plain" "hd light plain" "4k light plain") do (
  node make-video.mjs %%~V %1 || goto :fail
)
echo Done: 8 videos (mou-loop-*.mp4)
pause
exit /b 0
:fail
echo Video export failed - see the message above.
pause
exit /b 1
