import * as THREE from "three";
import { HQ_INTERACTIONS, WORLD_LOCATIONS } from "./config.js";
import { getTerrainHeight } from "./terrain.js";

/**
 * Shared lightweight materials (minimizes shader/material switching on integrated GPUs).
 */
function makeMaterials() {
  return {
    logDark: new THREE.MeshStandardMaterial({ color: "#5C3D28", roughness: 0.9, flatShading: true }),
    logWarm: new THREE.MeshStandardMaterial({ color: "#855B3D", roughness: 0.88, flatShading: true }),
    roofSlate: new THREE.MeshStandardMaterial({ color: "#2D3C46", roughness: 0.78, flatShading: true }),
    roofRust: new THREE.MeshStandardMaterial({ color: "#8C4230", roughness: 0.82, flatShading: true }),
    stone: new THREE.MeshStandardMaterial({ color: "#7B8086", roughness: 0.92, flatShading: true }),
    metal: new THREE.MeshStandardMaterial({ color: "#52606D", roughness: 0.45, metalness: 0.5 }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: "#FDE68A",
      emissive: "#F59E0B",
      emissiveIntensity: 0.95,
      roughness: 0.3,
    }),
    beaconAmber: new THREE.MeshStandardMaterial({
      color: "#FDE68A",
      emissive: "#F59E0B",
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
    tealPanel: new THREE.MeshStandardMaterial({
      color: "#115E59",
      emissive: "#2DD4BF",
      emissiveIntensity: 0.45,
      roughness: 0.4,
    }),
    solar: new THREE.MeshStandardMaterial({ color: "#1E3A5F", roughness: 0.25, metalness: 0.65 }),
    helipad: new THREE.MeshStandardMaterial({ color: "#39444E", roughness: 0.9 }),
    chalk: new THREE.MeshStandardMaterial({ color: "#E2E8F0", roughness: 0.8 }),
    paper: new THREE.MeshStandardMaterial({ color: "#FEF3C7", roughness: 0.8 }),
    crate: new THREE.MeshStandardMaterial({ color: "#B45309", roughness: 0.85, flatShading: true }),
  };
}

function addBoxCollider(colliders, x, z, halfW, halfD) {
  colliders.push({ type: "box", minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD });
}

function addCircleCollider(colliders, x, z, radius) {
  colliders.push({ type: "circle", x, z, radius });
}

/**
 * Floating diegetic ring marker above interactive HQ objects so players spot them effortlessly.
 */
function createInteractiveRing(x, y, z, color = "#F59E0B") {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.05, 8, 20),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, y, z);
  return ring;
}

/**
 * Build Ranger Headquarters, Pinewood Village, and Highland Ridge landmarks.
 * Returns { group, colliders, interactables, animProps }.
 */
export function buildWorldStructures() {
  const mats = makeMaterials();
  const group = new THREE.Group();
  group.name = "WorldStructures";
  const colliders = [];
  const interactables = {};
  const animProps = { rings: [], windVane: null, beacon: null };

  // =========================================================================
  // 1. RANGER HEADQUARTERS — Center (0, 0)
  // =========================================================================
  const hqY = getTerrainHeight(0, 0);

  // Command Cabin (-1.2, -5.0)
  const cabin = new THREE.Group();
  cabin.position.set(-1.2, hqY, -5.0);

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.7, 8.6), mats.stone);
  foundation.position.y = 0.35;
  foundation.receiveShadow = true;
  foundation.castShadow = true;
  cabin.add(foundation);

  const body = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.0, 6.4), mats.logWarm);
  body.position.set(0, 2.7, -0.5);
  body.castShadow = true;
  body.receiveShadow = true;
  cabin.add(body);

  // Wraparound wooden front porch
  const porch = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.35, 2.8), mats.logDark);
  porch.position.set(0, 0.85, 3.6);
  porch.receiveShadow = true;
  cabin.add(porch);

  // Porch pillars
  for (const px of [-4.8, -1.6, 1.6, 4.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.28), mats.logDark);
    pillar.position.set(px, 2.55, 4.65);
    pillar.castShadow = true;
    cabin.add(pillar);
  }

  // Pitched cabin roof (two angled slabs)
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.35, 5.4), mats.roofSlate);
  roofL.position.set(0, 5.4, -2.1);
  roofL.rotation.x = 0.42;
  roofL.castShadow = true;
  cabin.add(roofL);

  const roofR = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.35, 5.4), mats.roofSlate);
  roofR.position.set(0, 5.4, 2.1);
  roofR.rotation.x = -0.42;
  roofR.castShadow = true;
  cabin.add(roofR);

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 1.1), mats.stone);
  chimney.position.set(-3.4, 5.8, -2.0);
  chimney.castShadow = true;
  cabin.add(chimney);

  // Solar panel array on south roof slope
  const solar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.8), mats.solar);
  solar.position.set(2.4, 5.65, 2.25);
  solar.rotation.x = -0.42;
  cabin.add(solar);

  // Glowing front windows + door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.2), mats.logDark);
  door.position.set(0, 2.1, 2.74);
  cabin.add(door);

  for (const wx of [-2.9, 2.9]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.25, 0.18), mats.windowGlow);
    win.position.set(wx, 2.7, 2.74);
    cabin.add(win);
  }
  group.add(cabin);
  addBoxCollider(colliders, -1.2, -5.5, 5.1, 3.5);

  // Fire Lookout Tower (12.0, -10.5)
  const tower = new THREE.Group();
  tower.position.set(12.0, hqY, -10.5);

  const towerPad = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.4, 6.6), mats.stone);
  towerPad.position.y = 0.2;
  towerPad.receiveShadow = true;
  tower.add(towerPad);

  for (const lx of [-2.0, 2.0]) {
    for (const lz of [-2.0, 2.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 11.2, 0.45), mats.logDark);
      leg.position.set(lx, 5.8, lz);
      leg.castShadow = true;
      tower.add(leg);
    }
  }
  // Horizontal cross-bracing
  for (const by of [3.5, 7.2]) {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 0.26), mats.logDark);
    b1.position.set(0, by, 2.0);
    const b2 = b1.clone();
    b2.position.z = -2.0;
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 4.4), mats.logDark);
    b3.position.set(2.0, by, 0);
    const b4 = b3.clone();
    b4.position.x = -2.0;
    tower.add(b1, b2, b3, b4);
  }

  // Lookout deck & glass observation cab
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 6.4), mats.logWarm);
  deck.position.y = 11.4;
  deck.castShadow = true;
  tower.add(deck);

  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 4.4), mats.logWarm);
  cabBase.position.y = 12.2;
  tower.add(cabBase);

  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 4.2), mats.windowGlow);
  cabGlass.position.y = 13.6;
  tower.add(cabGlass);

  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.2, 4), mats.roofRust);
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.position.y = 15.5;
  towerRoof.castShadow = true;
  tower.add(towerRoof);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), mats.beaconAmber);
  beacon.position.y = 16.85;
  tower.add(beacon);
  animProps.beacon = beacon;

  group.add(tower);
  addBoxCollider(colliders, 12.0, -10.5, 2.4, 2.4);

  // Helipad (14.5, 11.5)
  const pad = new THREE.Group();
  pad.position.set(14.5, hqY + 0.08, 11.5);
  const padCircle = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.5, 0.22, 24), mats.helipad);
  padCircle.receiveShadow = true;
  pad.add(padCircle);

  const padRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.1, 24), mats.chalk);
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.13;
  pad.add(padRing);

  // Crisp "H" marking
  const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 4.2), mats.chalk);
  hLeft.position.set(-1.3, 0.13, 0);
  const hRight = hLeft.clone();
  hRight.position.x = 1.3;
  const hMid = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.04, 0.55), mats.chalk);
  hMid.position.set(0, 0.13, 0);
  pad.add(hLeft, hRight, hMid);

  // Perimeter amber marker lights
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.beaconAmber);
    lamp.position.set(Math.cos(a) * 5.65, 0.28, Math.sin(a) * 5.65);
    pad.add(lamp);
  }
  group.add(pad);

  // --- Interactive HQ Stations ---
  // 1) Briefing Table (0.6, 4.8)
  const bTable = new THREE.Group();
  bTable.position.set(0.6, hqY, 4.8);
  const tTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 1.4), mats.logWarm);
  tTop.position.y = 1.0;
  tTop.castShadow = true;
  bTable.add(tTop);
  for (const tx of [-1.05, 1.05]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.0, 1.1), mats.logDark);
    leg.position.set(tx, 0.5, 0);
    bTable.add(leg);
  }
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.8), mats.paper);
  sheet.position.set(-0.3, 1.1, 0);
  sheet.rotation.y = 0.14;
  bTable.add(sheet);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.36, 8), mats.beaconAmber);
  lantern.position.set(0.8, 1.26, -0.2);
  bTable.add(lantern);
  group.add(bTable);
  const bRing = createInteractiveRing(0.6, hqY + 1.85, 4.8, "#F59E0B");
  group.add(bRing);
  animProps.rings.push(bRing);
  interactables.briefing_table = bTable;
  addBoxCollider(colliders, 0.6, 4.8, 1.35, 0.75);

  // 2) Regional Map Kiosk (-10.5, 5.5)
  const mapBoard = new THREE.Group();
  mapBoard.position.set(-10.5, hqY, 5.5);
  mapBoard.rotation.y = 0.45;
  for (const px of [-1.2, 1.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.7, 0.24), mats.logDark);
    post.position.set(px, 1.35, 0);
    post.castShadow = true;
    mapBoard.add(post);
  }
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.9, 0.22), mats.logWarm);
  boardFrame.position.y = 1.9;
  boardFrame.castShadow = true;
  mapBoard.add(boardFrame);
  const boardFace = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.5, 0.25), mats.tealPanel);
  boardFace.position.y = 1.9;
  mapBoard.add(boardFace);
  const boardRoof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.2, 1.0), mats.roofSlate);
  boardRoof.position.y = 3.0;
  boardRoof.castShadow = true;
  mapBoard.add(boardRoof);
  group.add(mapBoard);
  const mRing = createInteractiveRing(-10.5, hqY + 3.55, 5.5, "#2DD4BF");
  group.add(mRing);
  animProps.rings.push(mRing);
  interactables.map_board = mapBoard;
  addBoxCollider(colliders, -10.5, 5.5, 1.4, 0.65);

  // 3) Radio Console & Mast (7.5, 2.5)
  const radio = new THREE.Group();
  radio.position.set(7.5, hqY, 2.5);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 8.2, 8), mats.metal);
  mast.position.set(0.3, 4.1, -0.3);
  mast.castShadow = true;
  radio.add(mast);
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.9), mats.metal);
  consoleBox.position.set(0, 0.7, 0);
  consoleBox.castShadow = true;
  radio.add(consoleBox);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.08), mats.tealPanel);
  screen.position.set(0, 1.05, 0.44);
  radio.add(screen);
  const topLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.tealPanel);
  topLight.position.set(0.3, 8.35, -0.3);
  radio.add(topLight);
  group.add(radio);
  const rRing = createInteractiveRing(7.5, hqY + 2.05, 2.5, "#2DD4BF");
  group.add(rRing);
  animProps.rings.push(rRing);
  interactables.radio_console = radio;
  addBoxCollider(colliders, 7.5, 2.5, 0.9, 0.65);

  // 4) Lookout ladder marker ring
  const lRing = createInteractiveRing(12.0, hqY + 1.4, -4.8, "#F59E0B");
  group.add(lRing);
  animProps.rings.push(lRing);
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 0.2), mats.logDark);
  ladder.position.set(12.0, hqY + 2.1, -7.7);
  ladder.rotation.x = -0.25;
  group.add(ladder);

  // 5) Supply Rack & Crates (-11.0, -8.6)
  const rack = new THREE.Group();
  rack.position.set(-11.0, hqY, -8.6);
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 1.3), mats.crate);
  crate1.position.set(-0.8, 0.6, 0);
  crate1.castShadow = true;
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), mats.logWarm);
  crate2.position.set(0.9, 0.5, 0.15);
  crate2.castShadow = true;
  const crate3 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.0), mats.crate);
  crate3.position.set(-0.65, 1.62, -0.1);
  crate3.castShadow = true;
  rack.add(crate1, crate2, crate3);
  group.add(rack);
  const sRing = createInteractiveRing(-11.0, hqY + 2.45, -8.6, "#F59E0B");
  group.add(sRing);
  animProps.rings.push(sRing);
  addBoxCollider(colliders, -11.0, -8.6, 1.9, 1.0);

  // =========================================================================
  // 2. PINEWOOD VILLAGE — Southeast (76, 38)
  // =========================================================================
  const villageLayout = [
    { x: 66, z: 31, rot: 0.4, w: 6.2, d: 4.8, rust: true },
    { x: 76, z: 26, rot: -0.15, w: 7.0, d: 5.2, rust: false },
    { x: 87, z: 33, rot: -0.8, w: 5.8, d: 4.6, rust: true },
    { x: 85, z: 46, rot: -2.2, w: 6.4, d: 5.0, rust: false },
    { x: 72, z: 49, rot: 2.8, w: 6.0, d: 4.6, rust: true },
    { x: 63, z: 43, rot: 1.4, w: 5.6, d: 4.4, rust: false },
  ];
  for (const v of villageLayout) {
    const vy = getTerrainHeight(v.x, v.z);
    const house = new THREE.Group();
    house.position.set(v.x, vy, v.z);
    house.rotation.y = v.rot;

    const base = new THREE.Mesh(new THREE.BoxGeometry(v.w, 3.0, v.d), mats.logWarm);
    base.position.y = 1.5;
    base.castShadow = true;
    base.receiveShadow = true;
    house.add(base);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(v.w, v.d) * 0.72, 2.5, 4), v.rust ? mats.roofRust : mats.roofSlate);
    roof.position.y = 4.25;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(v.w / v.d, 1, 1);
    roof.castShadow = true;
    house.add(roof);

    const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.16), mats.windowGlow);
    win.position.set(0, 1.7, v.d * 0.5 + 0.05);
    house.add(win);

    group.add(house);
    addCircleCollider(colliders, v.x, v.z, Math.max(v.w, v.d) * 0.55);
  }

  // Village wooden signpost at village center (76, 38)
  const vSignY = getTerrainHeight(WORLD_LOCATIONS.pinewood_village.x, WORLD_LOCATIONS.pinewood_village.z);
  const vPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.28), mats.logDark);
  vPost.position.set(76, vSignY + 1.7, 38);
  const vArm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.16), mats.logWarm);
  vArm.position.set(76.6, vSignY + 2.8, 38);
  group.add(vPost, vArm);

  // =========================================================================
  // 3. HIGHLAND RIDGE OVERLOOK — North (0, -88)
  // =========================================================================
  const ridgeY = getTerrainHeight(0, -88);
  const cairn = new THREE.Group();
  cairn.position.set(0, ridgeY, -88);

  const stone1 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.0, 7), mats.stone);
  stone1.position.y = 0.5;
  stone1.castShadow = true;
  const stone2 = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.9, 7), mats.stone);
  stone2.position.y = 1.4;
  const stone3 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 0.8, 6), mats.stone);
  stone3.position.y = 2.2;
  cairn.add(stone1, stone2, stone3);

  // Wind anemometer mast
  const wMast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 5.4, 8), mats.metal);
  wMast.position.set(3.2, 2.7, -1.6);
  wMast.castShadow = true;
  cairn.add(wMast);

  const windVane = new THREE.Group();
  windVane.position.set(3.2, 5.5, -1.6);
  const vBar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), mats.chalk);
  const cup1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), mats.beaconAmber);
  cup1.position.x = 0.9;
  const cup2 = cup1.clone();
  cup2.position.x = -0.9;
  windVane.add(vBar, cup1, cup2);
  cairn.add(windVane);
  animProps.windVane = windVane;

  group.add(cairn);
  addCircleCollider(colliders, 0, -88, 1.7);

  // Greenwood Forest wooden trail cairn (-68, 42)
  const gwY = getTerrainHeight(-68, 42);
  const gwMarker = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6, 0.32), mats.logDark);
  gwMarker.position.set(-68, gwY + 1.3, 42);
  const gwCap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.18), mats.tealPanel);
  gwCap.position.set(-68, gwY + 2.25, 42);
  group.add(gwMarker, gwCap);

  // Ensure every HQ interaction marker exists in return object
  for (const spot of HQ_INTERACTIONS) {
    if (!interactables[spot.id]) {
      interactables[spot.id] = null;
    }
  }

  return { group, colliders, interactables, animProps };
}
