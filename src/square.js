// Developed by Anuz Yadav, https://www.instagram.com/anuzz_yadu/
//
// The scene: light, ground, mountains, prayer flags and pigeons, plus the camera.

import * as T from '../vendor/three.js';
import { Mason, buildHouses, buildPillar, buildTemple } from './mason.js';

export const TIMES = {
  morning: { top: '#3f7fc4', low: '#f7dcbc', sun: '#ffe9c9', power: 3.1, from: [-34, 30, 26], sky: '#bcd4ff', earth: '#8a5a42', fill: 1.5, glow: 0.35, lamps: 0.5, stars: 0, photo: [1.5, 1.35, 1.2], gleam: [1.1, 1.05, 1] },
  dusk: { top: '#1f2a63', low: '#f3976b', sun: '#ff9f62', power: 2.9, from: [-40, 15, 16], sky: '#8b90dc', earth: '#7a4030', fill: 1.9, glow: 1, lamps: 1, stars: 0.35, photo: [2.2, 1.05, 0.95], gleam: [2.2, 0.75, 0.35] },
  night: { top: '#050a20', low: '#23346b', sun: '#9fbcff', power: 1.5, from: [26, 32, 20], sky: '#5c74c4', earth: '#2c2030', fill: 1.5, glow: 1.15, lamps: 1.25, stars: 1, photo: [0.55, 0.6, 0.8], gleam: [0.1, 0.3, 0.75] },
};

const FLAGS = ['#2f6fd6', '#f5f3ec', '#d8322f', '#2f9a55', '#f3c02c'];

/** A small repeatable random number generator, so that a square always looks the same. */
function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(size, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  draw(canvas.getContext('2d'), size);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

const softDot = () => canvasTexture(64, (c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,225,170,.75)');
  g.addColorStop(0.5, 'rgba(255,170,80,.16)');
  g.addColorStop(1, 'rgba(255,150,60,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
});

const paving = () => {
  const roll = dice(7);
  const texture = canvasTexture(512, (c, s) => {
    c.fillStyle = '#6d4334';
    c.fillRect(0, 0, s, s);
    const w = 32;
    for (let y = -1; y < 17; y++) for (let x = -1; x < 17; x++) {
      // Herringbone: pairs of bricks that turn at every step.
      const across = ((x - y) % 4 + 4) % 4;
      if (across > 1) continue;
      c.fillStyle = `hsl(${12 + roll() * 9} ${30 + roll() * 14}% ${32 + roll() * 11}%)`;
      if (across === 0) c.fillRect(x * w + 1, y * w + 1, w * 2 - 2, w - 2);
      else c.fillRect(x * w + w + 1, y * w - w + 1, w - 2, w * 2 - 2);
    }
  });
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
};

export class Square {
  constructor(canvas, { still = false } = {}) {
    this.canvas = canvas;
    this.still = still;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // Nothing that casts a shadow moves.
    this.scene = new T.Scene();
    this.scene.fog = new T.Fog('#000', 40, 190);
    this.camera = new T.PerspectiveCamera(42, 1, 0.1, 600);
    this.controls = new T.OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true, dampingFactor: 0.06, maxPolarAngle: 1.49, minDistance: 5, enablePan: false,
      autoRotate: !still, autoRotateSpeed: 0.35,
    });
    this.controls.addEventListener('start', () => { this.flight = null; this.controls.autoRotate = false; });

    this.dot = softDot();
    this.ground = new T.Mesh(new T.CircleGeometry(480, 96), new T.MeshStandardMaterial({ map: paving(), roughness: 0.95 }));
    this.ground.material.map.repeat.set(188, 188);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.hemisphere = new T.HemisphereLight();
    this.sun = new T.DirectionalLight();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.hemisphere, this.sun, this.sun.target);

    this.#sky();
    this.#himalaya();
    this.city = new T.Group();
    this.scene.add(this.city);
    this.marker = new T.Mesh(new T.RingGeometry(0.965, 1, 4, 1), new T.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.95, side: T.DoubleSide }));
    this.marker.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.clock = 0;
    this.setTime('dusk');
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  #sky() {
    this.skyColours = { top: { value: new T.Color() }, low: { value: new T.Color() } };
    const sky = new T.Mesh(new T.SphereGeometry(500, 32, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: this.skyColours,
      vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 top, low; varying vec3 p;
        void main(){ float h=clamp(normalize(p).y*1.9,0.,1.); gl_FragColor=vec4(mix(low,top,pow(h,.55)),1.);
        #include <colorspace_fragment>
        }`,
    }));
    this.scene.add(sky);

    const roll = dice(26), places = [];
    for (let i = 0; i < 1100; i++) {
      const a = roll() * Math.PI * 2, y = 0.09 + roll() * 0.9, r = Math.sqrt(1 - Math.min(1, y * y));
      places.push(Math.cos(a) * r * 450, y * 450, Math.sin(a) * r * 450);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(places), 3));
    this.stars = new T.Points(geometry, new T.PointsMaterial({ color: '#dfe7ff', size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.scene.add(this.stars);

  }

  /**
   * The Himalaya: a real photograph of the Dhaulagiri range, given real depth.
   * It is wrapped around a finely divided wall, and every point of that wall is pulled
   * towards the town by a relief map, so near ridges slide past far ones as you move.
   */
  #himalaya() {
    const loader = new T.TextureLoader();
    const load = file => {
      const texture = loader.load(new URL(`../photo/${file}`, import.meta.url).href);
      texture.wrapS = T.MirroredRepeatWrapping; // Every other quarter of the circle is a mirror image.
      texture.anisotropy = 8;
      return texture;
    };
    const photo = load('himalaya.jpg');
    photo.colorSpace = T.SRGBColorSpace;
    this.peaks = {
      photo: { value: photo }, relief: { value: load('relief.webp') },
      tint: { value: new T.Color() }, gleam: { value: new T.Color() }, haze: this.skyColours.low,
    };
    const wall = new T.Mesh(new T.PlaneGeometry(1, 1, 1600, 96), new T.ShaderMaterial({
      side: T.DoubleSide, transparent: true, uniforms: this.peaks,
      vertexShader: `
        uniform sampler2D relief; varying vec2 at;
        const float FAR = 340., DEEP = 150., TALL = 80.5, EYE = 8.;
        void main(){
          at = vec2(uv.x * 4., uv.y);
          float r = FAR - texture2D(relief, at).r * DEEP;
          float a = (at.x - .56 - 1.) * 1.5707963;         // Dhaulagiri stands behind the pillar.
          float h = uv.y * TALL - 9.;
          // Nearer slopes shrink in step, so that everything keeps its place in the picture.
          vec3 p = vec3(cos(a) * r, EYE + (h - EYE) * r / FAR, sin(a) * r);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D photo, relief; uniform vec3 tint, gleam, haze; varying vec2 at;
        void main(){
          vec4 map = texture2D(relief, at);
          float mask = smoothstep(.3, .7, map.g);
          if (mask < .02) discard;
          vec3 c = texture2D(photo, at).rgb;
          float sunlit = smoothstep(.04, .5, c.r);
          c = pow(c, vec3(.86)) * tint + gleam * sunlit * c.r;
          float mist = 1. - smoothstep(.04, .42, at.y);
          gl_FragColor = vec4(mix(c, haze, .1 + .82 * mist), mask);
          #include <colorspace_fragment>
        }`,
    }));
    wall.frustumCulled = false;
    this.scene.add(wall);
  }

  setTime(name) {
    const t = TIMES[name];
    this.time = name;
    this.skyColours.top.value.set(t.top);
    this.skyColours.low.value.set(t.low);
    this.peaks.tint.value.setRGB(...t.photo);
    this.peaks.gleam.value.setRGB(...t.gleam);
    this.scene.fog.color.set(t.low);
    this.hemisphere.color.set(t.sky);
    this.hemisphere.groundColor.set(t.earth);
    this.hemisphere.intensity = t.fill;
    this.sun.color.set(t.sun);
    this.sun.intensity = t.power;
    this.stars.material.opacity = t.stars;
    this.stars.visible = t.stars > 0;
    this.#applyGlow();
  }

  #applyGlow() {
    const t = TIMES[this.time], reach = (this.radius ?? 20) / 24;
    this.sun.position.set(...t.from).multiplyScalar(reach);
    if (this.glowMesh) this.glowMesh.material.color.setScalar(t.glow);
    if (this.lampPoints) this.lampPoints.material.opacity = Math.min(1, t.lamps * 0.85);
    for (const light of this.lights ?? []) light.intensity = this.time === 'morning' ? 0 : 26 * t.lamps;
    if (this.flagUniforms) this.flagUniforms.light.value.set(t.sun).lerp(new T.Color('#fff'), 0.45).multiplyScalar(this.time === 'night' ? 0.42 : 0.95);
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Pulls the old town down and builds a new one. */
  build(plan, avatarUrl) {
    this.city.traverse(o => { o.geometry?.dispose(); if (o.material && o.material.map !== this.dot) o.material.map?.dispose(); o.material?.dispose?.(); });
    this.city.clear();
    this.marker.visible = false;
    this.selected = null;
    const roll = dice(plan.temples.length * 97 + 11);
    const solid = new Mason(), glow = new Mason(), lamps = [];
    this.temples = plan.temples.map(t => ({ ...t, ...buildTemple(solid, glow, lamps, t) }));
    buildPillar(solid);
    buildHouses(solid, glow, plan.radius, roll);
    this.radius = plan.radius;

    const town = new T.Mesh(solid.mesh(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04 }));
    town.castShadow = town.receiveShadow = true;
    this.glowMesh = new T.Mesh(glow.mesh(), new T.MeshBasicMaterial({ vertexColors: true }));
    this.city.add(town, this.glowMesh);

    const flames = new T.BufferGeometry();
    flames.setAttribute('position', new T.BufferAttribute(new Float32Array(lamps), 3));
    this.lampPoints = new T.Points(flames, new T.PointsMaterial({ map: this.dot, color: '#ffcf87', size: 1.05, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    this.city.add(this.lampPoints);

    this.lights = this.temples.slice(0, 5).map(t => {
      const light = new T.PointLight('#ff9b45', 0, 13, 1.7);
      light.position.set(t.x, t.floor + 1.3, t.z + t.reach * 0.75);
      this.city.add(light);
      return light;
    });

    // Invisible boxes are far cheaper to click on than the real walls.
    this.targets = this.temples.map((t, i) => {
      const hit = new T.Mesh(new T.CylinderGeometry(t.reach * 0.8, t.reach * 0.8, t.height, 4), new T.MeshBasicMaterial());
      hit.position.set(t.x, t.height / 2, t.z);
      hit.visible = false;
      hit.userData.index = i;
      hit.updateMatrixWorld();
      this.city.add(hit);
      return hit;
    });

    this.#portrait(avatarUrl);
    this.#prayerFlags(roll);
    this.#pigeons(roll);

    const s = plan.radius + 12, shadow = this.sun.shadow.camera;
    Object.assign(shadow, { left: -s, right: s, top: s, bottom: -s, near: 1, far: s * 5 });
    shadow.updateProjectionMatrix();
    this.scene.fog.near = plan.radius * 2.4;
    this.scene.fog.far = plan.radius * 2.4 + 150;
    this.controls.maxDistance = plan.radius * 2.1;
    this.#applyGlow();
    this.overview(true);
  }

  #portrait(url) {
    const rim = new T.Mesh(new T.TorusGeometry(1.02, 0.13, 12, 48), new T.MeshStandardMaterial({ color: '#f0b440', roughness: 0.32, metalness: 0.75, emissive: '#6b3d06' }));
    rim.position.y = 7.55;
    this.city.add(rim);
    const face = new T.Mesh(new T.CircleGeometry(0.98, 48), new T.MeshBasicMaterial({ color: '#8a5a2a', side: T.DoubleSide }));
    face.position.y = 7.55;
    this.city.add(face);
    this.medallion = [rim, face];
    if (!url) return;
    new T.TextureLoader().setCrossOrigin('anonymous').load(url, texture => {
      texture.colorSpace = T.SRGBColorSpace;
      face.material.map = texture;
      face.material.color.set('#fff');
      face.material.needsUpdate = true;
    });
  }

  #prayerFlags(roll) {
    const position = [], colour = [], pin = [];
    const top = new T.Vector3(0, 8.6, 0);
    const ropes = 9;
    for (let r = 0; r < ropes; r++) {
      const angle = (r / ropes) * Math.PI * 2 + 0.2 + roll() * 0.2, far = this.radius + 5.4;
      const end = new T.Vector3(Math.cos(angle) * far, 5.2 + roll() * 1.5, Math.sin(angle) * far);
      const count = Math.round(top.distanceTo(end) / 0.62), dir = end.clone().sub(top).setY(0).normalize();
      const along = t => {
        const p = top.clone().lerp(end, t);
        p.y -= Math.sin(Math.PI * t) * (1.2 + far * 0.035);
        return p;
      };
      for (let i = 0; i < count; i++) {
        const p = along((i + 0.5) / count), w = 0.21, h = 0.4, c = new T.Color(FLAGS[i % 5]);
        const a = p.clone().addScaledVector(dir, -w), b = p.clone().addScaledVector(dir, w);
        for (const [q, down] of [[a, 0], [a, 1], [b, 1], [a, 0], [b, 1], [b, 0]]) {
          position.push(q.x, q.y - down * h, q.z);
          colour.push(c.r, c.g, c.b);
          pin.push(down, i * 0.7 + r * 2);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(position), 3));
    g.setAttribute('tint', new T.BufferAttribute(new Float32Array(colour), 3));
    g.setAttribute('pin', new T.BufferAttribute(new Float32Array(pin), 2));
    this.flagUniforms = { time: { value: 0 }, light: { value: new T.Color('#fff') } };
    this.city.add(new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: this.flagUniforms,
      vertexShader: `attribute vec3 tint; attribute vec2 pin; uniform float time; varying vec3 c; varying float s;
        void main(){ vec3 p=position; float w=sin(time*2.6+pin.y)+.5*sin(time*4.3+pin.y*1.7);
        p.x+=w*.11*pin.x; p.z+=cos(time*2.1+pin.y)*.12*pin.x; s=.86+.14*w*pin.x; c=tint;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 light; varying vec3 c; varying float s; void main(){ gl_FragColor=vec4(c*light*s,1.);
        #include <colorspace_fragment>
        }`,
    })));
  }

  #pigeons(roll) {
    const COUNT = 46, g = new T.BufferGeometry();
    // Two wings and a body. The first number of `wing` says how far a corner flaps.
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([
      0, 0, 0.12, 0.34, 0, -0.04, 0, 0, -0.1, 0, 0, 0.12, 0, 0, -0.1, -0.34, 0, -0.04, 0, 0.02, 0.24, 0.05, 0, -0.2, -0.05, 0, -0.2,
    ]), 3));
    this.birds = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: '#55566a', side: T.DoubleSide }), COUNT);
    this.birds.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.birds.frustumCulled = false;
    this.flock = Array.from({ length: COUNT }, () => ({ lag: roll() * 1.1, out: (roll() - 0.5) * 4, up: (roll() - 0.5) * 2.4, flap: roll() * 9 }));
    this.scare = 0;
    this.city.add(this.birds);
    this.#moveBirds(0);
  }

  #moveBirds(dt) {
    this.scare = Math.max(0, this.scare - dt * 0.35);
    const o = new T.Object3D(), t = this.clock, wide = this.radius * 0.62;
    const spot = (b, time) => {
      const a = time * 0.34 - b.lag * 0.45, burst = 1 + this.scare * 0.5;
      return new T.Vector3(
        Math.cos(a) * (wide + b.out * burst) + Math.sin(a * 2.3) * 3,
        9.5 + b.up * burst + Math.sin(a * 1.7) * 2.2 + this.scare * 3,
        Math.sin(a) * (wide * 0.8 + b.out * burst));
    };
    this.flock.forEach((b, i) => {
      o.position.copy(spot(b, t));
      o.lookAt(spot(b, t + 0.1));
      // Folding the wings by squeezing the width reads as flapping at this size.
      const flap = 0.62 + 0.38 * Math.sin(t * (11 + this.scare * 9) + b.flap);
      o.scale.set(1.25 * flap, 1.25, 1.25);
      o.updateMatrix();
      this.birds.setMatrixAt(i, o.matrix);
    });
    this.birds.instanceMatrix.needsUpdate = true;
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 60 : 42;
    this.camera.updateProjectionMatrix();
  }

  #flyTo(position, target, seconds) {
    if (this.still) seconds = 0;
    if (!seconds) {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.flight = null;
      return;
    }
    this.flight = { from: this.camera.position.clone(), look: this.controls.target.clone(), position, target, t: 0, seconds };
  }

  overview(arriving = false) {
    this.marker.visible = false;
    this.selected = null;
    const r = this.radius;
    const end = new T.Vector3(r * 0.2, 6 + r * 0.17, r + 7), look = new T.Vector3(0, 5.6 + r * 0.03, 0);
    if (arriving && !this.still) {
      this.camera.position.set(-r * 1.1, 9 + r * 0.6, r * 1.7);
      this.controls.target.set(0, 5, 0);
    }
    this.#flyTo(end, look, arriving ? 4.2 : 1.6);
    this.controls.autoRotate = !this.still;
  }

  visit(index) {
    const t = this.temples[index];
    this.selected = index;
    this.controls.autoRotate = false;
    this.marker.visible = true;
    this.marker.position.set(t.x, 0.06, t.z);
    this.marker.scale.setScalar(t.reach * 1.34);
    const away = 3.5 + t.height * 1.3 + t.reach;
    // Look from near the front, but step aside when another temple is in the way.
    const blocked = angle => this.temples.reduce((sum, o) => {
      if (o === t) return sum;
      const dx = o.x - t.x, dz = o.z - t.z, along = dx * Math.sin(angle) + dz * Math.cos(angle);
      const aside = Math.abs(dx * Math.cos(angle) - dz * Math.sin(angle));
      return along > 0 && along < away + o.reach ? sum + Math.max(0, o.reach + 1.6 - aside) * o.height : sum;
    }, 0);
    let best = 0.42, least = Infinity;
    for (let i = -7; i <= 7; i++) {
      const angle = i * 0.17, cost = blocked(angle) + Math.abs(Math.abs(angle) - 0.42) * 4;
      if (cost < least) [best, least] = [angle, cost];
    }
    this.#flyTo(
      new T.Vector3(t.x + Math.sin(best) * away, t.height * 0.72 + 2, t.z + Math.cos(best) * away),
      new T.Vector3(t.x, t.height * 0.5, t.z), 1.5);
    this.scare = 1;
  }

  pick(x, y) {
    const box = this.canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera);
    const hits = (this.targets ?? []).flatMap(m => { m.visible = true; const h = ray.intersectObject(m); m.visible = false; return h; });
    return hits.sort((a, b) => a.distance - b.distance)[0]?.object.userData.index ?? null;
  }

  frame(dt) {
    dt = Math.min(dt, 0.1);
    if (!this.still) this.clock += dt;
    if (this.flight) {
      const f = this.flight;
      f.t = Math.min(1, f.t + dt / f.seconds);
      const e = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
      this.camera.position.lerpVectors(f.from, f.position, e);
      this.controls.target.lerpVectors(f.look, f.target, e);
      if (f.t === 1) this.flight = null;
    }
    this.controls.update(dt);
    if (this.flagUniforms) this.flagUniforms.time.value = this.clock;
    if (this.birds && !this.still) this.#moveBirds(dt);
    if (this.medallion) for (const m of this.medallion) m.rotation.y = Math.atan2(this.camera.position.x, this.camera.position.z);
    if (this.lampPoints) this.lampPoints.material.size = 1.05 + Math.sin(this.clock * 9) * 0.04 + Math.sin(this.clock * 23) * 0.03;
    this.renderer.render(this.scene, this.camera);
  }

  /** Renders a postcard-sized picture and hands it to `use` as a canvas. */
  photograph(width, height, use) {
    const { aspect, fov } = this.camera, ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    Object.assign(this.camera, { aspect: width / height, fov: 42 });
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const result = use(this.canvas);
    Object.assign(this.camera, { aspect, fov });
    this.renderer.setPixelRatio(ratio);
    this.resize();
    return result;
  }
}
