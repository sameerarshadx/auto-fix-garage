// Hero: two real photo-scanned wrenches (Poly Haven, CC0) that spin in and lock into a cross.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('wrench3d');
if (canvas) init();

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // warm workshop key light + orange rim
  const key = new THREE.DirectionalLight(0xfff1e0, 2.4); key.position.set(3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff6b1a, 3.2); rim.position.set(-4, -1, -3); scene.add(rim);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.6); fill.position.set(-3, 2, 4); scene.add(fill);

  const rig = new THREE.Group(); scene.add(rig);
  const loader = new GLTFLoader();
  const LEN = 3.4;

  function prep(gltf, orient) {
    const obj = gltf.scene;
    obj.traverse(o => { if (o.isMesh) { o.material.envMapIntensity = 1.35; } });
    const inner = new THREE.Group(); inner.add(obj);
    orient(inner);
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const s = LEN / Math.max(size.x, size.y, size.z);
    const holder = new THREE.Group();
    inner.position.sub(c);
    holder.add(inner);
    holder.scale.setScalar(s);
    const pivot = new THREE.Group(); pivot.add(holder);
    return pivot;
  }

  const base = 'media/3d/';
  Promise.all([
    loader.loadAsync(base + 'combination_wrench/model.gltf'),
    loader.loadAsync(base + 'ratchet_wrench/model.gltf'),
  ]).then(([a, b]) => {
    // combination: long on Z, thin on Y  -> long on X, thin on Z
    const w1 = prep(a, g => { g.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'XYZ'); });
    // ratchet: long on Y, thin on Z -> long on X
    const w2 = prep(b, g => { g.rotation.set(0, 0, Math.PI / 2); });
    rig.add(w1, w2);
    start(w1, w2);
  }).catch(err => { console.warn('wrench load failed', err); canvas.style.display = 'none'; });

  let target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const onMove = (x, y) => { target.x = (x / innerWidth - 0.5); target.y = (y / innerHeight - 0.5); };
  addEventListener('pointermove', e => onMove(e.clientX, e.clientY), { passive: true });

  function resize() {
    const r = canvas.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.position.set(0, 0, innerWidth < 980 ? 6.4 : 9.2);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  function start(w1, w2) {
    const t0 = performance.now();
    const ease = t => 1 - Math.pow(1 - t, 4);
    const ANG = 0.78; // final cross angle (radians from horizontal)
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let visible = true;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

    function frame(now) {
      requestAnimationFrame(frame);
      if (!visible) return;
      const t = reduce ? 1 : Math.min((now - t0) / 1900, 1);
      const k = ease(t);
      const time = now / 1000;
      // scroll progress through hero 0..1
      const sp = Math.min(Math.max(scrollY / (innerHeight * 0.9), 0), 1);

      // fly in from opposite sides, spinning, then lock into an X
      w1.position.set((1 - k) * -7 - sp * 2.2, (1 - k) * 1.5 + sp * 1.2, 0.12);
      w2.position.set((1 - k) * 7 + sp * 2.2, (1 - k) * -1.5 + sp * 1.2, -0.12);
      w1.rotation.set(0, (1 - k) * Math.PI * 2 + sp * 1.4, ANG + (1 - k) * -3.2 + sp * 0.9);
      w2.rotation.set(0, (1 - k) * -Math.PI * 2 - sp * 1.4, -ANG + (1 - k) * 3.2 - sp * 0.9);

      cur.x += (target.x - cur.x) * 0.06; cur.y += (target.y - cur.y) * 0.06;
      rig.rotation.y = cur.x * 0.7 + Math.sin(time * 0.5) * 0.12 * k;
      rig.rotation.x = cur.y * 0.45 + Math.cos(time * 0.4) * 0.06 * k;
      rig.position.y = Math.sin(time * 0.9) * 0.08 * k;
      canvas.style.opacity = String(1 - sp * 0.85);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
    document.documentElement.classList.add('wrench-ready');
  }
}
