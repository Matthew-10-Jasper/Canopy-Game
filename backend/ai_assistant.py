"""THE LAST CANOPY — Phase 5: Optional Gemini AI Emergency Intelligence & Fallback.

- Reads GEMINI_API_KEY / GEMINI_MODEL strictly from backend environment variables.
- Never hardcodes credentials, never exposes keys, never lets AI mutate game state.
- Caches identical (question, state signature) responses to minimize API usage.
- Provides crisp, strictly factual rule-based fallback when no API key is configured
  or when Gemini times out / errors.
"""

from __future__ import annotations

import logging
import os
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from typing import Any

from pydantic import BaseModel, Field

from backend.consequences import compute_consequences
from backend.emergency import EmergencyManager
from backend.simulation import WildfireSimulation

logger = logging.getLogger("the_last_canopy.ai")

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
AI_TIMEOUT_SECONDS = 8.0
AI_SERVER_DEADLINE_MS = 10000

_EXECUTOR = ThreadPoolExecutor(max_workers=2, thread_name_prefix="tlc-ai")
_BRIEFING_CACHE: dict[str, dict[str, Any]] = {}


class BriefingQuestionRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=300)


class AIBriefingReply(BaseModel):
    answer: str = Field(..., min_length=1, max_length=1200)


def _build_grounding_context(sim: WildfireSimulation, em: EmergencyManager) -> dict[str, Any]:
    snap = sim.get_snapshot()
    em_snap = em.get_snapshot(sim)
    cons = compute_consequences(sim, em)
    return {
        "sim_time": snap["sim_time"],
        "weather": snap["weather"],
        "impact": snap["impact"],
        "mission_counts": em_snap["mission_counts"],
        "missions_pending": [
            {"title": m["title"], "location": m["location_name"], "status": m["status"], "urgency": m["urgency"]}
            for m in em_snap["missions"]
            if m["status"] in ("AVAILABLE", "IN_PROGRESS")
        ],
        "missions_completed": [
            m["title"] for m in em_snap["missions"] if m["status"] == "COMPLETED"
        ],
        "available_teams": [
            f"{t['name']} ({t['category']})"
            for t in em_snap["teams"]
            if t["status"] == "AVAILABLE"
        ],
        "resources": em_snap["resources"],
        "resource_labels": em_snap["resource_labels"],
        "evacuation": em_snap["evacuation"],
        "wildlife": em_snap["wildlife"],
        "indicators": cons["indicators"],
    }


def _highest_threat_location(impact: dict[str, Any]) -> tuple[str, str]:
    rank = {"BURNING": 3, "WARNING": 2, "BURNED": 1, "HEALTHY": 0}
    best_name = "Greenwood Forest"
    best_state = "HEALTHY"
    best_score = -1
    for loc in impact["location_status"].values():
        score = rank.get(loc["state"], 0) * 10 + loc["zones_burning"] * 3 + loc["zones_warning"]
        if score > best_score:
            best_score = score
            best_name = loc["name"]
            best_state = loc["state"]
    return best_name, best_state


def generate_rule_based_briefing(question: str, ctx: dict[str, Any]) -> str:
    """Strictly factual rule-based briefing using authoritative live game state."""
    q = question.lower().strip()
    w = ctx["weather"]
    imp = ctx["impact"]
    top_loc, top_state = _highest_threat_location(imp)
    pending = ctx["missions_pending"]
    completed = ctx["missions_completed"]
    avail_teams = ctx["available_teams"]
    res = ctx["resources"]
    labels = ctx["resource_labels"]

    if any(k in q for k in ("wildfire", "situation", "fire", "weather", "status", "overview")):
        rain_txt = f", rainfall {w['rainfall_mm']} mm/h" if w["rainfall_mm"] > 0 else ""
        return (
            f"As of {ctx['sim_time']}, {imp['burning_zones']} zone(s) are burning, "
            f"{imp['warning_zones']} are under warning, and {imp['burned_zones']} are burned "
            f"({imp['affected_area_ha']} ha affected; {imp['forest_condition_pct']}% forest healthy). "
            f"Weather is {w['condition']}: {w['temperature_c']}°C, {w['humidity_pct']}% RH, "
            f"{w['wind_cardinal']} wind {w['wind_speed_kmh']} km/h{rain_txt} (Risk: {w['risk_level']})."
        )

    if any(k in q for k in ("threat", "danger", "risk", "location", "where")):
        haz = ", ".join(r.replace("_", " ").title() for r in imp["hazardous_routes"]) or "none currently"
        return (
            f"{top_loc} faces the highest threat right now ({top_state}). "
            f"Hazardous trail routes: {haz}. "
            f"Pinewood Village has {ctx['evacuation']['remaining_residents']} resident(s) awaiting evacuation."
        )

    if any(k in q for k in ("mission", "incomplete", "pending", "left", "task", "objective")):
        if not pending:
            return f"All {len(completed)} missions are complete! You may trigger the Final Ending Report."
        names = "; ".join(f"{m['title']} ({m['urgency']}, {m['status']})" for m in pending)
        return f"{len(pending)} mission(s) remain incomplete: {names}. Completed so far: {len(completed)}."

    if any(k in q for k in ("team", "available", "crew", "ranger", "unit")):
        if not avail_teams:
            return "All 5 emergency teams are currently assigned to active missions. Complete or release one to redeploy."
        return f"{len(avail_teams)} team(s) available for dispatch: {', '.join(avail_teams)}."

    if any(k in q for k in ("resource", "low", "supply", "supplies", "equipment", "medical")):
        low = [f"{labels[k]} ({v})" for k, v in res.items() if v <= 2]
        all_txt = ", ".join(f"{labels[k]}: {v}" for k, v in res.items())
        if low:
            return f"Running low: {', '.join(low)}. Current inventory — {all_txt}."
        return f"No critical shortages yet. Current inventory — {all_txt}."

    if any(k in q for k in ("priorit", "next", "recommend", "should i", "advice", "help")):
        if pending:
            order = {"CRITICAL": 0, "HIGH": 1, "MODERATE": 2}
            best = sorted(pending, key=lambda m: order.get(m["urgency"], 3))[0]
            return (
                f"Priority recommendation: address '{best['title']}' in {best['location']} "
                f"({best['urgency']} urgency, {best['status']}). "
                f"You have {len(avail_teams)} available team(s) and {imp['burning_zones']} active burning zone(s)."
            )
        return "All active rescue missions are completed. Open the Final Ending Report to review your reserve outcome."

    # General factual snapshot
    return (
        f"Snapshot ({ctx['sim_time']}): {imp['burning_zones']} burning / {imp['warning_zones']} warning zones, "
        f"highest threat at {top_loc} ({top_state}), {len(pending)} mission(s) remaining, "
        f"and {len(avail_teams)} available team(s). Ask about wildfire status, threats, missions, teams, resources, or priorities."
    )


def _call_gemini_text(api_key: str, model: str, prompt: str) -> str:
    from google import genai
    from google.genai import types

    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=AI_SERVER_DEADLINE_MS),
    )
    resp = client.models.generate_content(
        model=model,
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.45,
            max_output_tokens=180,
        ),
    )
    return (resp.text or "").strip()


def answer_emergency_briefing(
    question: str,
    sim: WildfireSimulation,
    em: EmergencyManager,
) -> dict[str, Any]:
    """Answer a Coordinator question from live game state (Gemini optional, cached, safe fallback)."""
    clean_q = question.strip()
    ctx = _build_grounding_context(sim, em)

    cache_key = f"{sim.tick_count}|{len(ctx['missions_completed'])}|{len(ctx['available_teams'])}|{clean_q.lower()}"
    if cache_key in _BRIEFING_CACHE:
        return {**_BRIEFING_CACHE[cache_key], "cached": True}

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL

    answer = ""
    source = "fallback"

    if api_key:
        prompt = (
            "You are the concise, factual HQ Emergency Briefing Assistant inside the educational game "
            "'The Last Canopy' (Everwild Reserve). Answer the Coordinator's question in 2-3 clear sentences "
            "using ONLY the verified live JSON state below. Never invent missions, statistics, or resources.\n\n"
            f"VERIFIED STATE:\n{ctx}\n\n"
            f"COORDINATOR QUESTION: {clean_q}"
        )
        fut = _EXECUTOR.submit(_call_gemini_text, api_key, model, prompt)
        try:
            raw = fut.result(timeout=AI_TIMEOUT_SECONDS)
            validated = AIBriefingReply(answer=raw[:1200])
            answer = validated.answer
            source = "gemini"
        except FuturesTimeoutError:
            fut.cancel()
            logger.warning("Gemini briefing timeout; using rule-based fallback.")
        except Exception as exc:
            logger.warning("Gemini briefing error (%s); using rule-based fallback.", exc)

    if not answer:
        answer = generate_rule_based_briefing(clean_q, ctx)
        source = "fallback"

    result = {
        "question": clean_q,
        "answer": answer,
        "source": source,
        "sim_time": ctx["sim_time"],
        "cached": False,
    }
    if len(_BRIEFING_CACHE) > 64:
        _BRIEFING_CACHE.clear()
    _BRIEFING_CACHE[cache_key] = result
    return result
