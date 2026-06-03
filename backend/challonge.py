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
        # https://challonge.com/bmshowdownx
        _tournament_id = segments[0]
    elif len(segments) >= 2:
        if segments[0] in LOCALE_CODES:
            # https://challonge.com/fr/bmshowdownx → bmshowdownx
            _tournament_id = segments[1]
        else:
            # https://challonge.com/myorg/bmshowdownx → myorg-bmshowdownx
            _tournament_id = f"{segments[0]}-{segments[1]}"

def _get(endpoint: str) -> dict:
    url = f"https://api.challonge.com/v1/{endpoint}"
    separator = "&" if "?" in url else "?"
    url += f"{separator}api_key={_api_key}"
    req = urllib.request.Request(url, headers={"User-Agent": "BeybladeXTSH/1.0"})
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
    """Retourne (phase_name, bracket_type) depuis le numéro de round Challonge"""
    
    # Grand Finals
    if round_num == 0:
        return "Grande finale", "GF"
    
    # Winners Bracket (round positif)
    if round_num > 0:
        bracket = "WB"
        if participants <= 1:
            return "Grande finale", "GF"
        wb_total_rounds = math.ceil(math.log2(participants))
        # Joueurs encore en lice dans le WB après ce round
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

    # Losers Bracket (round négatif)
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


def get_matches(state: str = "open") -> list[dict]:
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
            "station_id": m.get("station_id"),
            "station_name": m.get("station_name"),
        })
    
    matches.sort(key=lambda x: (x.get("suggested_play_order") or 999))
    return matches

def _round_label(round_num: int) -> str:
    if round_num > 0:
        return f"Winner's Round {round_num}"
    elif round_num < 0:
        return f"Loser's Round {abs(round_num)}"
    return "Grand Finals"

def is_configured() -> bool:
    return bool(_api_key and _tournament_id)

def get_stations() -> list[dict]:
    data = _get(f"tournaments/{_tournament_id}/stations.json")
    stations = []
    for item in data:
        s = item.get("station", {})
        stations.append({
            "id": s["id"],
            "name": s.get("name", ""),
            "livestream_url": s.get("livestream_url", "") or "",
        })
    return stations

def get_matches_by_station(station_id: int) -> list[dict]:
    """Retourne les matchs ouverts assignés à une station spécifique"""
    all_open = get_matches("open")
    all_progress = get_matches("in_progress")
    all_matches = all_progress + all_open
    return [m for m in all_matches if m.get("station_id") == station_id]