(() => {
  const PALETTES = {
    gold: { core: 0xd4af37, inner: 0xf7de82, ring1: 0xb8860b, ring2: 0xf5d061 },
    cosmic: { core: 0x7c5cff, inner: 0x22d3ee, ring1: 0xff5ccf, ring2: 0x22d3ee },
    ocean: { core: 0x0ea5e9, inner: 0x22d3ee, ring1: 0x38bdf8, ring2: 0x6366f1 },
    rose: { core: 0xf43f5e, inner: 0xfb7185, ring1: 0xa855f7, ring2: 0xfda4af },
    emerald: { core: 0x10b981, inner: 0x2dd4bf, ring1: 0x3b82f6, ring2: 0x34d399 },
  };

  let motionEnabled = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let lightMode = false;

  window.setBgMotion = (b) => {
    motionEnabled = !!b;
  };
  window.setTiltEnabled = () => {
    const shell = document.getElementById("shell");
    if (shell) shell.style.transform = "";
  };
  window.setBgMode = (mode) => {
    lightMode = mode === "light";
  };

  const canvas = document.getElementById("bg");
  if (!canvas || !window.THREE) {
    window.setThinking = () => {};
    window.setAccent = () => {};
    return;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
  cam.position.z = 6.2;

  const coreMat = new THREE.MeshBasicMaterial({ color: PALETTES.gold.core, wireframe: true, transparent: true, opacity: 0.22 });
  const innerMat = new THREE.MeshBasicMaterial({ color: PALETTES.gold.inner, wireframe: true, transparent: true, opacity: 0.26 });
  const ring1Mat = new THREE.MeshBasicMaterial({ color: PALETTES.gold.ring1, transparent: true, opacity: 0.26 });
  const ring2Mat = new THREE.MeshBasicMaterial({ color: PALETTES.gold.ring2, transparent: true, opacity: 0.18 });

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2.0, 1), coreMat);
  const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 0), innerMat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.02, 8, 140), ring1Mat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.014, 8, 140), ring2Mat);
  ring.rotation.x = 1.2;
  ring2.rotation.y = 1.2;
  scene.add(core, inner, ring, ring2);

  const pos = new Float32Array(900);
  for (let i = 0; i < pos.length; i++) pos[i] = (Math.random() - 0.5) * 24;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const starsMat = new THREE.PointsMaterial({ color: 0xf7de82, size: 0.036, transparent: true, opacity: 0.42 });
  const stars = new THREE.Points(pg, starsMat);
  scene.add(stars);

  let boost = 1, target = 1, mx = 0, my = 0;
  let targetColors = PALETTES.gold;
  const tmpColor = new THREE.Color();

  window.setThinking = (b) => {
    target = b ? 4.5 : 1;
  };
  window.setAccent = (theme) => {
    targetColors = PALETTES[theme] || PALETTES.gold;
  };

  window.addEventListener("mousemove", (e) => {
    mx = e.clientX / window.innerWidth - 0.5;
    my = e.clientY / window.innerHeight - 0.5;
  });

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    cam.aspect = window.innerWidth / window.innerHeight;
    cam.updateProjectionMatrix();
  };
  window.addEventListener("resize", resize);
  resize();

  function lerpColor(mat, hex) {
    tmpColor.setHex(hex);
    mat.color.lerp(tmpColor, 0.06);
  }

  function loop() {
    requestAnimationFrame(loop);
    if (document.hidden) return;

    lerpColor(coreMat, targetColors.core);
    lerpColor(innerMat, targetColors.inner);
    lerpColor(ring1Mat, targetColors.ring1);
    lerpColor(ring2Mat, targetColors.ring2);
    lerpColor(starsMat, lightMode ? 0xb8860b : targetColors.inner);

    const coreOp = lightMode ? 0.12 : 0.22;
    const innerOp = lightMode ? 0.15 : 0.26;
    const ringOp = lightMode ? 0.13 : 0.22;
    const starOp = lightMode ? 0.2 : 0.42;
    coreMat.opacity += (coreOp - coreMat.opacity) * 0.06;
    innerMat.opacity += (innerOp - innerMat.opacity) * 0.06;
    ring1Mat.opacity += (ringOp - ring1Mat.opacity) * 0.06;
    ring2Mat.opacity += (ringOp * 0.8 - ring2Mat.opacity) * 0.06;
    starsMat.opacity += (starOp - starsMat.opacity) * 0.06;

    if (motionEnabled) {
      boost += (target - boost) * 0.05;
      core.rotation.x += 0.0022 * boost;
      core.rotation.y += 0.003 * boost;
      inner.rotation.x -= 0.0045 * boost;
      inner.rotation.y -= 0.0038 * boost;
      ring.rotation.z += 0.004 * boost;
      ring2.rotation.x += 0.003 * boost;
      stars.rotation.y += 0.0003 * boost;
      const s = 1 + Math.sin(Date.now() / 680) * 0.03 * Math.min(boost, 2.5);
      core.scale.setScalar(s);
      cam.position.x += (mx * 1.1 - cam.position.x) * 0.05;
      cam.position.y += (-my * 1.1 - cam.position.y) * 0.05;
    }

    cam.lookAt(0, 0, 0);
    renderer.render(scene, cam);
  }
  loop();
})();
