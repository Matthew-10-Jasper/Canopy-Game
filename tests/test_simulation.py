"""Automated tests for Phase 3 Wildfire & Emergency Simulation and API."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.main import app
from backend.simulation import WeatherOverride, WildfireSimulation, ZoneState

client = TestClient(app)


def test_outbreak_initialization_and_determinism():
    s1 = WildfireSimulation(seed=4242, origin_row=4, origin_col=1)
    s2 = WildfireSimulation(seed=4242, origin_row=4, origin_col=1)

    snap1 = s1.get_snapshot()
    snap2 = s2.get_snapshot()
    assert snap1 == snap2

    origin = next(z for z in snap1["zones"] if z["is_origin"])
    assert origin["row"] == 4 and origin["col"] == 1
    assert origin["state"] == ZoneState.BURNING.value
    assert origin["location_id"] == "greenwood_forest"
    assert snap1["impact"]["burning_zones"] == 1
    assert snap1["impact"]["warning_zones"] >= 1
    assert len(snap1["reports"]) == 1
    assert "simplified educational" in snap1["model_note"].lower()


def test_fire_spreads_to_neighbouring_zones_over_ticks():
    sim = WildfireSimulation(seed=101, origin_row=4, origin_col=1)
    initial_affected = sim.get_impact()["burning_zones"] + sim.get_impact()["burned_zones"]

    sim.step(steps=12)
    later = sim.get_impact()
    assert later["burning_zones"] + later["burned_zones"] > initial_affected
    assert later["affected_area_ha"] > initial_affected * 12.5


def test_wind_influence_downwind_heats_faster():
    # Blow strongly East (+X, 90 deg) from origin (3, 2)
    east_wind = WeatherOverride(
        temperature_c=32.0, humidity_pct=22.0, wind_speed_kmh=40.0, wind_direction_deg=90.0, rainfall_mm=0.0
    )
    sim = WildfireSimulation(seed=7, origin_row=3, origin_col=2, weather_override=east_wind, auto_weather=False)
    # Clear pre-set warning heat so comparison is purely symmetric
    for z in sim.zones:
        if not z["is_origin"]:
            z["state"] = ZoneState.HEALTHY.value
            z["heat"] = 0.0
            z["barrier"] = None
            z["fuel_load"] = 0.8
            z["vegetation_density"] = 0.8
            z["moisture"] = 0.25
            z["elevation"] = 3.0

    sim.step(steps=4)
    east_nb = sim._zone_map[(3, 3)]
    west_nb = sim._zone_map[(3, 1)]
    assert east_nb["heat"] > west_nb["heat"]


def test_humidity_influence_reduces_spread():
    low_hum = WildfireSimulation(
        seed=55,
        origin_row=4,
        origin_col=1,
        weather_override=WeatherOverride(temperature_c=32.0, humidity_pct=15.0, wind_speed_kmh=22.0, rainfall_mm=0.0),
        auto_weather=False,
    )
    high_hum = WildfireSimulation(
        seed=55,
        origin_row=4,
        origin_col=1,
        weather_override=WeatherOverride(temperature_c=32.0, humidity_pct=90.0, wind_speed_kmh=22.0, rainfall_mm=0.0),
        auto_weather=False,
    )
    low_hum.step(steps=8)
    high_hum.step(steps=8)
    assert sum(z["heat"] for z in low_hum.zones) > sum(z["heat"] for z in high_hum.zones)


def test_rainfall_suppresses_intensity_and_spread():
    dry = WildfireSimulation(
        seed=99,
        weather_override=WeatherOverride(temperature_c=30.0, humidity_pct=30.0, wind_speed_kmh=20.0, rainfall_mm=0.0),
        auto_weather=False,
    )
    wet = WildfireSimulation(
        seed=99,
        weather_override=WeatherOverride(temperature_c=30.0, humidity_pct=30.0, wind_speed_kmh=20.0, rainfall_mm=3.5),
        auto_weather=False,
    )
    dry.step(steps=5)
    wet.step(steps=5)

    dry_int = dry._zone_map[(4, 1)]["intensity"]
    wet_int = wet._zone_map[(4, 1)]["intensity"]
    assert wet_int < dry_int
    assert wet.get_impact()["burning_zones"] <= dry.get_impact()["burning_zones"]


def test_barrier_and_slope_influence():
    sim = WildfireSimulation(
        seed=12,
        origin_row=3,
        origin_col=2,
        weather_override=WeatherOverride(temperature_c=31.0, humidity_pct=25.0, wind_speed_kmh=0.0, rainfall_mm=0.0),
        auto_weather=False,
    )
    for z in sim.zones:
        if not z["is_origin"]:
            z["state"] = ZoneState.HEALTHY.value
            z["heat"] = 0.0
            z["fuel_load"] = 0.8
            z["vegetation_density"] = 0.8
            z["moisture"] = 0.25
            z["barrier"] = None
            z["elevation"] = 4.0

    # North neighbour: uphill + clear; South neighbour: flat + river barrier
    north = sim._zone_map[(2, 2)]
    south = sim._zone_map[(4, 2)]
    north["elevation"] = 18.0
    south["barrier"] = "river"
    south["elevation"] = 4.0

    sim.step(steps=4)
    assert north["heat"] > south["heat"]


def test_zone_state_transitions_and_burnout():
    sim = WildfireSimulation(
        seed=303,
        origin_row=4,
        origin_col=1,
        weather_override=WeatherOverride(temperature_c=35.0, humidity_pct=18.0, wind_speed_kmh=25.0, rainfall_mm=0.0),
        auto_weather=False,
    )
    seen_burned = False
    for _ in range(30):
        sim.step(steps=1)
        if sim._zone_map[(4, 1)]["state"] == ZoneState.BURNED.value:
            seen_burned = True
            break
    assert seen_burned is True
    assert sim._zone_map[(4, 1)]["intensity"] == 0.0


def test_impact_calculations_and_report_deduplication():
    sim = WildfireSimulation(seed=202603)
    sim.step(steps=28)
    snap = sim.get_snapshot()
    imp = snap["impact"]

    total_counted = imp["healthy_zones"] + imp["warning_zones"] + imp["burning_zones"] + imp["burned_zones"]
    assert total_counted == 36
    assert imp["total_area_ha"] == 450.0
    assert 0.0 <= imp["forest_condition_pct"] <= 100.0
    assert set(imp["location_status"].keys()) == {
        "ranger_hq",
        "greenwood_forest",
        "pinewood_village",
        "highland_ridge",
    }

    keys = [r["rule_key"] for r in snap["reports"]]
    assert len(keys) == len(set(keys))  # strictly deduplicated!
    assert any(r["severity"] in ("WARNING", "CRITICAL") for r in snap["reports"])


def test_pause_resume_and_speed_controls_via_api():
    r_start = client.post("/api/simulation/start", json={"seed": 777})
    assert r_start.status_code == 200
    assert r_start.json()["tick"] == 0

    # Pause simulation
    r_pause = client.post("/api/simulation/control", json={"paused": True, "speed": 2})
    assert r_pause.status_code == 200
    assert r_pause.json()["paused"] is True
    assert r_pause.json()["speed"] == 2

    # Tick while paused does NOT advance
    r_blocked = client.post("/api/simulation/tick", json={"steps": 2})
    assert r_blocked.status_code == 200
    assert r_blocked.json()["advanced"] is False
    assert r_blocked.json()["tick"] == 0

    # Invalid speed rejected
    r_bad_speed = client.post("/api/simulation/control", json={"speed": 3})
    assert r_bad_speed.status_code == 400

    # Resume and advance
    r_resume = client.post("/api/simulation/control", json={"paused": False, "speed": 4})
    assert r_resume.status_code == 200
    r_tick = client.post("/api/simulation/tick", json={"steps": 3})
    assert r_tick.status_code == 200
    assert r_tick.json()["advanced"] is True
    assert r_tick.json()["tick"] == 3

    # Dedicated telemetry endpoints
    assert client.get("/api/simulation/state").status_code == 200
    assert "temperature_c" in client.get("/api/simulation/weather").json()["weather"]
    assert client.get("/api/simulation/reports").json()["count"] >= 1
    assert "affected_area_ha" in client.get("/api/simulation/impact").json()["impact"]
