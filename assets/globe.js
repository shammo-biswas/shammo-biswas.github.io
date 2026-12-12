// A lit 3D Earth drawn in dots, with five small satellite models in orbit and a marker on Dhaka.
// Loaded as a module after the page renders; if WebGL or three.js is unavailable the globe is hidden.

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.187.0/+esm';

// Which of the N Fibonacci-sphere points fall on land (Natural Earth 1:110m), as a base64 bitset.
const N = 9000;
const LAND = 'AAAAIAAgJITEhJAQEAJCQgIMCJEBsDAAJ2LMDNwZNSN5ZrSM9t7Tvvv6Z3vrr0/9vb+19f739t7dmvr7c3vrb03t/bk9Nben9v7dmZq7U3piTkzJmTk3JWfn5cScm5I7c35CzszL2Tk/I2fn7YScnZezc3ZOzs7bWTk/L2fn7KycnZOzcnZezs7JWTk7b2fl5KycnZOzcnJczsrJWTE7Jmbl7KycGZOzcnZWzMrJeTE5Lmbk5KyYnZUzYmJUzMjJOTk5K2bk5KickBUzcmJUzsjJGRkxK2dkxKickBczcmJWzsqIeTkhI2ZlxJyYlBOzIkJezMqIWTEhI2ZlhLyYlBGzYlJeTMoIWTEpK2XlpKyclJGyclJWTspIQTkpI2XlpKSclJGSclJSzspISTkpKSXlpKSUlJGCclJSCopISSkpKwXloKQUFJGSUlBSSspASSkoKyXloKSUlYOSUlBSyspASSkJKmUloKSEhIGyEhAUSspQSSkJC2UloKSEhKGyEhCUSkpAWQkIBWUlICiUhICyEhASSkJAQSkIAWUlICQUhYCQUhAaykJASCgKASUlICQUhYCAUhACAkJAaCgKAQElICSEhICQUBCCSkpAaAoIQSEpIASFlIDQVBCCQkpACAoJQSEpIASVhKBQFBCCQlJACCoJQSEoAASFpIAQFJCKSlAACApBQSAoABWVoAAQVICKQFAACCpARSCoABWFoAAQVICKQFAAKgpARaCoABWFogBQVICKQFAAKgpAQaioEBWBoAAUFICKUFABKgpEgSgoEAUhoEIUlICCUVEACkJAgag4AQUjoAAUjICCUVACCkZAhSgoARWjoAAUhIACUVACKkJAAagIAQWioAQUhIACUFACCkBFASgIAQWgoAAUhIACUBACCkRBgSgIAQWgoEAUgIICUBACCkRBoSgIEQWgoEQUiIICURAiCkBBoSgQEQWioFQUiIICUQAiCkRBoSgQEQWiAEQUiIBCUSAiCkQBoSgQEQWiQEQUiIhCcSAiCkQFoCgQEQXiQkQUiApAUSAiCkSFgCgQEQWiQEAUiApBUSAgCkSFgCgQEQOiQEAUiAoBUSAiCkSBgCgQEQKiQEAUiAoBUSAgBkSBgCgQEQKiQEAEiAIBUSAgBkCBgCgQEQKgQEAEgAABUCAgBECAAAgAAQIgQAAEgAABEAAABECAAAgAAAIgAAAEgAAhEAAAAEAAAAgAAAAgAAAEAAAAEAAAAEAAEAgAAAAgAAAEAAAAEAAABAAAEAgAAAAgAAgAAAAAEAAAAAAAEAgAAAAgAAAAAAAAEAAAAAAAAAgAAAAgAAAAAAAAEAAAAAAAAAgAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAQkRICQkBKSEkJKSkuJaWltLQcltbS0l5eys/r+Xk9P6/n9/29np/38//+3///';
const DHAKA = { lat: 23.81, lon: 90.41 };

const container = document.querySelector('.globe');
if (container) start().catch(() => { container.hidden = true; });

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

async function start() {
  if (!webglAvailable()) throw new Error('WebGL unavailable');
  const THREE = await import(THREE_URL);
  const { Vector3 } = THREE;
  THREE.ColorManagement.enabled = false; // use the CSS colours exactly as written

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A rotating 3D globe drawn in dots, with five satellites in orbit and a marker on Dhaka.');
  container.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 5.45);

  // One light for the whole scene, from the upper left. The camera never moves, so view and world space agree.
  const lightDir = new Vector3(-0.62, 0.5, 0.6).normalize();
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.copy(lightDir).multiplyScalar(10);
  scene.add(sun, new THREE.AmbientLight(0xffffff, 1.3));

  const palette = {
    land: new THREE.Color(),
    line: new THREE.Color(),
    mark: new THREE.Color(),
    lit: new THREE.Color(),
    shade: new THREE.Color(),
    panel: new THREE.Color(),
  };

  // Axial tilt (towards the viewer, so the northern hemisphere shows) and the spinning Earth.
  const tilt = new THREE.Group();
  tilt.rotation.set(0.32, 0, 0.28);
  scene.add(tilt);
  const earth = new THREE.Group();
  tilt.add(earth);

  // The solid Earth: soft day-to-night shading and a hint of colour at the rim.
  const oceanMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uLit: { value: palette.lit },
      uShade: { value: palette.shade },
      uRim: { value: palette.land },
      uLight: { value: lightDir },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLit;
      uniform vec3 uShade;
      uniform vec3 uRim;
      uniform vec3 uLight;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec3 n = normalize(vNormal);
        float day = smoothstep(-0.35, 0.85, dot(n, uLight));
        vec3 colour = mix(uShade, uLit, day);
        float rim = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 3.0);
        gl_FragColor = vec4(mix(colour, uRim, rim * 0.35), 1.0);
      }`,
  });
  const ocean = new THREE.Mesh(new THREE.SphereGeometry(0.985, 64, 48), oceanMaterial);
  earth.add(ocean);

  // Land dots: even-indexed points first, so very small screens can draw only half of them.
  const bytes = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));
  const golden = Math.PI * (3 - Math.sqrt(5));
  const even = [];
  const odd = [];
  let landIndex = 0;
  for (let i = 0; i < N; i++) {
    if (!(bytes[i >> 3] & (1 << (i & 7)))) continue;
    const y = 1 - (2 * (i + 0.5)) / N;
    const r = Math.sqrt(1 - y * y);
    const t = golden * i;
    (landIndex++ % 2 === 0 ? even : odd).push(Math.cos(t) * r, y, Math.sin(t) * r);
  }
  const evenCount = even.length / 3;
  const dotGeometry = new THREE.BufferGeometry();
  dotGeometry.setAttribute('position', new THREE.Float32BufferAttribute(even.concat(odd), 3));
  const dotMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: palette.land },
      uSize: { value: 2 },
      uDistance: { value: camera.position.z },
      uLight: { value: lightDir },
    },
    vertexShader: /* glsl */ `
      uniform float uSize;
      uniform float uDistance;
      uniform vec3 uLight;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * position);
        float facing = dot(n, normalize(-mv.xyz));
        float day = smoothstep(-0.3, 0.8, dot(n, uLight));
        vAlpha = smoothstep(0.0, 0.3, facing) * mix(0.45, 1.0, day);
        gl_PointSize = uSize * (uDistance / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        if (dot(c, c) > 0.25) discard;
        gl_FragColor = vec4(uColor, vAlpha);
      }`,
  });
  earth.add(new THREE.Points(dotGeometry, dotMaterial));

  // A thin atmosphere: transparent in the middle, glowing faintly towards the edge.
  const atmosphereMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: palette.land } },
    vertexShader: /* glsl */ `
      varying float vEdge;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vEdge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vEdge;
      void main() { gl_FragColor = vec4(uColor, pow(vEdge, 4.0) * 0.22); }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 64, 48), atmosphereMaterial));

  // Line material with a per-vertex fade, used for satellite trails.
  function fadeLineMaterial(opacity) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: palette.mark }, uOpacity: { value: opacity } },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;
        void main() { gl_FragColor = vec4(uColor, vAlpha * uOpacity); }`,
    });
  }

  const orbitMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false });
  const markMaterial = new THREE.MeshBasicMaterial();
  const beamMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const footprintMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  const bodyMaterial = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 });
  const panelMaterial = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.4 });
  const boomMaterial = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 });
  const facingX = new THREE.Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(1, 0, 0));

  // A small Earth-observation satellite. Local axes: +x away from Earth, -z along track, y along the orbit normal.
  function satelliteModel() {
    const model = new THREE.Group();
    model.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.046, 0.066), bodyMaterial));
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 8), boomMaterial);
    model.add(boom);
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.11, 0.05), panelMaterial);
      panel.position.set(0, side * 0.105, 0);
      model.add(panel);
    }
    const sensor = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.018, 16), boomMaterial);
    sensor.rotation.z = Math.PI / 2;
    sensor.position.set(-0.034, 0, 0);
    model.add(sensor);
    return model;
  }

  function orbitRing(parent, radius) {
    const path = [];
    for (let k = 0; k <= 192; k++) {
      const a = (k / 192) * Math.PI * 2;
      path.push(new Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    parent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path), orbitMaterial));
  }

  // A satellite on a carrier group: the group turns, the satellite sits at angle 0 with its radius along +x.
  function mountSatellite(parent, radius, angle, { trail = true, footprint = true, beamWidth = 0.07, scale = 0.85 } = {}) {
    const carrier = new THREE.Group();
    carrier.rotation.y = angle;
    parent.add(carrier);

    const model = satelliteModel();
    model.position.set(radius, 0, 0);
    model.scale.setScalar(scale);
    carrier.add(model);

    if (trail) {
      const trailPoints = [];
      const trailAlphas = [];
      for (let k = 0; k <= 48; k++) {
        const a = (k / 48) * 0.85;
        trailPoints.push(new Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
        trailAlphas.push(1 - k / 48);
      }
      const trailGeometry = new THREE.BufferGeometry().setFromPoints(trailPoints);
      trailGeometry.setAttribute('aAlpha', new THREE.Float32BufferAttribute(trailAlphas, 1));
      carrier.add(new THREE.Line(trailGeometry, fadeLineMaterial(0.7)));
    }

    // The sensor's field of view: a translucent cone down to its footprint on the surface.
    const height = radius - 1.0 - 0.03 * scale;
    const beamGeometry = new THREE.ConeGeometry(beamWidth, height, 40, 1, true);
    beamGeometry.rotateZ(-Math.PI / 2); // apex towards +x (the satellite)
    const beam = new THREE.Mesh(beamGeometry, beamMaterial);
    beam.position.set(1.0 + height / 2, 0, 0);
    carrier.add(beam);
    if (footprint) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(beamWidth * 0.88, beamWidth * 1.04, 48), footprintMaterial);
      ring.position.set(1.004, 0, 0);
      ring.quaternion.copy(facingX);
      carrier.add(ring);
    }
    return carrier;
  }

  // Orbits are fixed relative to the Earth's axis, so they live in the tilt group, not the spinning Earth.
  function addOrbit({ radius, inclination, node, period, phases }) {
    const plane = new THREE.Group();
    plane.rotation.set(0, node, 0);
    const inclined = new THREE.Group();
    inclined.rotation.set(inclination, 0, 0);
    plane.add(inclined);
    tilt.add(plane);
    orbitRing(inclined, radius);
    const speed = (Math.PI * 2) / period;
    return phases.map((phase) => ({ carrier: mountSatellite(inclined, radius, phase), speed }));
  }

  const satellites = [
    // Two satellites sharing one near-polar, sun-synchronous orbit, half an orbit apart (like Sentinel-2A and 2B).
    ...addOrbit({ radius: 1.16, inclination: 1.71, node: 0.5, period: 22, phases: [0.8, 0.8 + Math.PI] }),
    // A second polar orbiter on its own track (like Landsat).
    ...addOrbit({ radius: 1.23, inclination: 1.62, node: 2.0, period: 26, phases: [2.1] }),
    // A mid-inclination orbit (like the ISS).
    ...addOrbit({ radius: 1.3, inclination: 0.9, node: -1.1, period: 32, phases: [2.6] }),
  ];

  // A geostationary weather satellite, the kind that watches cyclones. It turns with the Earth,
  // so it stays parked above the Indian Ocean south of Bangladesh (88 degrees east, on the equator).
  const GEO_RADIUS = 1.36;
  orbitRing(tilt, GEO_RADIUS);
  mountSatellite(earth, GEO_RADIUS, THREE.MathUtils.degToRad(88), { trail: false, footprint: false, beamWidth: 0.13, scale: 1 });

  // Dhaka: a dot that turns with the Earth, and a pulse around it.
  const lat = THREE.MathUtils.degToRad(DHAKA.lat);
  const lon = THREE.MathUtils.degToRad(DHAKA.lon);
  const dhaka = new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
  const dhakaDot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), markMaterial);
  dhakaDot.position.copy(dhaka).multiplyScalar(1.004);
  earth.add(dhakaDot);
  const pulseMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const pulse = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.036, 40), pulseMaterial);
  pulse.position.copy(dhaka).multiplyScalar(1.006);
  pulse.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), dhaka);
  earth.add(pulse);

  // Start with Bangladesh just left of centre; it drifts across as the Earth turns.
  earth.rotation.y = Math.PI - 0.55;

  function readColors() {
    const css = getComputedStyle(document.documentElement);
    const get = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    palette.land.setStyle(get('--accent', '#2c5143'));
    palette.line.setStyle(get('--muted', '#59605a'));
    palette.mark.setStyle(get('--accent-2', '#b0771c'));
    palette.lit.setStyle(get('--globe-lit', '#eef2eb'));
    palette.shade.setStyle(get('--globe-shade', '#cdd5ca'));
    palette.panel.setStyle(get('--panel', '#34495e'));
    // Built-in materials keep their own copy of a colour; shader uniforms share the palette objects.
    orbitMaterial.color.copy(palette.line);
    boomMaterial.color.copy(palette.line);
    bodyMaterial.color.copy(palette.mark);
    panelMaterial.color.copy(palette.panel);
    for (const m of [markMaterial, beamMaterial, footprintMaterial, pulseMaterial]) m.color.copy(palette.mark);
  }
  readColors();

  function resize() {
    const size = Math.max(1, Math.round(container.clientWidth));
    renderer.setSize(size, size, false);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    dotMaterial.uniforms.uSize.value = Math.max(1.2, size * 0.0085) * renderer.getPixelRatio();
    dotGeometry.setDrawRange(0, size < 130 ? evenCount : Infinity);
  }
  resize();

  // Motion: a slow eastward spin and faster orbits. Dragging spins the Earth; with a mouse it also tilts.
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const autoSpin = (Math.PI * 2) / 110;
  const baseTilt = tilt.rotation.x;
  let spinVelocity = 0;
  let drag = null;
  let elapsed = 0;
  let visible = true;
  let raf = 0;
  let last = 0;

  function update(dt) {
    const moving = !still.matches;
    if (!drag) {
      spinVelocity *= Math.exp(-dt * 2.5);
      earth.rotation.y += (moving ? autoSpin : 0) * dt + spinVelocity * dt;
      tilt.rotation.x += (baseTilt - tilt.rotation.x) * (1 - Math.exp(-dt * 1.5));
    }
    if (moving) {
      elapsed += dt;
      for (const s of satellites) s.carrier.rotation.y += s.speed * dt;
      const t = (elapsed % 2.6) / 2.6;
      pulse.scale.setScalar(1 + t * 2.4);
      pulseMaterial.opacity = 0.65 * (1 - t);
    } else {
      pulse.scale.setScalar(1.8);
      pulseMaterial.opacity = 0.35;
    }
  }

  function shouldAnimate() {
    if (!visible || document.hidden) return false;
    return !still.matches || Boolean(drag) || Math.abs(spinVelocity) > 0.002 || Math.abs(tilt.rotation.x - baseTilt) > 0.002;
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    container.classList.add('ready');
    if (shouldAnimate()) raf = requestAnimationFrame(frame);
  }

  function kick() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointerdown', (event) => {
    drag = { x: event.clientX, y: event.clientY, mouse: event.pointerType === 'mouse' };
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add('dragging');
    kick();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const width = container.clientWidth;
    const turn = ((event.clientX - drag.x) / width) * Math.PI;
    earth.rotation.y += turn;
    spinVelocity = turn * 60;
    if (drag.mouse) {
      const pitch = ((event.clientY - drag.y) / width) * Math.PI;
      tilt.rotation.x = Math.max(baseTilt - 0.6, Math.min(baseTilt + 0.6, tilt.rotation.x + pitch));
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    kick();
  });
  const endDrag = () => {
    drag = null;
    canvas.classList.remove('dragging');
    kick();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  new ResizeObserver(() => { resize(); kick(); }).observe(container);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; kick(); }).observe(container);
  document.addEventListener('visibilitychange', kick);
  still.addEventListener('change', kick);

  // Follow the light/dark theme.
  const recolor = () => { readColors(); kick(); };
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);

  kick();
}
