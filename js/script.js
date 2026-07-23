// Driftmind — a tiny 3D mindscape with a hand-illustrated, toon-shaded look.
// Built with three.js. No build step: everything runs from plain <script> tags.

(() => {
  const container = document.getElementById('game-container');
  const startBtn = document.getElementById('start-btn');
  const titleCard = document.getElementById('title-card');
  const hud = document.getElementById('hud');
  const scoreCountEl = document.getElementById('score-count');
  const scoreTotalEl = document.getElementById('score-total');
  const winCard = document.getElementById('win-card');

  // ---------- Renderer / Scene / Camera ----------

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x1b1440);
  scene.background = skyColor;
  scene.fog = new THREE.Fog(skyColor.getHex(), 30, 90);

  const camera = new THREE.PerspectiveCamera(
    55, window.innerWidth / window.innerHeight, 0.1, 300
  );

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---------- Toon shading helper ----------

  function makeToonGradient() {
    const size = 4;
    const data = new Uint8Array(size);
    for (let i = 0; i < size; i++) data[i] = (i / (size - 1)) * 255;
    const tex = new THREE.DataTexture(data, size, 1, THREE.RedFormat);
    tex.needsUpdate = true;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    return tex;
  }
  const toonGradient = makeToonGradient();

  function toonMat(color) {
    const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient });
    m.flatShading = true;
    return m;
  }

  // Adds a thick black backside shell around a mesh to fake an illustrated ink outline.
  function addOutline(mesh, thickness = 1.06) {
    const outline = new THREE.Mesh(
      mesh.geometry,
      new THREE.MeshBasicMaterial({ color: 0x120a24, side: THREE.BackSide })
    );
    outline.scale.multiplyScalar(thickness);
    outline.castShadow = false;
    outline.receiveShadow = false;
    mesh.add(outline);
    return mesh;
  }

  // ---------- Lighting ----------

  const hemi = new THREE.HemisphereLight(0xbfb3ff, 0x241a3d, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe3b0, 1.2);
  sun.position.set(18, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -40;
  sun.shadow.camera.far = 80;
  sun.shadow.bias = -0.0015;
  scene.add(sun);

  // ---------- World: a small path of floating "mind" platforms ----------

  const platformDefs = [
    // x, z, y(top), w, d, color, zone label
    { x: 0, z: 0, y: 0, w: 8, d: 8, color: 0x6f8fd8, zone: 'calm' },
    { x: 0, z: -9, y: 0.4, w: 5, d: 5, color: 0x6f8fd8, zone: 'calm' },
    { x: 6, z: -14, y: 1.2, w: 4, d: 4, color: 0x8fc7e0, zone: 'calm' },
    { x: 12, z: -14, y: 2.4, w: 4, d: 4, color: 0xf4d35e, zone: 'curious' },
    { x: 18, z: -10, y: 3.6, w: 4, d: 4, color: 0xf4d35e, zone: 'curious' },
    { x: 22, z: -4, y: 4.6, w: 5, d: 5, color: 0xf7b267, zone: 'curious' },
    { x: 20, z: 4, y: 5.6, w: 4, d: 4, color: 0xef6f6c, zone: 'chaos' },
    { x: 14, z: 8, y: 6.6, w: 4, d: 4, color: 0xef6f6c, zone: 'chaos' },
    { x: 7, z: 10, y: 7.6, w: 4, d: 4, color: 0xd6667f, zone: 'chaos' },
    { x: 0, z: 12, y: 8.6, w: 6, d: 6, color: 0xb27fd6, zone: 'core' },
  ];

  const platformMeshes = [];
  const zoneColors = { calm: 0x9db6ea, curious: 0xffe08a, chaos: 0xff9a8a, core: 0xd6b3ff };

  platformDefs.forEach((p) => {
    const geo = new THREE.BoxGeometry(p.w, 1, p.d);
    const mat = toonMat(p.color);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.x, p.y - 0.5, p.z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    addOutline(mesh, 1.03);
    scene.add(mesh);
    platformMeshes.push({ mesh, def: p });

    // A soft glowing ring under each platform for a dreamlike float effect.
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(p.w, p.d) * 0.55, Math.max(p.w, p.d) * 0.62, 24),
      new THREE.MeshBasicMaterial({
        color: zoneColors[p.zone],
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, p.y - 1.05, p.z);
    scene.add(ring);
  });

  // Decorative low-poly rocks / crystals scattered around, purely visual.
  const decoColors = [0x5c4a8a, 0x8a5ca0, 0x4a6a8a, 0xa07a4a];
  for (let i = 0; i < 26; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 14 + Math.random() * 26;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 2;
    const y = -3 - Math.random() * 6;
    const geo = new THREE.IcosahedronGeometry(0.6 + Math.random() * 1.4, 0);
    const mat = toonMat(decoColors[i % decoColors.length]);
    const rock = new THREE.Mesh(geo, mat);
    rock.position.set(x, y, z);
    rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    rock.castShadow = true;
    rock.receiveShadow = true;
    addOutline(rock, 1.05);
    scene.add(rock);
  }

  // Ground-less void: a huge dim plane far below so falling reads as "into the dark".
  const voidPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshBasicMaterial({ color: 0x0b0820 })
  );
  voidPlane.rotation.x = -Math.PI / 2;
  voidPlane.position.y = -30;
  scene.add(voidPlane);

  // Memory Core — the goal piece on the final platform.
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.1, 1),
    new THREE.MeshToonMaterial({ color: 0xffe9b0, emissive: 0x000000, gradientMap: toonGradient })
  );
  core.position.set(0, 9.7, 12);
  core.castShadow = true;
  addOutline(core, 1.08);
  scene.add(core);
  const coreLight = new THREE.PointLight(0xffd97a, 0, 12);
  coreLight.position.copy(core.position);
  scene.add(coreLight);

  // ---------- Collectibles: "stray thoughts" ----------

  const collectibleSpots = [
    [0, 1.6, 0], [0, 2.0, -9], [6, 2.8, -14], [12, 4.0, -14], [18, 5.2, -10],
    [22, 6.2, -4], [20, 7.2, 4], [14, 8.2, 8], [7, 9.2, 10],
  ];

  const collectibles = [];
  collectibleSpots.forEach(([x, y, z]) => {
    const geo = new THREE.OctahedronGeometry(0.35, 0);
    const mat = new THREE.MeshToonMaterial({ color: 0xffe9b0, gradientMap: toonGradient });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    addOutline(mesh, 1.15);
    scene.add(mesh);
    collectibles.push({ mesh, collected: false, bob: Math.random() * Math.PI * 2 });
  });

  scoreTotalEl.textContent = collectibles.length;
  let score = 0;

  // ---------- Player ----------

  const player = new THREE.Group();
  player.position.set(0, 1, 0);
  scene.add(player);

  const bodyMat = toonMat(0xff9d5c);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.7, 4, 8), bodyMat);
  body.position.y = 0.75;
  body.castShadow = true;
  addOutline(body, 1.06);
  player.add(body);

  const headMat = toonMat(0xffd9a0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), headMat);
  head.position.y = 1.55;
  head.castShadow = true;
  addOutline(head, 1.08);
  player.add(head);

  // Two little "antenna" shapes for a whimsical silhouette, Psychonauts-ish.
  [-0.18, 0.18].forEach((offset) => {
    const a = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.4, 6), toonMat(0x3a2a5c));
    a.position.set(offset, 2.05, 0);
    a.rotation.z = offset > 0 ? -0.3 : 0.3;
    a.castShadow = true;
    addOutline(a, 1.1);
    player.add(a);
  });

  // ---------- Input ----------

  const keys = new Set();
  window.addEventListener('keydown', (e) => keys.add(e.code));
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  let camYaw = Math.PI;
  let camPitch = 0.45;
  let camDistance = 9;
  let dragging = false;
  let lastX = 0, lastY = 0;

  renderer.domElement.addEventListener('mousedown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener('mouseup', () => (dragging = false));
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    camYaw -= dx * 0.005;
    camPitch = Math.max(0.15, Math.min(1.2, camPitch - dy * 0.004));
  });
  renderer.domElement.addEventListener('wheel', (e) => {
    camDistance = Math.max(4, Math.min(18, camDistance + e.deltaY * 0.01));
  });

  // Touch-free fallback rotation with Q/E as well.
  function keyRotation(dt) {
    if (keys.has('KeyQ')) camYaw += 1.6 * dt;
    if (keys.has('KeyE')) camYaw -= 1.6 * dt;
  }

  // ---------- Physics / movement ----------

  const velocity = new THREE.Vector3();
  const GRAVITY = -24;
  const MOVE_SPEED = 7;
  const JUMP_SPEED = 9.5;
  let onGround = false;
  let facingAngle = 0;

  function groundHeightAt(x, z) {
    let best = null;
    for (const { mesh, def } of platformMeshes) {
      const halfW = def.w / 2;
      const halfD = def.d / 2;
      if (x > def.x - halfW && x < def.x + halfW && z > def.z - halfD && z < def.z + halfD) {
        const top = def.y;
        if (best === null || top > best) best = top;
      }
    }
    return best;
  }

  function updatePlayer(dt) {
    const forward = new THREE.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
    const right = new THREE.Vector3(Math.sin(camYaw + Math.PI / 2), 0, Math.cos(camYaw + Math.PI / 2));

    const move = new THREE.Vector3();
    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);

    if (move.lengthSq() > 0) {
      move.normalize();
      player.position.x += move.x * MOVE_SPEED * dt;
      player.position.z += move.z * MOVE_SPEED * dt;
      facingAngle = Math.atan2(move.x, move.z);
    }
    const targetQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), facingAngle);
    player.quaternion.slerp(targetQuat, 0.2);

    if (keys.has('Space') && onGround) {
      velocity.y = JUMP_SPEED;
      onGround = false;
    }

    velocity.y += GRAVITY * dt;
    player.position.y += velocity.y * dt;

    const ground = groundHeightAt(player.position.x, player.position.z);
    if (ground !== null && player.position.y <= ground + 1.001 && velocity.y <= 0) {
      player.position.y = ground + 1;
      velocity.y = 0;
      onGround = true;
    } else {
      onGround = false;
    }

    if (player.position.y < -25) {
      player.position.set(0, 1, 0);
      velocity.set(0, 0, 0);
    }
  }

  function updateCamera() {
    const offset = new THREE.Vector3(
      Math.sin(camYaw) * -Math.cos(camPitch),
      Math.sin(camPitch),
      Math.cos(camYaw) * -Math.cos(camPitch)
    ).multiplyScalar(camDistance);
    const target = player.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    camera.position.copy(target).add(offset);
    camera.lookAt(target);
  }

  function updateCollectibles(t) {
    let allDone = true;
    collectibles.forEach((c) => {
      if (c.collected) return;
      allDone = false;
      c.mesh.rotation.y = t * 1.5;
      c.mesh.position.y += Math.sin(t * 2 + c.bob) * 0.002;
      const dist = c.mesh.position.distanceTo(player.position.clone().add(new THREE.Vector3(0, 0.9, 0)));
      if (dist < 1.1) {
        c.collected = true;
        c.mesh.visible = false;
        score++;
        scoreCountEl.textContent = score;
      }
    });
    if (allDone && !winCard.classList.contains('shown')) {
      winCard.classList.remove('hidden');
      winCard.classList.add('shown');
      coreLight.intensity = 3;
    }
    core.rotation.y = t * 0.6;
    coreLight.intensity = 0.6 + Math.sin(t * 2) * 0.2 + (coreLight.intensity > 1 ? 2 : 0);
  }

  // ---------- Main loop ----------

  const clock = new THREE.Clock();
  let started = false;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (started) {
      keyRotation(dt);
      updatePlayer(dt);
      updateCollectibles(t);
    }
    updateCamera();
    renderer.render(scene, camera);
  }

  updateCamera();
  renderer.render(scene, camera);
  animate();

  startBtn.addEventListener('click', () => {
    started = true;
    titleCard.classList.add('hidden');
    hud.classList.remove('hidden');
  });
})();
