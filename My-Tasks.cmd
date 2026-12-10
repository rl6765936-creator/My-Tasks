@echo off
rem Double-click: starts the My Tasks server and opens the app in the browser.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-my-tasks.ps1"
if errorlevel 1 pause
