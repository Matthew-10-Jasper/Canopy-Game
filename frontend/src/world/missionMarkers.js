import * as THREE from "three";
import { getTerrainHeight } from "./terrain.js";

/**
 * Lightweight 3D physical mission actors & objective beacons inside Everwild Reserve.
 *  - Missing Hikers (2 figures + cyan beacon in Greenwood Forest)
 *  - Injured Ranger (resting figure + amber flare near Highland Ridge)
 *  - Pinewood Village Evacuees (3 figures + blue beacon by Community Hall)
 *  - Displaced Forest Wildlife (2 stylised low-poly deer + emerald beacon near Creek)
 *  - HQ Supply Crate marker + glowing Safe Zone destination rings
 */
function makePerson(coatHex, packHex = "#1E293B") {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.8, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: "#E0B394", roughness: 0.78 });
  const dark = new THREE.MeshStandardMaterial({ color: packHex, roughness: 0.9, flatShading: true });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.05, 0.36), coat);
  body.position.y = 0.78;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), skin);
  head.position.y = 1.5;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.45, 0.3), dark);
  legs.position.y = 0.22;
  g.add(legs, body, head);
  return g;
}

function makeDeer() {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: "#A17148", roughness: 0.9, flatShading: true });
  const belly = new THREE.MeshStandardMaterial({ color: "#E7D5BC", roughness: 0.92, flatShading: true });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 1.15), fur);
  body.position.y = 0.78;
  body.castShadow = true;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, 0.28), fur);
  neck.position.set(0, 1.16, 0.44);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.44), belly);
  head.position.set(0, 1.44, 0.58);
  g.add(body, neck, head);
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.14), fur);
      leg.position.set(lx, 0.3, lz);
      g.add(leg);
    }
  }
  return g;
}

function makeBeacon(colorHex, height = 13) {
  const g = new THREE.Group();
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.65, height, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false })
  );
  pillar.position.y = height * 0.5;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.08, 6, 20),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.32;
  g.add(pillar, ring);
  g.userData.ring = ring;
  return g;
}

export function createMissionMarkers() {
  const group = new THREE.Group();
  group.name = "MissionMarkers";

  const actors = {};
  const beacons = [];

  // 1. Missing Hikers (-74, 48)
  const hikers = new THREE.Group();
  const hY = getTerrainHeight(-74, 48);
  hikers.position.set(-74, hY, 48);
  const hk1 = makePerson("#0EA5E9");
  hk1.position.set(-0.7, 0, 0);
  const hk2 = makePerson("#F97316");
  hk2.position.set(0.7, 0, 0.4);
  hk2.rotation.y = -0.6;
  const hBeacon = makeBeacon("#38BDF8", 16);
  hikers.add(hk1, hk2, hBeacon);
  group.add(hikers);
  actors.missing_hikers_target = hikers;
  beacons.push(hBeacon);

  // 2. Injured Ranger (-10, -68)
  const ranger = new THREE.Group();
  const rY = getTerrainHeight(-10, -68);
  ranger.position.set(-10, rY, -68);
  const rg = makePerson("#F59E0B", "#334155");
  rg.rotation.x = -0.35; // seated resting pose
  rg.position.y = -0.18;
  const rBeacon = makeBeacon("#F59E0B", 16);
  ranger.add(rg, rBeacon);
  group.add(ranger);
  actors.injured_ranger_target = ranger;
  beacons.push(rBeacon);

  // 3. Pinewood Village Evacuees (76, 27)
  const evac = new THREE.Group();
  const eY = getTerrainHeight(76, 27);
  evac.position.set(76, eY, 27);
  for (let i = 0; i < 3; i++) {
    const p = makePerson(i % 2 === 0 ? "#60A5FA" : "#E2E8F0");
    p.position.set((i - 1) * 1.15, 0, (i % 2) * 0.6);
    evac.add(p);
  }
  const eBeacon = makeBeacon("#60A5FA", 14);
  evac.add(eBeacon);
  group.add(evac);
  actors.village_evacuation_target = evac;
  beacons.push(eBeacon);

  // 4. Displaced Wildlife (-58, 28)
  const wild = new THREE.Group();
  const wY = getTerrainHeight(-58, 28);
  wild.position.set(-58, wY, 28);
  const d1 = makeDeer();
  d1.position.set(-0.9, 0, 0);
  const d2 = makeDeer();
  d2.position.set(1.0, 0, 0.8);
  d2.rotation.y = 0.7;
  d2.scale.setScalar(0.82);
  const wBeacon = makeBeacon("#34D399", 15);
  wild.add(d1, d2, wBeacon);
  group.add(wild);
  actors.wildlife_protection_target = wild;
  beacons.push(wBeacon);

  // 5. HQ Supply Pickup Marker (-11, -8.6)
  const supply = new THREE.Group();
  supply.position.set(-11, getTerrainHeight(-11, -8.6), -8.6);
  const sBeacon = makeBeacon("#FBBF24", 12);
  supply.add(sBeacon);
  group.add(supply);
  actors.supply_delivery_target = supply;
  beacons.push(sBeacon);

  // Destination safe zone beacons (shown ONLY while their corresponding mission is IN_PROGRESS!)
  const destSpecs = [
    { id: "missing_hikers", x: 14.5, z: 11.5, color: "#38BDF8" },
    { id: "injured_ranger", x: 84.5, z: 39.5, color: "#F59E0B" },
    { id: "village_evacuation", x: 0.0, z: 12.0, color: "#60A5FA" },
    { id: "wildlife_protection", x: 18.0, z: -56.0, color: "#34D399" },
    { id: "supply_delivery", x: 84.5, z: 39.5, color: "#FBBF24" },
  ];
  const destGroups = {};
  for (const d of destSpecs) {
    const g = new THREE.Group();
    g.position.set(d.x, getTerrainHeight(d.x, d.z), d.z);
    const b = makeBeacon(d.color, 18);
    g.add(b);
    g.visible = false;
    group.add(g);
    destGroups[d.id] = g;
    beacons.push(b);
  }

  // Escort glow trail ring hovering softly behind player when carrying/escorting a mission!
  const escortMarker = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.09, 6, 20),
    new THREE.MeshBasicMaterial({ color: "#2DD4BF", transparent: true, opacity: 0.85 })
  );
  escortMarker.rotation.x = Math.PI / 2;
  escortMarker.visible = false;
  group.add(escortMarker);

  function syncMissions(emergencyState) {
    if (!emergencyState || !Array.isArray(emergencyState.missions)) return;
    let escorting = false;
    for (const m of emergencyState.missions) {
      const targetGrp = actors[`${m.id}_target`];
      const destGrp = destGroups[m.id];
      if (targetGrp) targetGrp.visible = m.status === "AVAILABLE";
      if (destGrp) destGrp.visible = m.status === "IN_PROGRESS";
      if (m.status === "IN_PROGRESS") escorting = true;
    }
    escortMarker.visible = escorting;
  }

  function update(elapsed, playerPos) {
    beacons.forEach((b, i) => {
      if (b.userData.ring) {
        const s = 0.85 + Math.sin(elapsed * 2.8 + i) * 0.2;
        b.userData.ring.scale.set(s, s, 1);
      }
    });
    // Subtle NPC idle bob / deer grazing movement so actors feel alive
    if (actors.missing_hikers_target?.visible) {
      actors.missing_hikers_target.children[0].position.y = Math.abs(Math.sin(elapsed * 2.6)) * 0.08;
      actors.missing_hikers_target.children[1].rotation.z = Math.sin(elapsed * 3.1) * 0.05;
    }
    if (actors.village_evacuation_target?.visible) {
      actors.village_evacuation_target.children.slice(0, 3).forEach((p, idx) => {
        p.position.y = Math.abs(Math.sin(elapsed * 2.2 + idx * 1.1)) * 0.05;
      });
    }
    if (actors.wildlife_protection_target?.visible) {
      actors.wildlife_protection_target.children[0].position.y = Math.sin(elapsed * 1.9) * 0.05;
      actors.wildlife_protection_target.children[1].rotation.y = 0.7 + Math.sin(elapsed * 1.1) * 0.16;
    }
    if (escortMarker.visible && playerPos) {
      escortMarker.position.set(playerPos.x, playerPos.y + 0.35, playerPos.z);
      escortMarker.rotation.z = elapsed * 1.4;
    }
  }

  /**
   * Find closest active physical mission interaction near the player for E-key!
   */
  function findNearbyMissionSpot(playerPos, emergencyState) {
    if (!emergencyState || !Array.isArray(emergencyState.missions)) return null;
    for (const m of emergencyState.missions) {
      if (m.status === "AVAILABLE") {
        const d = Math.hypot(playerPos.x - m.target.x, playerPos.z - m.target.z);
        if (d <= 5.2) {
          const actionMap = {
            missing_hikers: "pickup",
            injured_ranger: "pickup",
            village_evacuation: "evacuate",
            wildlife_protection: "guide",
            supply_delivery: "collect",
          };
          return {
            isMission: true,
            missionId: m.id,
            action: actionMap[m.id] || "pickup",
            prompt: `Press E — ${m.target.label} (${m.title})`,
          };
        }
      } else if (m.status === "IN_PROGRESS") {
        const d = Math.hypot(playerPos.x - m.destination.x, playerPos.z - m.destination.z);
        if (d <= 6.2) {
          return {
            isMission: true,
            missionId: m.id,
            action: "deliver",
            prompt: `Press E — Complete at ${m.destination.label}`,
          };
        }
      }
    }
    return null;
  }

  return { group, syncMissions, update, findNearbyMissionSpot };
}
