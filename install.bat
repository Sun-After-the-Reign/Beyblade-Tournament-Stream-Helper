@echo off
title BeyX TSH - Installation
echo ================================
echo  Beyblade X Stream Helper Setup
echo ================================
echo.

:: Vérifie Python
python --version >nul 2>&1
if errorlevel 1 (
    echo ERREUR: Python n'est pas installe.
    echo Télécharge Python sur https://www.python.org/downloads/
    pause
    exit /b 1
)

:: Vérifie Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo ERREUR: Node.js n'est pas installe.
    echo Télécharge Node.js sur https://nodejs.org/
    pause
    exit /b 1
)

echo [1/4] Creation du venv Python...
cd backend
python -m venv venv
call venv\Scripts\activate

echo [2/4] Installation des dependances Python...
pip install -r requirements.txt
cd ..

echo [3/4] Installation des dependances Node.js...
cd frontend
npm install

echo [4/4] Build du frontend Electron...
npm run electron:build
cd ..

echo.
echo ================================
echo  Installation terminee !
echo  Lance BeyX TSH.exe pour demarrer
echo ================================
pause