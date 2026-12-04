@echo off
rem Renders index.html to mou-hd.png (1920x1080) and mou-4k.png (3840x2160) with Chrome or Edge. Copy either PNG to a USB stick for the LED.
cd /d "%~dp0"
set "B=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set "U=file:///%CD:\=/%/index.html?still"
"%B%" --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --force-device-scale-factor=1 --virtual-time-budget=5000 --screenshot="%CD%\mou-hd.png" "%U%"
"%B%" --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --force-device-scale-factor=2 --virtual-time-budget=5000 --screenshot="%CD%\mou-4k.png" "%U%"
echo Done: mou-hd.png and mou-4k.png
