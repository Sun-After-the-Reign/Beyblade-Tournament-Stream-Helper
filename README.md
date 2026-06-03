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
