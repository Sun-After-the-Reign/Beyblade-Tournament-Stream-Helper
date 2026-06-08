import urllib.request
import urllib.parse
import json
import math

_api_key = ""
_tournament_id = ""
_participants_cache: dict = {}

LOCALE_CODES = {'en', 'fr', 'de', 'es', 'pt', 'ru', 'ja', 'zh', 'ko', 'it', 'nl', 'pl', 'tr'}

def set_credentials(api_key: str, tournament_url: str):
    global _api_key, _tournament_id
    _api_key = api_key

    url = tournament_url.rstrip("/")
    parts = url.replace("https://challonge.com/", "").replace("http://challonge.com/", "")
    segments = [s for s in parts.split("/") if s]

    if len(segments) == 0:
        _tournament_id = ""
    elif len(segments) == 1:
        _tournament_id = segments[0]
    elif len(segments) >= 2:
        if segments[0] in LOCALE_CODES:
            _tournament_id = segments[1]
        else:
            _tournament_id = f"{segments[0]}-{segments[1]}"

def _get(endpoint: str) -> dict:
    """API Challonge v1 — clé en query param"""
    url = f"https://api.challonge.com/v1/{endpoint}"
    separator = "&" if "?" in url else "?"
    url += f"{separator}api_key={_api_key}"
    req = urllib.request.Request(url, headers={"User-Agent": "BeybladeXTSH/1.0"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read().decode("utf-8"))

def _get_v2(endpoint: str) -> dict:
    """API Challonge v2.1 — clé v1 dans le header Authorization"""
    url = f"https://api.challonge.com/v2.1/{endpoint}"
    req = urllib.request.Request(url, headers={
        "User-Agent": "BeybladeXTSH/1.0",
        "Authorization-Type": "v1",
        "Authorization": _api_key,
        "Content-Type": "application/vnd.api+json",
        "Accept": "application/json",
    })
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read().decode("utf-8"))

def get_tournament_info() -> dict:
    data = _get(f"tournaments/{_tournament_id}.json")
    return data.get("tournament", {})

def get_participants() -> list[dict]:
    global _participants_cache
    data = _get(f"tournaments/{_tournament_id}/participants.json")
    participants = {}
    for item in data:
        p = item.get("participant", {})
        participants[p["id"]] = {
            "id": p["id"],
            "name": p.get("display_name") or p.get("name", "?"),
        }
    _participants_cache = participants
    return list(participants.values())

def _phase_from_round(round_num: int, participants: int) -> tuple[str, str]:
    if round_num == 0:
        return "Grande finale", "GF"

    if round_num > 0:
        bracket = "WB"
        if participants <= 1:
            return "Grande finale", "GF"
        wb_total_rounds = math.ceil(math.log2(participants))
        remaining = participants / (2 ** round_num)

        if round_num >= wb_total_rounds:
            phase = "Finale WB"
        elif round_num >= wb_total_rounds - 1:
            phase = "Demi-finales WB"
        elif remaining <= 4:
            phase = "Quarts de finale WB"
        elif remaining <= 8:
            phase = "Top 8 WB"
        elif remaining <= 16:
            phase = "Top 16 WB"
        elif remaining <= 32:
            phase = "Top 32 WB"
        elif remaining <= 64:
            phase = "Top 64 WB"
        else:
            phase = f"WB Round {round_num}"
        return phase, bracket

    bracket = "LB"
    lb_round = abs(round_num)
    lb_total = (math.ceil(math.log2(participants)) - 1) * 2

    if lb_round >= lb_total:
        phase = "Finale LB"
    elif lb_round >= lb_total - 1:
        phase = "Demi-finales LB"
    elif lb_round >= lb_total - 3:
        phase = "Top 8 LB"
    elif lb_round >= lb_total - 5:
        phase = "Top 16 LB"
    elif lb_round >= lb_total - 7:
        phase = "Top 32 LB"
    else:
        phase = f"LB Round {lb_round}"

    return phase, bracket

def _round_label(round_num: int) -> str:
    if round_num > 0:
        return f"Winner's Round {round_num}"
    elif round_num < 0:
        return f"Loser's Round {abs(round_num)}"
    return "Grand Finals"

def get_matches(state: str = "open") -> list[dict]:
    """Retourne les matchs via API v1 (sans station_id)"""
    if not _participants_cache:
        get_participants()

    participants_count = len(_participants_cache)
    data = _get(f"tournaments/{_tournament_id}/matches.json?state={state}")
    matches = []

    for item in data:
        m = item.get("match", {})
        p1_id = m.get("player1_id")
        p2_id = m.get("player2_id")
        p1_name = _participants_cache.get(p1_id, {}).get("name", "?") if p1_id else "?"
        p2_name = _participants_cache.get(p2_id, {}).get("name", "?") if p2_id else "?"
        round_num = m.get("round", 0)
        phase_name, bracket_type = _phase_from_round(round_num, participants_count)

        matches.append({
            "id": m["id"],
            "round": round_num,
            "round_name": _round_label(round_num),
            "phase_name": phase_name,
            "bracket_type": bracket_type,
            "player1_id": p1_id,
            "player1_name": p1_name,
            "player2_id": p2_id,
            "player2_name": p2_name,
            "state": m.get("state", ""),
            "suggested_play_order": m.get("suggested_play_order"),
            "station_id": None,
            "station_name": "",
            "station_is_stream": False,
        })

    matches.sort(key=lambda x: (x.get("suggested_play_order") or 999))
    return matches

def get_stations() -> list[dict]:
    """Retourne les stations via API v2.1 (inclut match_id et stream_url)"""
    data = _get_v2(f"tournaments/{_tournament_id}/stations.json")
    stations = []
    for item in data.get("data", []):
        attrs = item.get("attributes", {})
        stations.append({
            "id": item["id"],
            "name": attrs.get("name", ""),
            "livestream_url": attrs.get("stream_url", "") or "",
            "match_id": attrs.get("match_id"),
        })
    return stations

def get_matches_with_station() -> list[dict]:
    """Matchs assignés à une station via API v2.1 (match_id dans attributes)"""
    if not _participants_cache:
        get_participants()

    try:
        stations_raw = _get_v2(f"tournaments/{_tournament_id}/stations.json")
    except Exception as e:
        print(f"[Challonge] Erreur stations v2.1 : {e}")
        return []

    # Construit mapping match_id → station depuis les attributes v2.1
    match_to_station = {}
    for item in stations_raw.get("data", []):
        attrs = item.get("attributes", {})
        match_id = attrs.get("match_id")
        if match_id:
            match_to_station[int(match_id)] = {
                "id": item["id"],
                "name": attrs.get("name", ""),
                "livestream_url": attrs.get("stream_url", "") or "",
            }

    print(f"[Challonge] Stations avec match assigné : {match_to_station}")

    if not match_to_station:
        print("[Challonge] Aucune station avec match_id — vérifier l'assignation dans Challonge")
        return []

    participants_count = len(_participants_cache)
    all_matches = []
    for state in ["open", "in_progress"]:
        try:
            data = _get(f"tournaments/{_tournament_id}/matches.json?state={state}")
            all_matches.extend(data)
        except:
            pass

    result = []
    for item in all_matches:
        m = item.get("match", {})
        mid = m.get("id")
        if mid not in match_to_station:
            continue

        p1_id = m.get("player1_id")
        p2_id = m.get("player2_id")
        p1_name = _participants_cache.get(p1_id, {}).get("name", "?") if p1_id else "?"
        p2_name = _participants_cache.get(p2_id, {}).get("name", "?") if p2_id else "?"
        round_num = m.get("round", 0)
        phase_name, bracket_type = _phase_from_round(round_num, participants_count)
        station = match_to_station[mid]

        result.append({
            "id": mid,
            "round": round_num,
            "round_name": _round_label(round_num),
            "phase_name": phase_name,
            "bracket_type": bracket_type,
            "player1_id": p1_id,
            "player1_name": p1_name,
            "player2_id": p2_id,
            "player2_name": p2_name,
            "state": m.get("state", ""),
            "suggested_play_order": m.get("suggested_play_order"),
            "station_id": station["id"],
            "station_name": station["name"],
            "station_is_stream": bool(station["livestream_url"]),
        })

    result.sort(key=lambda x: (0 if x["state"] == "in_progress" else 1,
                               x.get("suggested_play_order") or 999))
    return result

def get_matches_by_station(station_id: str) -> list[dict]:
    """Matchs d'une station spécifique"""
    all_matches = get_matches_with_station()
    return [m for m in all_matches if str(m.get("station_id")) == str(station_id)]

def is_configured() -> bool:
    return bool(_api_key and _tournament_id)
