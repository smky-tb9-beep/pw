@echo off
rem Renders index.html to PNG with Chrome or Edge. Copy any PNG to a USB stick for the LED.
rem   navy:  mou-hd.png (1920x1080), mou-4k.png (3840x2160)
rem   white: mou-light-hd.png, mou-light-4k.png
rem   logos without their names: the same four with "-plain" (mou-plain-hd.png, mou-light-plain-4k.png, ...)
cd /d "%~dp0"
set "B=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not exist "%B%" set "B=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
set "U=file:///%CD:\=/%/index.html?still"
call :shot mou "%U%"
call :shot mou-light "%U%&theme=light"
call :shot mou-plain "%U%&logos=plain"
call :shot mou-light-plain "%U%&theme=light&logos=plain"
echo Done: mou, mou-light, mou-plain, mou-light-plain (each -hd.png and -4k.png)
exit /b 0

:shot
"%B%" --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --force-device-scale-factor=1 --virtual-time-budget=5000 --screenshot="%CD%\%1-hd.png" %2
"%B%" --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --force-device-scale-factor=2 --virtual-time-budget=5000 --screenshot="%CD%\%1-4k.png" %2
exit /b 0
