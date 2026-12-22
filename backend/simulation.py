"""THE LAST CANOPY — Phase 3 Simplified Wildfire & Emergency Simulation Engine.

Deterministic zone-based educational game simulation covering Everwild Reserve.
Pure Python, zero external APIs, zero database dependencies.

IMPORTANT: This is a simplified educational game simulation, NOT a real-world
wildfire prediction or operational dispatch model.
"""

from __future__ import annotations

import math
import random
from enum import Enum
from typing import Any

from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

GRID_ROWS = 6
GRID_COLS = 6
WORLD_MIN = -120.0
WORLD_MAX = 120.0
CELL_SIZE = (WORLD_MAX - WORLD_MIN) / GRID_COLS  # 40m per zone
HECTARES_PER_ZONE = 12.5  # Educational scale: 36 zones = 450 ha
MINUTES_PER_TICK = 15
START_DAY_MINUTES = 16 * 60 + 15  # 16:15 Day 1

MODEL_DISCLAIMER = (
    "Simplified educational game simulation — not a real-world wildfire prediction model."
)

CARDINAL_DIRS: tuple[str, ...] = ("N", "NE", "E", "SE", "S", "SW", "W", "NW")


class ZoneState(str, Enum):
    HEALTHY = "HEALTHY"
    WARNING = "WARNING"
    BURNING = "BURNING"
    BURNED = "BURNED"


class ReportSeverity(str, Enum):
    INFO = "INFO"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"


# ---------------------------------------------------------------------------
# Pydantic Models
# ---------------------------------------------------------------------------

class WeatherOverride(BaseModel):
    temperature_c: float | None = Field(default=None, ge=-5.0, le=55.0)
    humidity_pct: float | None = Field(default=None, ge=5.0, le=100.0)
    wind_speed_kmh: float | None = Field(default=None, ge=0.0, le=120.0)
    wind_direction_deg: float | None = Field(default=None, ge=0.0, le=359.9)
    rainfall_mm: float | None = Field(default=None, ge=0.0, le=50.0)


class SimulationStartRequest(BaseModel):
    seed: int = Field(default=202603, ge=0, le=999_999_999)
    origin_row: int = Field(default=4, ge=0, le=GRID_ROWS - 1)
    origin_col: int = Field(default=1, ge=0, le=GRID_COLS - 1)
    weather_override: WeatherOverride | None = None
    auto_weather: bool = True


class SimulationTickRequest(BaseModel):
    steps: int = Field(default=1, ge=1, le=10)
    force: bool = False


class SimulationControlRequest(BaseModel):
    paused: bool | None = None
    speed: int | None = Field(default=None, ge=1, le=4)


# ---------------------------------------------------------------------------
# Geometry & Terrain Helpers (aligned with frontend/src/world/terrain.js)
# ---------------------------------------------------------------------------

def _river_center_x(z: float) -> float:
    return -36.5 + math.sin(z * 0.032 - 0.55) * 14.0 + math.cos(z * 0.017) * 5.0


def _approx_elevation(x: float, z: float) -> float:
    ridge_dist = math.hypot(x * 0.68, z + 88.0)
    ridge = max(0.0, 1.0 - max(0.0, (ridge_dist - 14.0) / 50.0)) * 22.0
    base = 2.4 + math.sin(x * 0.028) * math.cos(z * 0.026) * 3.5
    hq_dist = math.hypot(x, z)
    if hq_dist < 24:
        return 2.2
    vil_dist = math.hypot(x - 76.0, z - 38.0)
    if vil_dist < 22:
        return 2.8
    return max(0.5, base + ridge)


def _classify_location(x: float, z: float) -> str:
    if math.hypot(x, z) <= 30.0:
        return "ranger_hq"
    if math.hypot(x + 68.0, z - 42.0) <= 46.0:
        return "greenwood_forest"
    if math.hypot(x - 76.0, z - 38.0) <= 36.0:
        return "pinewood_village"
    if math.hypot(x, z + 88.0) <= 38.0:
        return "highland_ridge"
    return "backcountry"


def _deg_to_cardinal(deg: float) -> str:
    idx = int(((deg % 360.0) + 22.5) // 45.0) % 8
    return CARDINAL_DIRS[idx]


def _format_sim_time(tick: int) -> str:
    total = START_DAY_MINUTES + tick * MINUTES_PER_TICK
    day = 1 + total // (24 * 60)
    rem = total % (24 * 60)
    hh = rem // 60
    mm = rem % 60
    return f"Day {day} · {hh:02d}:{mm:02d}"


def _build_zones() -> list[dict[str, Any]]:
    zones: list[dict[str, Any]] = []
    for r in range(GRID_ROWS):
        for c in range(GRID_COLS):
            cx = WORLD_MIN + (c + 0.5) * CELL_SIZE
            cz = WORLD_MIN + (r + 0.5) * CELL_SIZE
            elev = round(_approx_elevation(cx, cz), 1)
            loc = _classify_location(cx, cz)
            river_dx = abs(cx - _river_center_x(cz))

            # Assign fuel load, density, baseline moisture & natural/artificial barriers
            barrier: str | None = None
            if river_dx <= 14.0 and elev < 16.0:
                barrier = "river"
            elif loc == "ranger_hq":
                barrier = "road"
            elif elev >= 18.0:
                barrier = "rock"

            if loc == "greenwood_forest":
                fuel = 0.96
                density = 0.92
                moisture = 0.28
            elif loc == "ranger_hq":
                fuel = 0.34
                density = 0.30
                moisture = 0.38
            elif loc == "pinewood_village":
                fuel = 0.58
                density = 0.48
                moisture = 0.36
            elif loc == "highland_ridge":
                fuel = 0.62 if elev < 19 else 0.38
                density = 0.56 if elev < 19 else 0.32
                moisture = 0.24
            else:
                fuel = 0.78
                density = 0.72
                moisture = 0.32

            if barrier == "river":
                moisture = min(0.88, moisture + 0.36)

            zones.append(
                {
                    "id": f"Z-{r}-{c}",
                    "row": r,
                    "col": c,
                    "center_x": round(cx, 1),
                    "center_z": round(cz, 1),
                    "half_size": CELL_SIZE * 0.5,
                    "location_id": loc,
                    "elevation": elev,
                    "fuel_load": round(fuel, 2),
                    "vegetation_density": round(density, 2),
                    "moisture": round(moisture, 2),
                    "barrier": barrier,
                    "state": ZoneState.HEALTHY.value,
                    "heat": 0.0,
                    "intensity": 0.0,
                    "burn_progress": 0.0,
                    "is_origin": False,
                }
            )
    return zones


# ---------------------------------------------------------------------------
# Simulation Engine Class
# ---------------------------------------------------------------------------

class WildfireSimulation:
    """Deterministic educational wildfire spread & weather simulation."""

    def __init__(
        self,
        seed: int = 202603,
        origin_row: int = 4,
        origin_col: int = 1,
        weather_override: WeatherOverride | None = None,
        auto_weather: bool = True,
    ) -> None:
        self.seed = seed
        self.rng = random.Random(seed)
        self.auto_weather = auto_weather
        self.weather_override = weather_override
        self.tick_count = 0
        self.paused = False
        self.speed = 1  # 1 | 2 | 4
        self.origin_row = origin_row
        self.origin_col = origin_col

        self.zones: list[dict[str, Any]] = _build_zones()
        self._zone_map: dict[tuple[int, int], dict[str, Any]] = {
            (z["row"], z["col"]): z for z in self.zones
        }

        self.weather: dict[str, Any] = self._compute_weather(0)
        self.reports: list[dict[str, Any]] = []
        self._report_keys: set[str] = set()

        # Ignite initial outbreak zone inside Greenwood Forest (default: row 4, col 1)
        origin = self._zone_map[(origin_row, origin_col)]
        origin["is_origin"] = True
        origin["state"] = ZoneState.BURNING.value
        origin["heat"] = 1.0
        origin["intensity"] = 0.62
        origin["burn_progress"] = 0.08

        # Warn immediate downwind/adjacent neighbours subtly so outbreak is readable
        for dr, dc in ((0, 1), (-1, 0), (-1, 1)):
            nb = self._zone_map.get((origin_row + dr, origin_col + dc))
            if nb and nb["state"] == ZoneState.HEALTHY.value:
                nb["state"] = ZoneState.WARNING.value
                nb["heat"] = 0.34

        self._emit_report(
            rule_key="outbreak_initial",
            severity=ReportSeverity.WARNING,
            location_id=origin["location_id"],
            message=f"Smoke detected near {_loc_display(origin['location_id'])} ({origin['id']}). Monitoring simplified outbreak progression.",
        )

    def _compute_weather(self, tick: int) -> dict[str, Any]:
        """Controlled scenario-based weather progression (zero external APIs)."""
        # Warm dry afternoon -> gustier mid-afternoon -> evening light rain recovery
        if tick < 10:
            temp = 29.0 + tick * 0.35
            hum = 29.0 - tick * 0.6
            wind = 17.0 + tick * 0.9
            # Blows toward NE/E (from WSW ~ 245 deg -> smoke moves toward +X/-Z)
            wdir = 60.0 + math.sin(tick * 0.4) * 10.0
            rain = 0.0
            cond = "Warm & Breezy"
        elif tick < 22:
            t2 = tick - 10
            temp = 32.5 + math.sin(t2 * 0.3) * 1.4
            hum = max(18.0, 23.0 - t2 * 0.35)
            wind = 26.0 + math.sin(t2 * 0.5) * 6.5
            wdir = 72.0 + math.cos(t2 * 0.35) * 14.0
            rain = 0.0
            cond = "Dry & Gusty Crosswind"
        elif tick < 34:
            t3 = tick - 22
            temp = 30.0 - t3 * 0.55
            hum = min(68.0, 26.0 + t3 * 3.4)
            wind = max(10.0, 24.0 - t3 * 1.0)
            wdir = 90.0 + t3 * 2.0
            rain = 1.6 + math.sin(t3 * 0.5) * 0.9 if t3 >= 2 else 0.0
            cond = "Light Showers Moving In" if rain > 0 else "Cooling & Overcast"
        else:
            temp = 21.5
            hum = 72.0
            wind = 9.0
            wdir = 110.0
            rain = 2.4
            cond = "Steady Evening Rain"

        if self.weather_override:
            ov = self.weather_override
            if ov.temperature_c is not None:
                temp = ov.temperature_c
            if ov.humidity_pct is not None:
                hum = ov.humidity_pct
            if ov.wind_speed_kmh is not None:
                wind = ov.wind_speed_kmh
            if ov.wind_direction_deg is not None:
                wdir = ov.wind_direction_deg
            if ov.rainfall_mm is not None:
                rain = ov.rainfall_mm
            cond = "Custom Scenario Weather"

        wdir = wdir % 360.0
        # Dryness index 0.0 (soaked) -> 1.0 (parched)
        dryness = (
            max(0.0, min(1.0, (temp - 10.0) / 30.0)) * 0.38
            + (1.0 - max(0.0, min(1.0, hum / 100.0))) * 0.48
            - min(0.55, rain * 0.14)
        )
        dryness = round(max(0.05, min(1.0, dryness)), 2)

        risk_score = dryness * 0.62 + min(1.0, wind / 45.0) * 0.38
        if rain >= 1.5 or risk_score < 0.28:
            risk_level = "LOW"
        elif risk_score < 0.48:
            risk_level = "MODERATE"
        elif risk_score < 0.72:
            risk_level = "HIGH"
        else:
            risk_level = "EXTREME"

        return {
            "temperature_c": round(temp, 1),
            "humidity_pct": round(hum, 1),
            "wind_speed_kmh": round(wind, 1),
            "wind_direction_deg": round(wdir, 1),
            "wind_cardinal": _deg_to_cardinal(wdir),
            "rainfall_mm": round(rain, 1),
            "dryness_index": dryness,
            "condition": cond,
            "risk_level": risk_level,
        }

    def _emit_report(
        self,
        rule_key: str,
        severity: ReportSeverity,
        location_id: str,
        message: str,
    ) -> None:
        if rule_key in self._report_keys:
            return
        self._report_keys.add(rule_key)
        self.reports.append(
            {
                "id": f"REP-{len(self.reports) + 1:03d}",
                "rule_key": rule_key,
                "severity": severity.value,
                "tick": self.tick_count,
                "sim_time": _format_sim_time(self.tick_count),
                "location_id": location_id,
                "message": message,
            }
        )

    def _barrier_factor(self, barrier: str | None) -> float:
        if barrier == "river":
            return 0.22
        if barrier == "rock":
            return 0.42
        if barrier == "road":
            return 0.56
        return 1.0

    def step(self, steps: int = 1, force: bool = False) -> bool:
        """Advance simulation by `steps` controlled ticks. Returns True if advanced."""
        if self.paused and not force:
            return False

        for _ in range(steps):
            self.tick_count += 1
            if self.auto_weather:
                self.weather = self._compute_weather(self.tick_count)
            self._advance_one_tick()
            self._evaluate_reports()
        return True

    def _advance_one_tick(self) -> None:
        w = self.weather
        wind_rad = math.radians(w["wind_direction_deg"])
        # Direction wind blows TOWARD: 0° = North (-Z), 90° = East (+X)
        wind_vx = math.sin(wind_rad)
        wind_vz = -math.cos(wind_rad)

        rain = w["rainfall_mm"]
        hum_factor = max(0.2, 1.15 - (w["humidity_pct"] / 100.0) * 0.95)
        wind_strength = min(1.8, w["wind_speed_kmh"] / 20.0)
        dryness = w["dryness_index"]
        rain_suppress = max(0.12, 1.0 - rain * 0.26)

        # Accumulate heating deltas before mutating states (simultaneous cellular update!)
        heat_delta: dict[tuple[int, int], float] = {}

        for z in self.zones:
            if z["state"] != ZoneState.BURNING.value:
                continue

            # Update burning zone's own intensity & burn progress
            if rain > 0:
                z["intensity"] = max(0.08, z["intensity"] - 0.09 * (0.6 + rain * 0.35))
            else:
                target_int = min(1.0, 0.48 + dryness * 0.42 + z["fuel_load"] * 0.18)
                z["intensity"] = z["intensity"] + (target_int - z["intensity"]) * 0.22

            burn_step = (0.048 + z["intensity"] * 0.055) / max(0.45, z["fuel_load"])
            if rain >= 1.2:
                burn_step += 0.045  # rain hastens burnout / extinguishment
            z["burn_progress"] = min(1.0, z["burn_progress"] + burn_step)

            if z["burn_progress"] >= 1.0 or (rain >= 2.0 and z["intensity"] <= 0.12):
                z["state"] = ZoneState.BURNED.value
                z["intensity"] = 0.0
                continue

            # Radiate heat to 8 neighbouring zones
            r, c = z["row"], z["col"]
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    nb = self._zone_map.get((r + dr, c + dc))
                    if not nb or nb["state"] in (ZoneState.BURNING.value, ZoneState.BURNED.value):
                        continue

                    dist = math.hypot(dc, dr)
                    dir_x = dc / dist
                    dir_z = dr / dist

                    # Downwind bonus (dot product with wind travel vector)
                    align = dir_x * wind_vx + dir_z * wind_vz  # -1..+1
                    wind_mod = max(0.35, 1.0 + align * 0.65 * wind_strength)

                    # Uphill slope bonus (fire climbs faster)
                    slope = nb["elevation"] - z["elevation"]
                    slope_mod = max(0.7, min(1.55, 1.0 + slope * 0.035))

                    fuel_mod = 0.45 + nb["fuel_load"] * 0.55 + nb["vegetation_density"] * 0.25
                    moisture_mod = max(0.28, 1.1 - nb["moisture"] * 0.68)
                    barrier_mod = self._barrier_factor(nb["barrier"])

                    # Controlled deterministic jitter (+/- 8%)
                    jitter = 0.92 + self.rng.random() * 0.16

                    delta = (
                        0.095
                        * z["intensity"]
                        * wind_mod
                        * slope_mod
                        * fuel_mod
                        * moisture_mod
                        * barrier_mod
                        * hum_factor
                        * rain_suppress
                        * jitter
                        / dist
                    )
                    key = (nb["row"], nb["col"])
                    heat_delta[key] = heat_delta.get(key, 0.0) + delta

        # Apply accumulated heating & cooling transitions
        for z in self.zones:
            if z["state"] in (ZoneState.BURNING.value, ZoneState.BURNED.value):
                continue
            key = (z["row"], z["col"])
            gain = heat_delta.get(key, 0.0)
            if gain > 0:
                z["heat"] = round(min(1.2, z["heat"] + gain), 3)
            elif rain > 0 and z["heat"] > 0:
                z["heat"] = round(max(0.0, z["heat"] - 0.06 * rain), 3)

            if z["heat"] >= 1.0:
                z["state"] = ZoneState.BURNING.value
                z["intensity"] = round(min(0.85, 0.45 + dryness * 0.35), 2)
                z["burn_progress"] = 0.04
            elif z["heat"] >= 0.26:
                z["state"] = ZoneState.WARNING.value
            elif z["state"] == ZoneState.WARNING.value and z["heat"] < 0.15:
                z["state"] = ZoneState.HEALTHY.value

            z["intensity"] = round(z["intensity"], 3)
            z["burn_progress"] = round(z["burn_progress"], 3)

    def _evaluate_reports(self) -> None:
        impact = self.get_impact()
        w = self.weather
        loc_states = impact["location_status"]

        if impact["burning_zones"] >= 2:
            self._emit_report(
                "activity_increasing",
                ReportSeverity.WARNING,
                "greenwood_forest",
                "Fire activity increasing across the Greenwood forest sector.",
            )

        if w["wind_speed_kmh"] >= 25.0:
            self._emit_report(
                "high_winds_ridge",
                ReportSeverity.WARNING,
                "highland_ridge",
                f"Strong {w['wind_cardinal']} winds ({w['wind_speed_kmh']:.0f} km/h) detected near Highland Ridge.",
            )

        if impact["burning_zones"] >= 3 or impact["burned_zones"] >= 2:
            self._emit_report(
                "smoke_visibility",
                ReportSeverity.WARNING,
                "backcountry",
                "Visibility is decreasing due to drifting smoke across central reserve corridors.",
            )

        if impact["hazardous_routes"]:
            first_route = impact["hazardous_routes"][0].replace("_", " ").title()
            self._emit_report(
                "route_hazardous",
                ReportSeverity.WARNING,
                "backcountry",
                f"A forest access route ({first_route}) has become hazardous due to nearby fire activity.",
            )

        if loc_states["highland_ridge"]["state"] in ("WARNING", "BURNING"):
            self._emit_report(
                "ridge_threat",
                ReportSeverity.WARNING,
                "highland_ridge",
                "Northern forest sector near Highland Ridge is experiencing elevated fire threat.",
            )

        if loc_states["ranger_hq"]["state"] == "WARNING":
            self._emit_report(
                "hq_warning",
                ReportSeverity.WARNING,
                "ranger_hq",
                "Thermal warning near Ranger Headquarters perimeter. Maintain clear sightlines.",
            )
        elif loc_states["ranger_hq"]["state"] == "BURNING":
            self._emit_report(
                "hq_critical",
                ReportSeverity.CRITICAL,
                "ranger_hq",
                "CRITICAL: Active fire edge has reached the Ranger Headquarters sector.",
            )

        if loc_states["pinewood_village"]["state"] == "WARNING":
            self._emit_report(
                "village_warning",
                ReportSeverity.CRITICAL,
                "pinewood_village",
                "Pinewood Village is currently under threat. Monitor wind shifts closely.",
            )
        elif loc_states["pinewood_village"]["state"] == "BURNING":
            self._emit_report(
                "village_critical",
                ReportSeverity.CRITICAL,
                "pinewood_village",
                "CRITICAL: Fire has entered the Pinewood Village simulation zone.",
            )

        if w["rainfall_mm"] >= 1.0:
            self._emit_report(
                "rain_arriving",
                ReportSeverity.INFO,
                "ranger_hq",
                f"Light rainfall ({w['rainfall_mm']:.1f} mm/h) recorded. Fire intensity is beginning to moderate.",
            )

        if impact["burning_zones"] == 0 and impact["burned_zones"] > 0:
            self._emit_report(
                "fire_subsided",
                ReportSeverity.INFO,
                "ranger_hq",
                "All active fire zones have transitioned to burned/inactive states. Review final reserve impact.",
            )

    def get_impact(self) -> dict[str, Any]:
        counts = {s.value: 0 for s in ZoneState}
        loc_agg: dict[str, list[dict[str, Any]]] = {
            "ranger_hq": [],
            "greenwood_forest": [],
            "pinewood_village": [],
            "highland_ridge": [],
        }

        for z in self.zones:
            counts[z["state"]] += 1
            if z["location_id"] in loc_agg:
                loc_agg[z["location_id"]].append(z)

        severity_order = {
            ZoneState.HEALTHY.value: 0,
            ZoneState.BURNED.value: 1,
            ZoneState.WARNING.value: 2,
            ZoneState.BURNING.value: 3,
        }
        location_status: dict[str, dict[str, Any]] = {}
        for lid, zlist in loc_agg.items():
            worst = ZoneState.HEALTHY.value
            for z in zlist:
                if severity_order[z["state"]] > severity_order[worst]:
                    worst = z["state"]
            location_status[lid] = {
                "name": _loc_display(lid),
                "state": worst,
                "zones_total": len(zlist),
                "zones_burning": sum(1 for z in zlist if z["state"] == ZoneState.BURNING.value),
                "zones_warning": sum(1 for z in zlist if z["state"] == ZoneState.WARNING.value),
                "zones_burned": sum(1 for z in zlist if z["state"] == ZoneState.BURNED.value),
            }

        total_zones = len(self.zones)
        affected_zones = counts["BURNING"] + counts["BURNED"]

        habitats_at_risk: list[str] = []
        if location_status["greenwood_forest"]["state"] != "HEALTHY":
            habitats_at_risk.append("Greenwood Old-Growth Canopy")
        if any(z["barrier"] == "river" and z["state"] != "HEALTHY" for z in self.zones):
            habitats_at_risk.append("Everwild Creek Riparian Corridor")
        if location_status["highland_ridge"]["state"] != "HEALTHY":
            habitats_at_risk.append("Highland Alpine Scrub")

        infrastructure_at_risk: list[str] = []
        if location_status["ranger_hq"]["state"] in ("WARNING", "BURNING"):
            infrastructure_at_risk.append("Ranger Headquarters & Helipad")
        if location_status["pinewood_village"]["state"] in ("WARNING", "BURNING"):
            infrastructure_at_risk.append("Pinewood Village Homes & Clinic")
        if location_status["highland_ridge"]["state"] in ("WARNING", "BURNING"):
            infrastructure_at_risk.append("Highland Ridge Lookout Tower")
        if any(z["row"] == 3 and z["col"] in (1, 2) and z["state"] != "HEALTHY" for z in self.zones):
            infrastructure_at_risk.append("Everwild Creek Wooden Footbridge")

        # Mark trail routes whose corridors intersect warning/burning/burned zones
        hazardous_routes: list[str] = []
        if any(z["row"] in (3, 4) and z["col"] in (1, 2) and z["state"] in ("BURNING", "WARNING") for z in self.zones):
            hazardous_routes.append("greenwood_trail")
        if any(z["row"] in (1, 2) and z["col"] in (2, 3) and z["state"] in ("BURNING", "WARNING") for z in self.zones):
            hazardous_routes.append("ridge_track")
        if any(z["row"] in (3, 4) and z["col"] in (3, 4) and z["state"] in ("BURNING", "WARNING") for z in self.zones):
            hazardous_routes.append("pinewood_road")

        return {
            "total_area_ha": round(total_zones * HECTARES_PER_ZONE, 1),
            "affected_area_ha": round(affected_zones * HECTARES_PER_ZONE, 1),
            "warning_area_ha": round(counts["WARNING"] * HECTARES_PER_ZONE, 1),
            "healthy_zones": counts["HEALTHY"],
            "warning_zones": counts["WARNING"],
            "burning_zones": counts["BURNING"],
            "burned_zones": counts["BURNED"],
            "forest_condition_pct": round((counts["HEALTHY"] / total_zones) * 100.0, 1),
            "habitats_at_risk": habitats_at_risk,
            "infrastructure_at_risk": infrastructure_at_risk,
            "hazardous_routes": hazardous_routes,
            "location_status": location_status,
        }

    def get_snapshot(self) -> dict[str, Any]:
        return {
            "phase": 3,
            "seed": self.seed,
            "tick": self.tick_count,
            "sim_time": _format_sim_time(self.tick_count),
            "paused": self.paused,
            "speed": self.speed,
            "grid": {"rows": GRID_ROWS, "cols": GRID_COLS, "cell_size": CELL_SIZE, "min": WORLD_MIN, "max": WORLD_MAX},
            "origin": {"row": self.origin_row, "col": self.origin_col},
            "weather": dict(self.weather),
            "impact": self.get_impact(),
            "reports": list(self.reports),
            "zones": [dict(z) for z in self.zones],
            "model_note": MODEL_DISCLAIMER,
        }


def _loc_display(loc_id: str) -> str:
    return {
        "ranger_hq": "Ranger Headquarters",
        "greenwood_forest": "Greenwood Forest",
        "pinewood_village": "Pinewood Village",
        "highland_ridge": "Highland Ridge",
        "backcountry": "Everwild Backcountry",
    }.get(loc_id, "Everwild Reserve")


# Singleton in-memory active simulation manager (zero database complexity)
_active_sim: WildfireSimulation | None = None


def get_or_create_simulation() -> WildfireSimulation:
    global _active_sim
    if _active_sim is None:
        _active_sim = WildfireSimulation()
    return _active_sim


def start_simulation(req: SimulationStartRequest) -> WildfireSimulation:
    global _active_sim
    _active_sim = WildfireSimulation(
        seed=req.seed,
        origin_row=req.origin_row,
        origin_col=req.origin_col,
        weather_override=req.weather_override,
        auto_weather=req.auto_weather,
    )
    return _active_sim
