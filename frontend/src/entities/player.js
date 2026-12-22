import * as THREE from "three";

/**
 * Stylized third-person placeholder Wildfire Emergency Response Coordinator.
 * Lightweight primitives with articulated walking swing & subtle idle breathing.
 */
export function createPlayerCharacter() {
  const root = new THREE.Group();
  root.name = "CoordinatorPlayer";

  const jacketMat = new THREE.MeshStandardMaterial({ color: "#D97706", roughness: 0.72, flatShading: true });
  const vestStripe = new THREE.MeshStandardMaterial({ color: "#FDE68A", emissive: "#F59E0B", emissiveIntensity: 0.35, roughness: 0.4 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: "#273545", roughness: 0.9, flatShading: true });
  const bootMat = new THREE.MeshStandardMaterial({ color: "#1C1917", roughness: 0.95 });
  const skinMat = new THREE.MeshStandardMaterial({ color: "#E0B394", roughness: 0.75 });
  const hatMat = new THREE.MeshStandardMaterial({ color: "#4A3A2C", roughness: 0.9, flatShading: true });
  const packMat = new THREE.MeshStandardMaterial({ color: "#1E4E4A", roughness: 0.85, flatShading: true });
  const antennaMat = new THREE.MeshStandardMaterial({ color: "#2DD4BF", emissive: "#2DD4BF", emissiveIntensity: 0.6 });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Legs (articulated at hip height y = 0.88)
  const makeLeg = (x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.88, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.72, 0.28), pantsMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.38), bootMat);
    boot.position.set(0, -0.76, 0.05);
    boot.castShadow = true;
    pivot.add(leg, boot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.18);
  const rightLeg = makeLeg(0.18);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso (ranger jacket + reflective band)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.42), jacketMat);
  torso.position.y = 1.27;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.44), vestStripe);
  stripe.position.y = 1.18;
  bodyPivot.add(stripe);

  // Field backpack + radio antenna
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.28), packMat);
  pack.position.set(0, 1.32, -0.33);
  pack.castShadow = true;
  bodyPivot.add(pack);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.55, 6), bootMat);
  antenna.position.set(0.18, 1.82, -0.36);
  bodyPivot.add(antenna);

  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), antennaMat);
  antTip.position.set(0.18, 2.1, -0.36);
  bodyPivot.add(antTip);

  // Arms (articulated at shoulder y = 1.56)
  const makeArm = (x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.56, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.22), jacketMat);
    arm.position.y = -0.28;
    arm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.18), skinMat);
    hand.position.y = -0.62;
    pivot.add(arm, hand);
    return pivot;
  };
  const leftArm = makeArm(-0.46);
  const rightArm = makeArm(0.46);
  bodyPivot.add(leftArm, rightArm);

  // Head + ranger brimmed hat
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.42), skinMat);
  head.position.y = 1.92;
  head.castShadow = true;
  bodyPivot.add(head);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.06, 12), hatMat);
  hatBrim.position.y = 2.14;
  hatBrim.castShadow = true;
  bodyPivot.add(hatBrim);

  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.29, 0.22, 10), hatMat);
  hatCrown.position.y = 2.26;
  hatCrown.castShadow = true;
  bodyPivot.add(hatCrown);

  // Subtle grounded contact shadow disc (cheap extra grounding on Low quality too)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({ color: "#0B1419", transparent: true, opacity: 0.32, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  let walkPhase = 0;
  let interactTimer = 0;

  function triggerInteract() {
    interactTimer = 0.55;
  }

  function updateAnimation(dt, speedNorm, elapsed, isGrounded = true) {
    if (interactTimer > 0) {
      interactTimer = Math.max(0, interactTimer - dt);
      const lift = Math.sin((interactTimer / 0.55) * Math.PI);
      rightArm.rotation.x = -1.35 * lift;
      leftArm.rotation.x *= 0.85;
      bodyPivot.rotation.x = 0.14 * lift;
      return;
    }

    if (!isGrounded) {
      // Crisp airborne jump pose
      leftLeg.rotation.x = 0.42;
      rightLeg.rotation.x = -0.32;
      leftArm.rotation.x = -0.5;
      rightArm.rotation.x = -0.35;
      bodyPivot.rotation.x = -0.06;
      bodyPivot.position.y = 0.05;
      return;
    }
    if (speedNorm > 0.05) {
      walkPhase += dt * (7.5 + speedNorm * 4.5);
      const swing = Math.sin(walkPhase) * 0.55 * Math.min(1, speedNorm);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.72;
      rightArm.rotation.x = swing * 0.72;
      bodyPivot.position.y = Math.abs(Math.sin(walkPhase)) * 0.06 * Math.min(1, speedNorm);
      bodyPivot.rotation.x = speedNorm > 1.1 ? 0.11 : 0.04;
    } else {
      leftLeg.rotation.x *= 0.82;
      rightLeg.rotation.x *= 0.82;
      leftArm.rotation.x *= 0.82;
      rightArm.rotation.x *= 0.82;
      bodyPivot.rotation.x *= 0.82;
      bodyPivot.position.y = Math.sin(elapsed * 2.1) * 0.02;
    }
  }

  return { mesh: root, updateAnimation, triggerInteract };
}
