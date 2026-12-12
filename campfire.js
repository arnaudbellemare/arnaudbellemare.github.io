import * as THREE from './vendor/three.module.min.js';

const WIDTH = 7.5;
const HEIGHT = 3.6;
const SEATS = [
  { x: -1.77, y: .32, z: -.36, angle: 61 },
  { x: 1.76, y: .33, z: -.54, angle: 29 },
  { x: -.34, y: .29, z: 1.42, angle: 48 },
];

const surfaceVertex = `
  varying vec2 sampleUV;
  void main() {
    sampleUV = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const flameFragment = `
  varying vec2 sampleUV;
  uniform float time;

  // Each tongue has a curved cross-section that narrows as its tip lifts.
  vec4 section(float y, float root, float height, float phase, float width) {
    float u = y / height;
    float edge = max(1. - u, 0.);
    float sway = sin(7.8 * u - time * 5.2 + phase) * .12
               + sin(14. * u - time * 7.7 - phase) * .034;
    vec2 axis = vec2(root * (1. - .37 * u) + sway * u,
                     sin(5. * u - time * 3.4 + phase) * (.10 + .13 * u));
    float radius = width * pow(edge, .64) * (.91 + .13 * sin(u * 15. - time * 6. + phase));
    return vec4(axis, radius, edge);
  }

  float density(vec2 point, vec4 tube) {
    float wall = tube.z - length((point - tube.xy) * vec2(1., .83));
    return smoothstep(-.035, .055, wall) * smoothstep(0., .14, tube.w);
  }

  void main() {
    vec2 p = vec2((sampleUV.x - .5) * 2.17, sampleUV.y);
    float lift = .05 * sin(time * 5.1) + .025 * sin(time * 10.6);
    vec4 core = section(p.y, -.045, .73 + lift, .4, .32);
    vec4 left = section(p.y, -.29, .58 + .055 * sin(time * 6.3), 2.6, .20);
    vec4 right = section(p.y, .28, .65 - lift, 4.4, .20);
    float bottom = smoothstep(.006, .065, p.y);
    vec4 flame = vec4(0.);
    for (int step = 0; step < 18; step++) {
      float z = .70 - float(step) * .08;
      vec2 ray = vec2(p.x, z);
      float body = max(density(ray, core), max(density(ray, left), density(ray, right)));
      float opacity = body * bottom * .31;
      float heat = body * .64 + (1. - p.y) * .23 + .085 * sin(16. * p.y - time * 7. + z * 7.);
      vec3 color = mix(vec3(.83, .122, .014), vec3(1., .31, .036), smoothstep(.15, .48, heat));
      color = mix(color, vec3(1., .66, .16), smoothstep(.48, .77, heat));
      color = mix(color, vec3(1., .88, .48), smoothstep(.74, .98, heat));
      flame += vec4(color * opacity, opacity) * (1. - flame.a);
    }

    float emberGlow = exp(-6.8 * length(vec2(p.x, (p.y - .16) * 2.3))) * .56 * bottom;
    float wisp = exp(-14. * abs(p.x - (.08 + .13 * sin(p.y * 11. - time * 1.15))));
    float smoke = wisp * smoothstep(.51, .76, p.y) * (1. - smoothstep(.80, .99, p.y)) * .11;
    vec3 air = vec3(.93, .29, .05) * emberGlow + vec3(.32, .32, .29) * smoke;
    float alpha = flame.a + (emberGlow + smoke) * (1. - flame.a);
    gl_FragColor = vec4((flame.rgb + air * (1. - flame.a)) / max(.001, alpha), alpha);
  }
`;

function createWorld() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-WIDTH / 2, WIDTH / 2, HEIGHT / 2, -HEIGHT / 2, .1, 35);
  camera.position.set(0, 4.1, 8);
  camera.lookAt(0, 1.18, 0);
  camera.updateMatrixWorld();

  let seed = 14023;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const spread = amount => (random() - .5) * amount;

  const resolution = { value: 1 };

  scene.add(new THREE.HemisphereLight(0xc5bdaf, 0x282422, 1.27));
  const firelight = new THREE.PointLight(0xffac62, 13, 7, 2);
  firelight.position.set(0, 1.16, .18);
  scene.add(firelight);

  const heat = { value: 1 };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 4.5), new THREE.ShaderMaterial({
    vertexShader: surfaceVertex,
    uniforms: { heat },
    fragmentShader: `
      varying vec2 sampleUV;
      uniform float heat;
      void main() {
        vec2 p = (sampleUV - .5) * 2.;
        float radius = length(p);
        float clearing = exp(-7.2 * dot(p, p));
        float ash = fract(sin(dot(floor(sampleUV * vec2(225., 126.)), vec2(12.9898, 78.233))) * 43758.5453);
        vec3 soil = mix(vec3(.011, .010, .009), vec3(.049, .044, .040), ash * .51);
        vec3 earth = mix(soil, vec3(.43, .192, .078), clamp((clearing * heat) * (.64 + .20 * ash), 0., .93));
        gl_FragColor = vec4(earth, 1. - smoothstep(.47, .99, radius));
      }
    `,
    transparent: true,
    depthWrite: false,
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = -2;
  scene.add(ground);

  const rock = new THREE.DodecahedronGeometry(1);
  const stoneShades = new THREE.DataTexture(new Uint8Array([78, 123, 177, 225]), 4, 1, THREE.RedFormat);
  stoneShades.needsUpdate = true;
  const stone = new THREE.MeshToonMaterial({ gradientMap: stoneShades });
  const stoneTops = new THREE.InstancedMesh(rock, stone, 13);
  const stoneTopScale = new THREE.Vector3(.73, .29, .68);
  const stones = new THREE.InstancedMesh(rock, stone, 69);
  const shape = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < stones.count; i++) {
    if (i < 13) {
      const angle = i / 13 * Math.PI * 2;
      const radius = .83 + spread(.13);
      shape.position.set(Math.cos(angle) * radius, .13 + spread(.06), Math.sin(angle) * radius);
      shape.scale.set(.21 + random() * .10, .12 + random() * .11, .18 + random() * .08);
      shape.rotation.set(spread(.46), -angle, spread(.52));
      color.setHSL(.10, .06 + random() * .08, .24 + random() * .12);
    } else {
      const angle = random() * Math.PI * 2;
      const radius = .42 + random() * 2.23;
      const size = .02 + random() * .052;
      shape.position.set(Math.cos(angle) * radius, .015, Math.sin(angle) * radius * .78);
      shape.scale.set(size * 1.24, size * .60, size);
      shape.rotation.set(spread(2), spread(6), spread(2));
      color.setHSL(.10, .07 + random() * .12, .12 + random() * .12);
    }
    shape.updateMatrix();
    stones.setMatrixAt(i, shape.matrix);
    stones.setColorAt(i, color);
    if (i < stoneTops.count) {
      shape.position.y += shape.scale.y * .70;
      shape.position.x += spread(.09);
      shape.position.z += spread(.08);
      shape.scale.multiply(stoneTopScale);
      shape.updateMatrix();
      stoneTops.setMatrixAt(i, shape.matrix);
      stoneTops.setColorAt(i, color.setHSL(.08 + random() * .04, .09 + random() * .06, .19 + random() * .08));
    }
  }
  scene.add(stones, stoneTops);

  // Paint rings on the exposed end grain.
  const grain = document.createElement('canvas');
  grain.width = grain.height = 96;
  const brush = grain.getContext('2d');
  brush.fillStyle = '#876145';
  brush.fillRect(0, 0, 96, 96);
  for (let radius = 7; radius < 75; radius += 4 + random() * 7) {
    brush.beginPath();
    brush.ellipse(45, 49, radius, radius * .88, .3, 0, Math.PI * 2);
    brush.strokeStyle = random() > .45 ? '#60402c' : '#a8784f';
    brush.lineWidth = 1 + random() * 3;
    brush.stroke();
  }
  const endTexture = new THREE.CanvasTexture(grain);
  endTexture.colorSpace = THREE.SRGBColorSpace;
  const cut = new THREE.MeshStandardMaterial({ map: endTexture, roughness: 1 });
  const bark = new THREE.MeshStandardMaterial({ color: 0x513527, flatShading: true, roughness: 1 });
  const char = new THREE.MeshStandardMaterial({ color: 0x33211a, flatShading: true, roughness: 1 });
  const trunk = new THREE.CylinderGeometry(1, .87, 1, 9);
  function log(x, y, z, length, radius, angle, firewood = false) {
    const wood = new THREE.Mesh(trunk, [firewood ? char : bark, cut, cut]);
    wood.position.set(x, y, z);
    wood.scale.set(radius, length, radius);
    wood.rotation.order = 'YXZ';
    wood.rotation.set(Math.PI / 2 - (firewood ? spread(.38) : 0), angle, 0);
    scene.add(wood);
  }

  log(-.08, .15, .07, 1.22, .11, .76, true);
  log(.05, .20, -.04, 1.30, .114, -.83, true);
  log(-.02, .29, .017, 1.04, .095, 1.45, true);
  SEATS.forEach(({x, y, z}, i) => log(x, y - .16, z, i === 2 ? 1.03 : .99, .157, [1.31, 1.88, 1.50][i]));

  const flames = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 2.13), new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: surfaceVertex,
    fragmentShader: flameFragment,
    transparent: true,
    depthWrite: false,
  }));
  flames.position.set(0, 1.20, -.02);
  flames.quaternion.copy(camera.quaternion);
  flames.renderOrder = 2;
  scene.add(flames);

  const emberCount = 31;
  const positions = new Float32Array(emberCount * 3);
  const radii = new Float32Array(emberCount);
  const strength = new Float32Array(emberCount);
  const embers = Array.from({ length: emberCount }, (_, i) => {
    radii[i] = .60 + random() * 1.11;
    return { phase: random(), speed: .14 + random() * .31, x: spread(.90), z: spread(.50) };
  });
  const emberGeometry = new THREE.BufferGeometry();
  emberGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  emberGeometry.setAttribute('radius', new THREE.BufferAttribute(radii, 1));
  emberGeometry.setAttribute('strength', new THREE.BufferAttribute(strength, 1));
  const sparks = new THREE.Points(emberGeometry, new THREE.ShaderMaterial({
    uniforms: { resolution },
    vertexShader: `
      attribute float strength;
      attribute float radius;
      uniform float resolution;
      varying float heat;
      void main() {
        heat = strength;
        gl_PointSize = (1. + radius) * resolution;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying float heat;
      void main() {
        float spark = 1. - smoothstep(.10, .49, length(gl_PointCoord - .5));
        gl_FragColor = vec4(1., .34 + heat * .49, .07 + heat * .22, spark * heat);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  sparks.frustumCulled = false;
  sparks.renderOrder = 3;
  scene.add(sparks);

  function update(time) {
    flames.material.uniforms.time.value = time;
    const flicker = .94 + Math.sin(time * 5.5) * .095 + Math.sin(time * 9.7) * .045;
    heat.value = flicker;
    firelight.intensity = 12.7 * flicker;
    firelight.position.x = .07 * Math.sin(time * 4.8);
    embers.forEach(({ phase, speed, x, z }, i) => {
      const life = (phase + time * speed) % 1;
      const ash = i < 12;
      positions[i * 3] = x + (ash ? 0 : life * x + Math.sin(i + life * 8.) * life * .24);
      positions[i * 3 + 1] = ash ? .22 + .13 * phase : .31 + life * (1.05 + phase * .91);
      positions[i * 3 + 2] = z + (ash ? .26 : life * .21);
      strength[i] = ash ? .36 + Math.sin(time * 3 + i) * .18 : Math.sin(Math.PI * life) ** 1.9 * .74;
    });
    emberGeometry.attributes.position.needsUpdate = true;
    emberGeometry.attributes.strength.needsUpdate = true;
  }

  return { scene, camera, resolution, update };
}

export function mountCampfire(stage) {
  const renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, powerPreference: 'low-power' });
  const { scene, camera, resolution, update } = createWorld();
  const canvas = renderer.domElement;
  let onscreen = true;
  let contextLost = false;
  let frame = 0;
  let elapsed = 1.34;
  let last = 0;

  function draw() {
    update(elapsed);
    renderer.render(scene, camera);
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio, 1.65);
    renderer.setPixelRatio(ratio);
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    resolution.value = ratio * stage.clientWidth / 340;
    if (!contextLost) draw();
  }

  function tick(now) {
    elapsed += last ? (now - last) * .001 : 0;
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const active = onscreen && !document.hidden && !contextLost;
    if (active && !frame) frame = requestAnimationFrame(tick);
    if (!active && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
  }

  resize();
  stage.append(canvas);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    sync();
  }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true;
    canvas.hidden = true;
    sync();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    resize();
    canvas.hidden = false;
    sync();
  });

  return SEATS.map(({ x, y, z, angle }) => {
    const point = new THREE.Vector3(x, y, z).project(camera);
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2, angle };
  });
}
