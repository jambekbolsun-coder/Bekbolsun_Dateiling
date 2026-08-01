@echo off
cd /d "%~dp0"
echo.
echo Bekbolsun Deteiling local server
echo Open: http://localhost:5500
echo Press Ctrl+C to stop.
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:5500"
python -m http.server 5500
pause
