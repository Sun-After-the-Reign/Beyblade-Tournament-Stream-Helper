from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from typing import List
import json
from profiles import profiles_db, save_profiles
import challonge as challonge_client

from models import MatchState, ScoreUpdate, PlayerUpdate, BeybladeUpdate, LastFinish, DeckReorder, PlayerProfile, ChallongeConfig, LoadMatchRequest
from state import match_state
from database import get_all as get_db

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="../overlays"), name="static")

@app.get("/overlay")
def get_overlay():
    return FileResponse("../overlays/scoreboard.html")


class ConnectionManager:
    def __init__(self):
        self.active: List[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket):
        self.active.remove(ws)

    async def broadcast(self, data: dict):
        for ws in self.active:
            await ws.send_text(json.dumps(data))

manager = ConnectionManager()


@app.get("/state")
def get_state():
    return match_state

@app.post("/players")
async def update_player(update: PlayerUpdate):
    player = match_state.player1 if update.player == 1 else match_state.player2
    if update.name is not None:
        player.name = update.name
    if update.current_bey is not None:
        player.current_bey = update.current_bey
    await manager.broadcast(match_state.model_dump())
    return match_state

@app.post("/deck")
async def update_deck(update: BeybladeUpdate):
    player = match_state.player1 if update.player == 1 else match_state.player2
    bey = player.deck[update.bey_index]
    for field in ["blade", "ratchet", "bit", "lock_chip", "assist_blade", "over_blade", "metal_blade"]:
        val = getattr(update, field)
        if val is not None:
            setattr(bey, field, val)
    await manager.broadcast(match_state.model_dump())
    return match_state

@app.post("/score")
async def add_score(update: ScoreUpdate):
    winAt = match_state.win_at

    match_state.last_finish = LastFinish(
        player=update.player,
        points=update.points,
        finish_type=update.finish_type,
        finish_id=match_state.last_finish.finish_id + 1
    )

    if update.player == 1 and match_state.score1 < winAt:
        match_state.score1 = min(match_state.score1 + update.points, winAt)
    elif update.player == 2 and match_state.score2 < winAt:
        match_state.score2 = min(match_state.score2 + update.points, winAt)

    await manager.broadcast(match_state.model_dump())
    return match_state

@app.post("/advance-round")
async def advance_round():
    p1_won = match_state.score1 >= match_state.win_at
    p2_won = match_state.score2 >= match_state.win_at

    if not p1_won and not p2_won:
        match_state.round_number += 1
        new_round = match_state.round_number

        # Le combo suit le round en cycle de 3 : round 1→0, 2→1, 3→2, 4→0, 5→1, 6→2, 7→0...
        new_bey_index = (new_round - 1) % 3
        match_state.player1.current_bey = new_bey_index
        match_state.player2.current_bey = new_bey_index

    await manager.broadcast(match_state.model_dump())
    return match_state

@app.post("/reset-score")
async def reset_score():
    match_state.score1 = 0
    match_state.score2 = 0
    await manager.broadcast(match_state.model_dump())
    return match_state

@app.post("/new-match")
async def new_match():
    match_state.score1 = 0
    match_state.score2 = 0
    match_state.round_number = 1
    match_state.player1.current_bey = 0
    match_state.player2.current_bey = 0
    match_state.player1.name = "Joueur 1"
    match_state.player2.name = "Joueur 2"
    match_state.last_finish = LastFinish()
    from models import Beyblade
    match_state.player1.deck = [Beyblade(), Beyblade(), Beyblade()]
    match_state.player2.deck = [Beyblade(), Beyblade(), Beyblade()]
    await manager.broadcast(match_state.model_dump())
    return match_state

@app.post("/reorder-deck")
async def reorder_deck(update: DeckReorder):
    player = match_state.player1 if update.player == 1 else match_state.player2
    deck = player.deck
    i, j = update.index_a, update.index_b
    if 0 <= i < len(deck) and 0 <= j < len(deck):
        deck[i], deck[j] = deck[j], deck[i]
    await manager.broadcast(match_state.model_dump())
    return match_state

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await manager.connect(ws)
    await ws.send_text(json.dumps(match_state.model_dump()))
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(ws)

@app.get("/beyblades")
def get_beyblades():
    return get_db()

@app.post("/beyblades/reload")
def reload_beyblades():
    from data_loader import load_all
    import database
    database.db = load_all()
    return {"status": "ok", "counts": {k: len(v) for k, v in database.db.items()}}

@app.post("/settings")
async def update_settings(data: dict):
    for key in ["phase", "bracket", "tournament_name", "round_number", "format", "win_at"]:
        if key in data:
            val = data[key]
            if key in ["format", "win_at", "round_number"]:
                val = int(val)
            setattr(match_state, key, val)
    await manager.broadcast(match_state.model_dump())
    return match_state

@app.get("/profiles")
def get_profiles():
    return profiles_db

@app.post("/profiles")
async def save_profile(profile: PlayerProfile):
    profiles_db[profile.name] = {"name": profile.name}
    save_profiles(profiles_db)
    return {"status": "ok", "saved": profile.name}

@app.delete("/profiles/{profile_name}")
async def delete_profile(profile_name: str):
    if profile_name in profiles_db:
        del profiles_db[profile_name]
        save_profiles(profiles_db)
        return {"status": "ok"}
    return {"status": "not found"}

@app.post("/profiles/{profile_name}/load")
async def load_profile(profile_name: str, target: dict):
    player_num = target.get("player", 1)
    if profile_name not in profiles_db:
        return {"status": "not found"}
    profile = profiles_db[profile_name]
    player = match_state.player1 if player_num == 1 else match_state.player2
    player.name = profile["name"]
    player.current_bey = 0
    await manager.broadcast(match_state.model_dump())
    return match_state


@app.post("/challonge/connect")
async def challonge_connect(config: ChallongeConfig):
    try:
        challonge_client.set_credentials(config.api_key, config.tournament_url)
        info = challonge_client.get_tournament_info()
        challonge_client.get_participants()
        
        tournament_name = info.get("name", "")
        if tournament_name:
            match_state.tournament_name = tournament_name
        
        await manager.broadcast(match_state.model_dump())
        
        return {
            "status": "ok",
            "tournament_name": tournament_name,
            "participants_count": len(challonge_client._participants_cache),
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/challonge/participants")
def challonge_participants():
    if not challonge_client.is_configured():
        return {"status": "not_configured"}
    try:
        return challonge_client.get_participants()
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/challonge/matches")
def challonge_matches(state: str = "open"):
    if not challonge_client.is_configured():
        return {"status": "not_configured"}
    try:
        open_matches = challonge_client.get_matches("open")
        in_progress = challonge_client.get_matches("in_progress")
        return {
            "in_progress": in_progress,
            "open": open_matches,
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/challonge/load-match")
async def challonge_load_match(req: LoadMatchRequest):
    from models import Beyblade

    match_state.score1 = 0
    match_state.score2 = 0
    match_state.round_number = 1
    match_state.last_finish = LastFinish()

    for player_num, name in [(1, req.player1_name), (2, req.player2_name)]:
        player = match_state.player1 if player_num == 1 else match_state.player2
        player.name = name
        player.current_bey = 0
        player.deck = [Beyblade(), Beyblade(), Beyblade()]

    # Applique la phase et le bracket depuis Challonge
    if req.phase_name:
        match_state.phase = req.phase_name
    if req.bracket_type:
        match_state.bracket = req.bracket_type

    await manager.broadcast(match_state.model_dump())
    return match_state

@app.get("/challonge/stations")
def challonge_stations():
    if not challonge_client.is_configured():
        return {"status": "not_configured"}
    try:
        return challonge_client.get_stations()
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.get("/challonge/matches/station/{station_id}")
def challonge_matches_by_station(station_id: int):
    if not challonge_client.is_configured():
        return {"status": "not_configured"}
    try:
        return challonge_client.get_matches_by_station(station_id)
    except Exception as e:
        return {"status": "error", "message": str(e)}
    
@app.get("/challonge/matches/assigned")
def challonge_matches_assigned():
    if not challonge_client.is_configured():
        return {"status": "not_configured"}
    try:
        return challonge_client.get_matches_with_station()
    except Exception as e:
        return {"status": "error", "message": str(e)}
    
@app.get("/challonge/debug-stations")
def debug_stations():
    import challonge as c
    data = c._get_v2(f"tournaments/{c._tournament_id}/stations.json")
    return data

@app.get("/challonge/debug-matches")
def debug_matches():
    if not challonge_client.is_configured():
        return {"status": "not_configured"}
    try:
        import challonge as c
        data = c._get(f"tournaments/{c._tournament_id}/matches.json?state=open")
        # Retourne les 3 premiers matchs bruts pour voir tous les champs
        return [item.get("match", {}) for item in data[:3]]
    except Exception as e:
        return {"error": str(e)}