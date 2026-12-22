import * as THREE from "three";
import { RIVER_BRIDGE, WORLD_LOCATIONS } from "./config.js";
import { getTerrainHeight } from "./terrain.js";

/**
 * Tiny procedural canvas sign texture (crisp signage, zero emojis, zero network cost).
 */
function makeSignTexture(text, bg = "#1F2D33", fg = "#FDE68A", border = "#F59E0B") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = fg;
  ctx.font = "bold 24px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 128, 33);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Shared lightweight materials to minimize shader switching on integrated GPUs.
 */
function makeMaterials() {
  return {
    logDark: new THREE.MeshStandardMaterial({ color: "#573924", roughness: 0.9, flatShading: true }),
    logWarm: new THREE.MeshStandardMaterial({ color: "#875C3E", roughness: 0.88, flatShading: true }),
    logLight: new THREE.MeshStandardMaterial({ color: "#A9825A", roughness: 0.86, flatShading: true }),
    clinicWall: new THREE.MeshStandardMaterial({ color: "#DCE4E2", roughness: 0.82, flatShading: true }),
    roofSlate: new THREE.MeshStandardMaterial({ color: "#2D3C46", roughness: 0.78, flatShading: true }),
    roofRust: new THREE.MeshStandardMaterial({ color: "#8E4331", roughness: 0.82, flatShading: true }),
    roofTeal: new THREE.MeshStandardMaterial({ color: "#255354", roughness: 0.8, flatShading: true }),
    stone: new THREE.MeshStandardMaterial({ color: "#7A8087", roughness: 0.92, flatShading: true }),
    asphalt: new THREE.MeshStandardMaterial({ color: "#39434D", roughness: 0.92 }),
    metal: new THREE.MeshStandardMaterial({ color: "#52606D", roughness: 0.45, metalness: 0.5 }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: "#FEF08A",
      emissive: "#F59E0B",
      emissiveIntensity: 0.85,
      roughness: 0.3,
    }),
    beaconAmber: new THREE.MeshStandardMaterial({
      color: "#FDE68A",
      emissive: "#F59E0B",
      emissiveIntensity: 1.45,
      roughness: 0.2,
    }),
    lampWarm: new THREE.MeshStandardMaterial({
      color: "#FFFBEB",
      emissive: "#FBBF24",
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
    medicalRed: new THREE.MeshStandardMaterial({
      color: "#EF4444",
      emissive: "#DC2626",
      emissiveIntensity: 0.35,
      roughness: 0.4,
    }),
    tealPanel: new THREE.MeshStandardMaterial({
      color: "#115E59",
      emissive: "#2DD4BF",
      emissiveIntensity: 0.45,
      roughness: 0.4,
    }),
    solar: new THREE.MeshStandardMaterial({ color: "#1E3A5F", roughness: 0.25, metalness: 0.65 }),
    chalk: new THREE.MeshStandardMaterial({ color: "#E2E8F0", roughness: 0.82 }),
    paper: new THREE.MeshStandardMaterial({ color: "#FEF3C7", roughness: 0.8 }),
    crate: new THREE.MeshStandardMaterial({ color: "#B45309", roughness: 0.85, flatShading: true }),
    truckAmber: new THREE.MeshStandardMaterial({ color: "#D97706", roughness: 0.42, metalness: 0.25, flatShading: true }),
    tire: new THREE.MeshStandardMaterial({ color: "#1F2429", roughness: 0.95 }),
    glassBlue: new THREE.MeshStandardMaterial({ color: "#7DD3FC", roughness: 0.15, metalness: 0.6 }),
    garageDoor: new THREE.MeshStandardMaterial({ color: "#64748B", roughness: 0.65, metalness: 0.35 }),
  };
}

function addBoxCollider(colliders, x, z, halfW, halfD) {
  colliders.push({ type: "box", minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD });
}

function addCircleCollider(colliders, x, z, radius) {
  colliders.push({ type: "circle", x, z, radius });
}

function createInteractiveRing(x, y, z, color = "#F59E0B") {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.05, 8, 20),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.88 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, y, z);
  return ring;
}

function buildLookoutTower(x, baseY, z, mats, height = 11.2, roofMat = mats.roofRust) {
  const tower = new THREE.Group();
  tower.position.set(x, baseY, z);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.4, 6.6), mats.stone);
  pad.position.y = 0.2;
  pad.receiveShadow = true;
  tower.add(pad);

  for (const lx of [-2.0, 2.0]) {
    for (const lz of [-2.0, 2.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.44, height, 0.44), mats.logDark);
      leg.position.set(lx, height * 0.5 + 0.2, lz);
      leg.castShadow = true;
      tower.add(leg);
    }
  }
  const levels = height > 12 ? [3.6, 7.2, 10.6] : [3.5, 7.2];
  for (const by of levels) {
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

  const deckY = height + 0.2;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.4, 6.6), mats.logWarm);
  deck.position.y = deckY;
  deck.castShadow = true;
  tower.add(deck);

  // Balcony safety rail
  for (const rx of [-3.1, 3.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 6.3), mats.logDark);
    rail.position.set(rx, deckY + 0.65, 0);
    tower.add(rail);
  }
  for (const rz of [-3.1, 3.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.9, 0.14), mats.logDark);
    rail.position.set(0, deckY + 0.65, rz);
    tower.add(rail);
  }

  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 4.4), mats.logWarm);
  cabBase.position.y = deckY + 0.8;
  tower.add(cabBase);

  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.65, 4.2), mats.windowGlow);
  cabGlass.position.y = deckY + 2.22;
  tower.add(cabGlass);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.3, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = deckY + 4.18;
  roof.castShadow = true;
  tower.add(roof);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), mats.beaconAmber);
  beacon.position.y = deckY + 5.55;
  tower.add(beacon);

  return { tower, beacon };
}

function buildRangerTruck(mats) {
  const truck = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 4.8), mats.truckAmber);
  body.position.y = 0.82;
  body.castShadow = true;
  truck.add(body);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.92, 1.9), mats.truckAmber);
  cab.position.set(0, 1.65, 0.35);
  cab.castShadow = true;
  truck.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.56, 0.12), mats.glassBlue);
  windshield.position.set(0, 1.68, 1.32);
  truck.add(windshield);

  const rearWin = windshield.clone();
  rearWin.position.z = -0.62;
  truck.add(rearWin);

  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.34), mats.beaconAmber);
  lightBar.position.set(0, 2.2, 0.4);
  truck.add(lightBar);

  for (const wx of [-1.05, 1.05]) {
    for (const wz of [-1.45, 1.45]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.32, 10), mats.tire);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.45, wz);
      wheel.castShadow = true;
      truck.add(wheel);
    }
  }
  return truck;
}

/**
 * Build all Phase 2 connected reserve locations:
 *  A. Ranger Headquarters (Command Cabin, Garage, Parking + Truck, Lookout Tower, Helipad, Pathways)
 *  B. Wooden Bridge across Everwild Creek
 *  C. Greenwood Forest (Wildlife Observation Point, clearing bench, trail marker)
 *  D. Pinewood Village (6 houses, Community Hall, Forest Clinic, streetlights, pathways)
 *  E. Highland Ridge (Summit Fire Lookout Tower, Scenic Viewpoint Terrace, wind mast)
 */
export function buildWorldStructures() {
  const mats = makeMaterials();
  const group = new THREE.Group();
  group.name = "WorldStructures";
  const colliders = [];
  const animProps = { rings: [], windVane: null, beacons: [] };

  // =========================================================================
  // A. RANGER HEADQUARTERS — (0, 0)
  // =========================================================================
  const hqY = getTerrainHeight(0, 0);

  // Command Cabin (-1.2, -5.0)
  const cabin = new THREE.Group();
  cabin.position.set(-1.2, hqY, -5.0);

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.75, 8.8), mats.stone);
  foundation.position.y = 0.37;
  foundation.receiveShadow = true;
  foundation.castShadow = true;
  cabin.add(foundation);

  const body = new THREE.Mesh(new THREE.BoxGeometry(9.8, 4.1, 6.5), mats.logWarm);
  body.position.set(0, 2.75, -0.5);
  body.castShadow = true;
  body.receiveShadow = true;
  cabin.add(body);

  // Horizontal corner timber trim
  for (const sx of [-4.9, 4.9]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.15, 0.28), mats.logDark);
    trim.position.set(sx, 2.75, 2.7);
    cabin.add(trim);
  }

  // Porch deck + steps + railing
  const porch = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.36, 3.0), mats.logDark);
  porch.position.set(0, 0.85, 3.65);
  porch.receiveShadow = true;
  cabin.add(porch);

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.9), mats.stone);
  step1.position.set(0, 0.45, 5.4);
  cabin.add(step1);

  for (const px of [-4.9, -1.7, 1.7, 4.9]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.28), mats.logDark);
    pillar.position.set(px, 2.55, 4.8);
    pillar.castShadow = true;
    cabin.add(pillar);
  }
  for (const rx of [-3.3, 3.3]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 0.14), mats.logLight);
    rail.position.set(rx, 1.75, 4.8);
    cabin.add(rail);
  }

  // Pitched roof + ridge beam
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.36, 5.6), mats.roofSlate);
  roofL.position.set(0, 5.5, -2.15);
  roofL.rotation.x = 0.42;
  roofL.castShadow = true;
  cabin.add(roofL);

  const roofR = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.36, 5.6), mats.roofSlate);
  roofR.position.set(0, 5.5, 2.15);
  roofR.rotation.x = -0.42;
  roofR.castShadow = true;
  cabin.add(roofR);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(12.3, 0.28, 0.45), mats.logDark);
  ridge.position.set(0, 6.62, 0);
  cabin.add(ridge);

  // Chimney + solar array
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.15, 3.3, 1.15), mats.stone);
  chimney.position.set(-3.5, 5.9, -2.0);
  chimney.castShadow = true;
  cabin.add(chimney);

  const solar = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 1.9), mats.solar);
  solar.position.set(2.4, 5.75, 2.3);
  solar.rotation.x = -0.42;
  cabin.add(solar);

  // Main entrance door, windows, lanterns & EVERWILD HQ signboard
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.5, 0.22), mats.logDark);
  door.position.set(0, 2.15, 2.77);
  cabin.add(door);

  for (const wx of [-3.0, 3.0]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 0.2), mats.windowGlow);
    win.position.set(wx, 2.75, 2.77);
    cabin.add(win);
  }
  const hqSignMat = new THREE.MeshBasicMaterial({ map: makeSignTexture("EVERWILD HQ") });
  const hqSign = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.92, 0.16), hqSignMat);
  hqSign.position.set(0, 4.25, 4.88);
  cabin.add(hqSign);

  for (const lx of [-1.25, 1.25]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mats.lampWarm);
    lamp.position.set(lx, 3.05, 2.95);
    cabin.add(lamp);
  }

  group.add(cabin);
  addBoxCollider(colliders, -1.2, -5.5, 5.2, 3.6);

  // Equipment Garage / Vehicle Bay (-16.5, -2.5)
  const garage = new THREE.Group();
  garage.position.set(-16.5, hqY, -2.5);
  const gBase = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 9.4), mats.stone);
  gBase.position.y = 0.18;
  gBase.receiveShadow = true;
  garage.add(gBase);

  const gWalls = new THREE.Mesh(new THREE.BoxGeometry(7.0, 3.7, 8.8), mats.logWarm);
  gWalls.position.y = 2.0;
  gWalls.castShadow = true;
  gWalls.receiveShadow = true;
  garage.add(gWalls);

  const gDoor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.75, 0.2), mats.garageDoor);
  gDoor.position.set(0, 1.55, 4.42);
  garage.add(gDoor);

  const gRoof = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.4, 9.8), mats.roofSlate);
  gRoof.position.y = 4.0;
  gRoof.rotation.z = 0.08;
  gRoof.castShadow = true;
  garage.add(gRoof);

  const gLamp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.28), mats.lampWarm);
  gLamp.position.set(0, 3.25, 4.55);
  garage.add(gLamp);

  group.add(garage);
  addBoxCollider(colliders, -16.5, -2.5, 3.7, 4.6);

  // Parking Area & Emergency Response Pickup Truck (-16.2, 11.2)
  const lot = new THREE.Group();
  lot.position.set(-16.2, hqY + 0.06, 11.2);
  const lotPad = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 7.6), mats.asphalt);
  lotPad.receiveShadow = true;
  lot.add(lotPad);
  for (const sx of [-3.0, 0, 3.0]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 5.4), mats.chalk);
    stripe.position.set(sx, 0.09, 0);
    lot.add(stripe);
  }
  const truck = buildRangerTruck(mats);
  truck.position.set(-1.5, 0.08, 0.2);
  truck.rotation.y = 0.08;
  lot.add(truck);
  group.add(lot);
  addBoxCollider(colliders, -17.7, 11.4, 1.35, 2.5);

  // Exterior HQ stepping-stone pathways connecting Cabin -> Garage -> Parking -> Helipad
  const stoneStepGeom = new THREE.BoxGeometry(1.4, 0.12, 1.0);
  const stepPoints = [
    [-5, 3], [-8, 2.5], [-11.5, 2], [-14.5, 5],
    [3.5, 5.5], [6.8, 7.5], [9.5, 9.5],
    [-2, 7.8], [-6, 9.5],
  ];
  for (const [sx, sz] of stepPoints) {
    const st = new THREE.Mesh(stoneStepGeom, mats.stone);
    st.position.set(sx, hqY + 0.05, sz);
    st.rotation.y = sx * 0.2;
    st.receiveShadow = true;
    group.add(st);
  }

  // HQ Fire Lookout Tower (12.0, -10.5)
  const hqTower = buildLookoutTower(12.0, hqY, -10.5, mats, 11.2, mats.roofRust);
  group.add(hqTower.tower);
  animProps.beacons.push(hqTower.beacon);
  addBoxCollider(colliders, 12.0, -10.5, 2.4, 2.4);

  // Helipad (14.5, 11.5)
  const pad = new THREE.Group();
  pad.position.set(14.5, hqY + 0.08, 11.5);
  const padCircle = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.5, 0.22, 24), mats.asphalt);
  padCircle.receiveShadow = true;
  pad.add(padCircle);
  const padRing = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.1, 24), mats.chalk);
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.13;
  pad.add(padRing);
  const hL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 4.2), mats.chalk);
  hL.position.set(-1.3, 0.13, 0);
  const hR = hL.clone();
  hR.position.x = 1.3;
  const hM = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.04, 0.55), mats.chalk);
  hM.position.set(0, 0.13, 0);
  pad.add(hL, hR, hM);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mats.beaconAmber);
    lamp.position.set(Math.cos(a) * 5.65, 0.28, Math.sin(a) * 5.65);
    pad.add(lamp);
  }
  group.add(pad);

  // --- HQ Interactive Props (preserving all 5 Phase 1 stations!) ---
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
  const tLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.36, 8), mats.beaconAmber);
  tLantern.position.set(0.8, 1.26, -0.2);
  bTable.add(tLantern);
  group.add(bTable);
  const bRing = createInteractiveRing(0.6, hqY + 1.85, 4.8, "#F59E0B");
  group.add(bRing);
  animProps.rings.push(bRing);
  addBoxCollider(colliders, 0.6, 4.8, 1.35, 0.75);

  const mapBoard = new THREE.Group();
  mapBoard.position.set(-10.5, hqY, 5.5);
  mapBoard.rotation.y = 0.45;
  for (const px of [-1.2, 1.2]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.7, 0.24), mats.logDark);
    post.position.set(px, 1.35, 0);
    post.castShadow = true;
    mapBoard.add(post);
  }
  const bFrame = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.9, 0.22), mats.logWarm);
  bFrame.position.y = 1.9;
  bFrame.castShadow = true;
  const bFace = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.5, 0.25), mats.tealPanel);
  bFace.position.y = 1.9;
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.2, 1.0), mats.roofSlate);
  bRoof.position.y = 3.0;
  mapBoard.add(bFrame, bFace, bRoof);
  group.add(mapBoard);
  const mRing = createInteractiveRing(-10.5, hqY + 3.55, 5.5, "#2DD4BF");
  group.add(mRing);
  animProps.rings.push(mRing);
  addBoxCollider(colliders, -10.5, 5.5, 1.4, 0.65);

  const radio = new THREE.Group();
  radio.position.set(7.5, hqY, 2.5);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 8.2, 8), mats.metal);
  mast.position.set(0.3, 4.1, -0.3);
  mast.castShadow = true;
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 0.9), mats.metal);
  consoleBox.position.set(0, 0.7, 0);
  const rScreen = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.08), mats.tealPanel);
  rScreen.position.set(0, 1.05, 0.44);
  const topLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), mats.tealPanel);
  topLight.position.set(0.3, 8.35, -0.3);
  radio.add(mast, consoleBox, rScreen, topLight);
  group.add(radio);
  const rRing = createInteractiveRing(7.5, hqY + 2.05, 2.5, "#2DD4BF");
  group.add(rRing);
  animProps.rings.push(rRing);
  addBoxCollider(colliders, 7.5, 2.5, 0.9, 0.65);

  const lRing = createInteractiveRing(12.0, hqY + 1.4, -4.8, "#F59E0B");
  group.add(lRing);
  animProps.rings.push(lRing);
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 0.2), mats.logDark);
  ladder.position.set(12.0, hqY + 2.1, -7.7);
  ladder.rotation.x = -0.25;
  group.add(ladder);

  const rack = new THREE.Group();
  rack.position.set(-11.0, hqY, -8.6);
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.2, 1.3), mats.crate);
  c1.position.set(-0.8, 0.6, 0);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), mats.logWarm);
  c2.position.set(0.9, 0.5, 0.15);
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.0), mats.crate);
  c3.position.set(-0.65, 1.62, -0.1);
  rack.add(c1, c2, c3);
  group.add(rack);
  const sRing = createInteractiveRing(-11.0, hqY + 2.45, -8.6, "#F59E0B");
  group.add(sRing);
  animProps.rings.push(sRing);
  addBoxCollider(colliders, -11.0, -8.6, 1.9, 1.0);

  // =========================================================================
  // B. WOODEN FOOTBRIDGE ACROSS EVERWILD CREEK
  // =========================================================================
  const bridge = new THREE.Group();
  bridge.position.set(RIVER_BRIDGE.x, RIVER_BRIDGE.deckY, RIVER_BRIDGE.z);
  bridge.rotation.y = RIVER_BRIDGE.rotY;

  const plankCount = 12;
  for (let i = 0; i < plankCount; i++) {
    const t = i / (plankCount - 1) - 0.5;
    const lx = t * RIVER_BRIDGE.length;
    const arch = Math.cos(t * Math.PI) * 0.55;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, 0.2, RIVER_BRIDGE.width),
      i % 2 === 0 ? mats.logWarm : mats.logLight
    );
    plank.position.set(lx, arch, 0);
    plank.receiveShadow = true;
    plank.castShadow = true;
    bridge.add(plank);
  }
  for (const rz of [-RIVER_BRIDGE.width * 0.46, RIVER_BRIDGE.width * 0.46]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(RIVER_BRIDGE.length + 0.6, 0.18, 0.22), mats.logDark);
    beam.position.set(0, 1.15, rz);
    bridge.add(beam);
    for (let i = -2; i <= 2; i++) {
      const lx = i * (RIVER_BRIDGE.length * 0.23);
      const arch = Math.cos((lx / RIVER_BRIDGE.length) * Math.PI) * 0.55;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.4, 0.24), mats.logDark);
      post.position.set(lx, arch + 0.6, rz);
      post.castShadow = true;
      bridge.add(post);
    }
  }
  group.add(bridge);

  // =========================================================================
  // C. GREENWOOD FOREST — Wildlife Observation Point (-55.5, 30.0)
  // =========================================================================
  const obsY = getTerrainHeight(-55.5, 30.0);
  const blind = new THREE.Group();
  blind.position.set(-55.5, obsY, 30.0);
  blind.rotation.y = 0.7;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.3, 3.8), mats.logWarm);
  deck.position.y = 0.45;
  deck.receiveShadow = true;
  blind.add(deck);
  for (const bx of [-2.1, 2.1]) {
    for (const bz of [-1.6, 1.6]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.8, 0.22), mats.logDark);
      p.position.set(bx, 1.7, bz);
      p.castShadow = true;
      blind.add(p);
    }
  }
  const bRoof2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 4.2), mats.roofTeal);
  bRoof2.position.y = 3.15;
  bRoof2.rotation.x = 0.14;
  bRoof2.castShadow = true;
  blind.add(bRoof2);

  const railFront = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 0.18), mats.logDark);
  railFront.position.set(0, 1.0, 1.7);
  blind.add(railFront);
  group.add(blind);

  const wRing = createInteractiveRing(-55.5, obsY + 3.65, 30.0, "#34D399");
  group.add(wRing);
  animProps.rings.push(wRing);

  // Greenwood trail marker at clearing (-68, 42)
  const gwY = getTerrainHeight(-68, 42);
  const gwPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6, 0.32), mats.logDark);
  gwPost.position.set(-68, gwY + 1.3, 42);
  const gwCap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.18), mats.tealPanel);
  gwCap.position.set(-68, gwY + 2.25, 42);
  group.add(gwPost, gwCap);

  // =========================================================================
  // D. PINEWOOD VILLAGE — (76, 38): 6 Houses + Community Hall + Clinic + Lamps
  // =========================================================================
  const houses = [
    { x: 64, z: 31, rot: 0.45, w: 6.0, d: 4.8, roof: mats.roofRust },
    { x: 87, z: 30, rot: -0.75, w: 5.8, d: 4.6, roof: mats.roofSlate },
    { x: 84, z: 48, rot: -2.3, w: 6.3, d: 4.9, roof: mats.roofTeal },
    { x: 72, z: 50, rot: 2.85, w: 6.0, d: 4.6, roof: mats.roofRust },
    { x: 62, z: 43, rot: 1.4, w: 5.6, d: 4.4, roof: mats.roofSlate },
    { x: 93, z: 46, rot: -1.9, w: 5.4, d: 4.3, roof: mats.roofRust },
  ];
  for (const h of houses) {
    const vy = getTerrainHeight(h.x, h.z);
    const house = new THREE.Group();
    house.position.set(h.x, vy, h.z);
    house.rotation.y = h.rot;

    const base = new THREE.Mesh(new THREE.BoxGeometry(h.w, 3.0, h.d), mats.logWarm);
    base.position.y = 1.5;
    base.castShadow = true;
    base.receiveShadow = true;
    house.add(base);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(h.w, h.d) * 0.72, 2.5, 4), h.roof);
    roof.position.y = 4.2;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(h.w / h.d, 1, 1);
    roof.castShadow = true;
    house.add(roof);

    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.65), mats.stone);
    chim.position.set(-h.w * 0.25, 4.4, -h.d * 0.18);
    house.add(chim);

    const doorV = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.75, 0.14), mats.logDark);
    doorV.position.set(-0.9, 0.9, h.d * 0.5 + 0.04);
    house.add(doorV);

    const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.15), mats.windowGlow);
    win.position.set(0.9, 1.75, h.d * 0.5 + 0.04);
    house.add(win);

    group.add(house);
    addCircleCollider(colliders, h.x, h.z, Math.max(h.w, h.d) * 0.54);
  }

  // Community Building (76, 22.5)
  const comY = getTerrainHeight(76, 22.5);
  const hall = new THREE.Group();
  hall.position.set(76, comY, 22.5);
  const hBody = new THREE.Mesh(new THREE.BoxGeometry(10.6, 4.1, 6.8), mats.logLight);
  hBody.position.y = 2.05;
  hBody.castShadow = true;
  hBody.receiveShadow = true;
  hall.add(hBody);

  const hRoofL = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.36, 4.6), mats.roofSlate);
  hRoofL.position.set(0, 4.9, -1.75);
  hRoofL.rotation.x = 0.44;
  hRoofL.castShadow = true;
  const hRoofR = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.36, 4.6), mats.roofSlate);
  hRoofR.position.set(0, 4.9, 1.75);
  hRoofR.rotation.x = -0.44;
  hRoofR.castShadow = true;
  hall.add(hRoofL, hRoofR);

  const comSign = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.85, 0.16),
    new THREE.MeshBasicMaterial({ map: makeSignTexture("COMMUNITY HALL", "#1A2E35", "#F8FAFC", "#60A5FA") })
  );
  comSign.position.set(0, 3.35, 3.48);
  hall.add(comSign);

  for (const wx of [-3.2, 3.2]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 0.18), mats.windowGlow);
    win.position.set(wx, 2.05, 3.44);
    hall.add(win);
  }
  const hDoor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 0.2), mats.logDark);
  hDoor.position.set(0, 1.2, 3.44);
  hall.add(hDoor);
  group.add(hall);
  addBoxCollider(colliders, 76, 22.5, 5.4, 3.6);

  // Pinewood Clinic Building (89.5, 39.5)
  const clinY = getTerrainHeight(89.5, 39.5);
  const clinic = new THREE.Group();
  clinic.position.set(89.5, clinY, 39.5);
  clinic.rotation.y = -Math.PI / 2;

  const clBody = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.8, 5.8), mats.clinicWall);
  clBody.position.y = 1.9;
  clBody.castShadow = true;
  clBody.receiveShadow = true;
  clinic.add(clBody);

  const clRoof = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.4, 6.6), mats.roofTeal);
  clRoof.position.y = 4.0;
  clRoof.castShadow = true;
  clinic.add(clRoof);

  // Crisp 3D medical cross emblem on front facade
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.3, 0.18), mats.medicalRed);
  crossV.position.set(0, 2.9, 2.96);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.42, 0.18), mats.medicalRed);
  crossH.position.set(0, 2.9, 2.96);
  clinic.add(crossV, crossH);

  const clDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.1, 0.16), mats.metal);
  clDoor.position.set(0, 1.05, 2.95);
  clinic.add(clDoor);

  for (const wx of [-2.4, 2.4]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.16), mats.windowGlow);
    win.position.set(wx, 1.9, 2.95);
    clinic.add(win);
  }
  group.add(clinic);
  addBoxCollider(colliders, 89.5, 39.5, 3.2, 4.3);

  // Pinewood Village community board (interactive) + 6 warm streetlights
  const vBoardY = getTerrainHeight(76.0, 34.5);
  const vPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.28), mats.logDark);
  vPost.position.set(76, vBoardY + 1.4, 34.5);
  const vSign = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 0.18), mats.tealPanel);
  vSign.position.set(76, vBoardY + 2.2, 34.5);
  group.add(vPost, vSign);
  const vRing = createInteractiveRing(76.0, vBoardY + 3.2, 34.5, "#60A5FA");
  group.add(vRing);
  animProps.rings.push(vRing);

  const lampCoords = [
    [68, 35], [73, 29], [81, 32], [82, 42], [72, 43], [60, 37],
  ];
  for (const [lx, lz] of lampCoords) {
    const ly = getTerrainHeight(lx, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.2, 6), mats.metal);
    pole.position.set(lx, ly + 2.1, lz);
    pole.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), mats.lampWarm);
    head.position.set(lx, ly + 4.35, lz);
    group.add(pole, head);
  }

  // =========================================================================
  // E. HIGHLAND RIDGE — Summit Fire Lookout Tower & Scenic Viewpoint
  // =========================================================================
  const ridgeY = getTerrainHeight(0, -88);
  const ridgeTower = buildLookoutTower(0, ridgeY, -88, mats, 12.8, mats.roofTeal);
  group.add(ridgeTower.tower);
  animProps.beacons.push(ridgeTower.beacon);
  addBoxCollider(colliders, 0, -88, 2.4, 2.4);

  // Wind anemometer mast next to summit tower
  const wMast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 5.4, 8), mats.metal);
  wMast.position.set(-5.8, ridgeY + 2.7, -86.5);
  group.add(wMast);
  const windVane = new THREE.Group();
  windVane.position.set(-5.8, ridgeY + 5.5, -86.5);
  const vBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.08), mats.chalk);
  const cup1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), mats.beaconAmber);
  cup1.position.x = 0.95;
  const cup2 = cup1.clone();
  cup2.position.x = -0.95;
  windVane.add(vBar, cup1, cup2);
  group.add(windVane);
  animProps.windVane = windVane;

  // Scenic Viewpoint Terrace (8.5, -82.5)
  const vpY = getTerrainHeight(8.5, -82.5);
  const terrace = new THREE.Group();
  terrace.position.set(8.5, vpY, -82.5);
  const tDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 4.2), mats.stone);
  tDeck.position.y = 0.18;
  tDeck.receiveShadow = true;
  terrace.add(tDeck);
  const tRail = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.9, 0.16), mats.logDark);
  tRail.position.set(0, 0.8, 1.95);
  terrace.add(tRail);
  group.add(terrace);
  const vpRing = createInteractiveRing(8.5, vpY + 1.9, -82.5, "#A78BFA");
  group.add(vpRing);
  animProps.rings.push(vpRing);

  return { group, colliders, animProps };
}
