import subprocess
import sys
import time
import webbrowser
from pathlib import Path

EXE_DIR = Path(sys.executable).parent.resolve()
ROOT = EXE_DIR.parent if EXE_DIR.name == "dist" else EXE_DIR

def kill_backend():
    """Tue le backend sur le port 8000"""
    subprocess.run(
        'for /f "tokens=5" %a in (\'netstat -aon ^| findstr :8000\') do taskkill /F /PID %a',
        shell=True, capture_output=True
    )

def launch():
    venv_python = ROOT / "backend" / "venv" / "Scripts" / "python.exe"

    if not venv_python.exists():
        import tkinter.messagebox as mb
        mb.showerror("Erreur", f"Python introuvable dans:\n{venv_python}")
        return

    # Tue un éventuel backend déjà en cours avant de relancer
    kill_backend()

    backend = subprocess.Popen(
        [str(venv_python), "-m", "uvicorn", "main:app", "--port", "8000"],
        cwd=str(ROOT / "backend"),
        creationflags=subprocess.CREATE_NO_WINDOW
    )

    time.sleep(3)

    electron_exe = ROOT / "frontend" / "dist" / "win-unpacked" / "Beyblade X Stream Helper.exe"
    if electron_exe.exists():
        # Lance Electron et ATTEND qu'il se ferme
        electron = subprocess.Popen([str(electron_exe)])
        electron.wait()  # ← bloque jusqu'à la fermeture d'Electron
    else:
        webbrowser.open("http://localhost:5173")
        input("Appuie sur Entrée pour fermer le backend...")

    # Quand Electron se ferme → tue le backend
    backend.terminate()
    kill_backend()

if __name__ == "__main__":
    launch()