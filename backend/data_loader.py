import urllib.request
import urllib.parse
import csv
import io
import json

SHEET_ID = "1Wshh88T0oDORXXr4F7xVYK0cjBRMXYJE5KzoPjss_no"
GITHUB_BASE = "https://raw.githubusercontent.com/Sun-After-the-Reign/Beyblade-X-Parts-Image-Database/master"
GITHUB_API = "https://api.github.com/repos/Sun-After-the-Reign/Beyblade-X-Parts-Image-Database/contents"

SHEETS = {
    "blades":   "Blade Data",
    "ratchets": "Ratchet Data",
    "bits":     "Bit Data",
}

# Cache des vrais noms de fichiers GitHub par dossier
_file_cache: dict[str, dict[str, str]] = {}

def fetch_github_files(folder: str) -> dict[str, str]:
    """Retourne un dict {nom_sans_espaces_lowercase: nom_exact_fichier}"""
    if folder in _file_cache:
        return _file_cache[folder]
    try:
        url = f"{GITHUB_API}/{folder}"
        req = urllib.request.Request(url, headers={"User-Agent": "BeybladeXTSH"})
        with urllib.request.urlopen(req, timeout=10) as r:
            data = json.loads(r.read().decode("utf-8"))
        mapping = {}
        for item in data:
            if item["name"].endswith(".png"):
                key = item["name"].replace(".png", "").replace(" ", "").lower()
                mapping[key] = item["name"].replace(".png", "")
        _file_cache[folder] = mapping
        print(f"[DB] {folder} : {len(mapping)} images indexées depuis GitHub")
        return mapping
    except Exception as e:
        print(f"[DB] Erreur GitHub {folder} : {e}")
        return {}

def build_image_url(folder: str, name: str) -> str:
    """Trouve le vrai nom de fichier GitHub en ignorant casse et espaces"""
    files = fetch_github_files(folder)
    
    # Clé de recherche : sans espaces, sans parens, lowercase
    key = name.replace(" ", "").lower()
    
    if key in files:
        real_name = files[key]
        encoded = urllib.parse.quote(real_name)
        return f"{GITHUB_BASE}/{folder}/{encoded}.png"
    
    # Fallback : cherche sans les parenthèses
    key_no_paren = key.replace("(", "").replace(")", "").replace("-", "")
    for file_key, real_name in files.items():
        clean_key = file_key.replace("(", "").replace(")", "").replace("-", "")
        if clean_key == key_no_paren:
            encoded = urllib.parse.quote(real_name)
            return f"{GITHUB_BASE}/{folder}/{encoded}.png"
    
    return ""

def fetch_sheet(sheet_name: str) -> list[dict]:
    url = (
        f"https://docs.google.com/spreadsheets/d/{SHEET_ID}"
        f"/gviz/tq?tqx=out:csv&sheet={sheet_name.replace(' ', '%20')}"
    )
    with urllib.request.urlopen(url) as response:
        content = response.read().decode("utf-8")
    reader = csv.DictReader(io.StringIO(content))
    rows = []
    for row in reader:
        cleaned = {k.strip(): v.strip() for k, v in row.items() if k}
        if any(cleaned.values()):
            rows.append(cleaned)
    return rows

def load_all() -> dict:
    # Précharge les index GitHub
    for folder in ["Blade", "Ratchet", "Bit"]:
        fetch_github_files(folder)
    
    data = {}
    for key, sheet_name in SHEETS.items():
        try:
            data[key] = fetch_sheet(sheet_name)
            print(f"[DB] {sheet_name} : {len(data[key])} entrées chargées")
        except Exception as e:
            print(f"[DB] Erreur sur {sheet_name} : {e}")
            data[key] = []
    return data