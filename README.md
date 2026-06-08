# Beyblade X Stream Helper

Application de scoreboard pour streams de tournois Beyblade X.

## Prérequis
- Python 3.10+
- Node.js 18+

## Installation

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

### Frontend
```bash
cd frontend
npm install
```

## Lancement
Double-cliquer sur `start.bat`

- Dashboard : http://localhost:5173
- API : http://localhost:8000
- Overlay OBS : http://localhost:8000/overlay

## OBS
Ajouter une source **Navigateur** avec l'URL `http://localhost:8000/overlay`
Dimensions : 1920×1080

## Installation (première fois)

1. Installe [Python 3.11+](https://www.python.org/downloads/)
2. Installe [Node.js 18+](https://nodejs.org/)
3. Clone le repo : git clone https://github.com/ChadLightX/beyblade-x-tsh.git
4. Lance `install.bat` (double-clic)
5. Lance `BeyX TSH.exe`

## Mises à jour