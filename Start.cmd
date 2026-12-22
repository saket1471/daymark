@echo off
setlocal
cd /d "%~dp0"
py -3 -c "import tkinter, sys; assert sys.version_info >= (3,10)" >nul 2>&1
if not errorlevel 1 (
  py -3 windows.py
  if errorlevel 1 pause
  exit /b
)
python -c "import tkinter, sys; assert sys.version_info >= (3,10)" >nul 2>&1
if not errorlevel 1 (
  python windows.py
  if errorlevel 1 pause
  exit /b
)
echo Install Python 3.10 or newer for Windows with Tcl/Tk and the Python launcher.
pause
