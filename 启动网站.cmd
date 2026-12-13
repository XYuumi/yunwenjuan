@echo off
cd /d "%~dp0"
set DQ_PORT=8765
python -B launch.py
if errorlevel 1 pause
