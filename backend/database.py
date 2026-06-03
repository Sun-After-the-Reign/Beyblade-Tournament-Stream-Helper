from data_loader import load_all, build_image_url

db = load_all()

NO_RATCHET_BITS = {"OPerate", "TuRbo"}
NO_RATCHET_BLADES = {"Bullet Griffon", "Aegis Rampart", "Bison Burrow"}

def get_blades() -> list[dict]:
    result = []
    for row in db["blades"]:
        name = row.get("BLADE", "").strip()
        if name:
            result.append({
                "name": name,
                "image": build_image_url("Blade", name),
                "cx_type": row.get("CUSTOM", "NO").strip(),
                "no_ratchet": name in NO_RATCHET_BLADES,
            })
    return result

def get_ratchets() -> list[dict]:
    result = []
    for row in db["ratchets"]:
        name = row.get("RATCHET", "").strip()
        if name:
            result.append({
                "name": name,
                "image": build_image_url("Ratchet", name),
            })
    return result

def get_bits() -> list[dict]:
    result = []
    for row in db["bits"]:
        short = row.get("BIT", "").strip()
        full = row.get("FULL NAME", "").strip()
        name = full if full else short
        if short:
            result.append({
                "name": name,
                "short": short,
                "image": build_image_url("Bit", name),
                "no_ratchet": name in NO_RATCHET_BITS,
            })
    return result

def get_all() -> dict:
    return {
        "blades":   get_blades(),
        "ratchets": get_ratchets(),
        "bits":     get_bits(),
    }



