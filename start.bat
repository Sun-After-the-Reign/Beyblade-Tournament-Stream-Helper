@echo off
title Beyblade X Stream Helper
echo Demarrage du backend...
start "BeyX Backend" cmd /k "cd /d %~dp0backend && venv\Scripts\activate && python -m uvicorn main:app --port 8000"
echo Attente du backend (3s)...
timeout /t 3 /nobreak > nul
echo Demarrage du frontend...
start "BeyX Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"
echo.
echo Beyblade X Stream Helper demarre !
echo Backend : http://localhost:8000
echo Frontend : http://localhost:5173
pause