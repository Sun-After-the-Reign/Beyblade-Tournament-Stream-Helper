from pydantic import BaseModel
from typing import Optional


class Beyblade(BaseModel):
    blade: str = ""
    ratchet: str = ""
    bit: str = ""
    lock_chip: str = ""
    assist_blade: str = ""
    over_blade: str = ""
    metal_blade: str = ""


class Player(BaseModel):
    name: str = "Joueur"
    deck: list[Beyblade] = [Beyblade(), Beyblade(), Beyblade()]
    current_bey: int = 0


class LastFinish(BaseModel):
    player: int = 0
    points: int = 0
    finish_type: str = ""
    finish_id: int = 0


class MatchState(BaseModel):
    player1: Player = Player(name="Joueur 1")
    player2: Player = Player(name="Joueur 2")
    score1: int = 0
    score2: int = 0
    win_at: int = 4
    format: int = 3
    phase: str = "Top 8"
    bracket: str = "WB"
    tournament_name: str = ""
    round_number: int = 1
    last_finish: LastFinish = LastFinish()


class ScoreUpdate(BaseModel):
    player: int
    points: int
    finish_type: str = "SF"


class PlayerUpdate(BaseModel):
    player: int
    name: Optional[str] = None
    current_bey: Optional[int] = None


class BeybladeUpdate(BaseModel):
    player: int
    bey_index: int
    blade: Optional[str] = None
    ratchet: Optional[str] = None
    bit: Optional[str] = None
    lock_chip: Optional[str] = None
    assist_blade: Optional[str] = None
    over_blade: Optional[str] = None
    metal_blade: Optional[str] = None


class DeckReorder(BaseModel):
    player: int
    index_a: int
    index_b: int


class PlayerProfile(BaseModel):
    name: str


class ChallongeConfig(BaseModel):
    api_key: str
    tournament_url: str


class LoadMatchRequest(BaseModel):
    player1_name: str
    player2_name: str
    round_name: str = ""
    phase_name: str = ""
    bracket_type: str = ""