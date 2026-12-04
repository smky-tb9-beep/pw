@echo off
rem Same as export-video.bat, but Chrome draws on the graphics card and the video is encoded by NVIDIA NVENC (needs an NVIDIA card).
call "%~dp0export-video.bat" gpu
