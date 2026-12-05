@echo off
title Simple Web Server
echo Starting web server in: %cd%
echo.

:: Find an available port starting from 8000
set PORT=8000
:findport
netstat -ano | findstr ":%PORT% " >nul 2>&1
if not errorlevel 1 (
    set /a PORT+=1
    goto findport
)

echo Using port: %PORT%
echo Open: http://localhost:%PORT%/
echo.
echo Press Ctrl+C to stop the server
echo.

:: Start Python HTTP server
python -m http.server %PORT%

pause