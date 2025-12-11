@echo off
REM Restart dev server: kill anything on port 3000, then npm run dev
REM Usage: double-click or run in cmd/PowerShell

cd /d "%~dp0"

REM Use Python script to do the heavy lifting (py launcher is standard on Windows)
py -3 restart_dev.py

REM Keep window open if run by double-click
pause
