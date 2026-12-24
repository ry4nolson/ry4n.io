/* everything that only shows up when you play a show. a wall of amps, lasers, fog, flames and a crowd.
   plus the glow, which is on any time the lights are down. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ORANGE } from "./room";
import { weld } from "./weld";

const COLUMNS = 7;
const JETS = 4;
const LASERS = 12;

/** the amp, over and over. one draw per material no matter how many there are */
class Stacks {
  readonly group = new THREE.Group();
  private parts: THREE.InstancedMesh[] = [];
  private spot = new THREE.Object3D();

  constructor(amp: THREE.Group, small: boolean) {
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    amp.updateMatrixWorld(true);
    const home = amp.matrixWorld.clone().invert();
    amp.traverse((x) => {
      const m = x as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (!m.isMesh) return;
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      geo.applyMatrix4(home.clone().multiply(m.matrixWorld));
      byMat.set(m.material, [...(byMat.get(m.material) ?? []), geo]);
    });
    for (const [mat, geos] of byMat) {
      const all = mergeGeometries(geos);
      // they're way in the back, so a phone can skip the fine print
      const mesh = new THREE.InstancedMesh(weld(all, small ? 0.3 : 0), mat, COLUMNS * 2);
      all.dispose();
      geos.forEach((g) => g.dispose());
      mesh.frustumCulled = false;
      this.parts.push(mesh);
      this.group.add(mesh);
    }
  }

  /** they come down from the ceiling. on is 0 to 1 */
  set(on: number, floor: number, size: number, middle: number, place: (s: number, y: number, to: THREE.Object3D) => void) {
    const { spot } = this;
    for (let i = 0; i < COLUMNS * 2; i++) {
      const col = (i % COLUMNS) - (COLUMNS - 1) / 2;
      const up = i < COLUMNS ? 0 : 1;
      // the outside ones land last
      const late = THREE.MathUtils.clamp(on * 1.7 - Math.abs(col) * 0.12 - up * 0.3, 0, 1);
      place(middle + col * 26 * size, floor + up * 33.4 * size + Math.pow(1 - late, 2) * 62, spot);
      spot.scale.setScalar(size);
      spot.updateMatrix();
      this.parts.forEach((p) => p.setMatrixAt(i, spot.matrix));
    }
    this.parts.forEach((p) => (p.instanceMatrix.needsUpdate = true));
  }
}

const NOISE = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;

/** quads that know which one they are. position.xy is the corner, aI is the number */
function quads(n: number) {
  const pos: number[] = [];
  const which: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    pos.push(-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0);
    which.push(i, i, i, i);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aI", new THREE.Float32BufferAttribute(which, 1));
  geo.setIndex(index);
  return geo;
}

const glowing = (uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) =>
  new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms, vertexShader, fragmentShader });

/** people, from behind. four of them, drawn once */
function people() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = g.strokeStyle = "#fff";
  g.lineCap = g.lineJoin = "round";
  const line = (w: number, ...p: number[]) => {
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };
  const horns = (x: number, y: number) => {
    g.beginPath();
    g.arc(x, y, 11, 0, 7);
    g.fill();
    line(6, x - 8, y - 4, x - 10, y - 25);
    line(6, x + 8, y - 4, x + 11, y - 23);
  };
  for (let i = 0; i < 4; i++) {
    g.save();
    g.beginPath();
    g.rect(i * 256, 0, 256, 256);
    g.clip();
    g.translate(i * 256 + 128, 0);
    g.beginPath();
    g.ellipse(0, 132, 25, 31, 0, 0, 7);
    g.fill();
    if (i === 1) { // long hair
      g.beginPath();
      g.ellipse(0, 152, 33, 46, 0, 0, 7);
      g.fill();
    }
    if (i === 2) { // a hat
      g.beginPath();
      g.ellipse(0, 114, 40, 8, 0, 0, 7);
      g.fill();
      g.fillRect(-23, 90, 46, 26);
    }
    line(26, 0, 150, 0, 190);
    g.beginPath();
    g.roundRect(-62, 178, 124, 110, 34);
    g.fill();
    if (i === 0) {
      line(19, 52, 200, 80, 130, 66, 62);
      horns(66, 48);
    }
    if (i === 1) {
      line(18, -52, 200, -84, 140, -70, 76);
      line(18, 52, 200, 84, 136, 74, 70);
      horns(-70, 62);
      horns(74, 56);
    }
    if (i === 3) {
      line(19, -52, 200, -82, 134, -58, 66);
      g.beginPath();
      g.arc(-57, 54, 15, 0, 7);
      g.fill();
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  return t;
}

export class Gig {
  /** on the stage, turns with it */
  readonly group = new THREE.Group();
  /** in front of your face */
  readonly crowd: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private stacks: Stacks;
  private lasers: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private flames: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private fog: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private folks = people();

  constructor(amp: THREE.Group, small: boolean) {
    this.stacks = new Stacks(amp, small);

    this.lasers = new THREE.Mesh(
      quads(LASERS),
      glowing(
        { uTime: { value: 0 }, uPower: { value: 0 }, uAt: { value: new THREE.Vector3() }, uWide: { value: 16 }, uSpread: { value: 1 }, uColor: { value: new THREE.Color(ORANGE) } },
        `attribute float aI; uniform float uTime, uWide, uSpread; uniform vec3 uAt; varying vec2 vP; varying float vI;
        void main(){
          float half_ = ${LASERS / 2}.0; float side = aI < half_ ? -1.0 : 1.0; float k = mod(aI, half_) / (half_ - 1.0) - 0.5;
          vec3 from = uAt + vec3(side * uWide, 0.0, 0.0);
          float a = side * (0.5 + sin(uTime * 0.9) * 0.35) + k * uSpread * (1.0 + 0.5 * sin(uTime * 1.7));
          vec3 dir = normalize(vec3(-sin(a), -cos(a), 0.45 + 0.35 * sin(uTime * 1.1 + side)));
          vec3 p = from + dir * position.y * 74.0;
          vec4 e = modelViewMatrix * vec4(p, 1.0); vec3 d = normalize(mat3(modelViewMatrix) * dir);
          e.xyz += normalize(cross(d, normalize(e.xyz))) * position.x * 0.34;
          vP = position.xy; vI = aI; gl_Position = projectionMatrix * e; }`,
        `uniform float uPower; uniform vec3 uColor; varying vec2 vP; varying float vI;
        void main(){ float x = abs(vP.x); float core = smoothstep(0.32, 0.0, x); float halo = pow(1.0 - x, 3.0);
          vec3 c = mix(uColor, vec3(1.0, 0.86, 0.62), mod(vI, 3.0) < 1.0 ? 0.55 : 0.0);
          gl_FragColor = vec4(mix(c, vec3(1.0), core * 0.6), (core * 0.8 + halo * 0.35) * uPower * (1.0 - vP.y * 0.6)); }`
      )
    );

    this.flames = new THREE.Mesh(
      quads(JETS),
      glowing(
        { uTime: { value: 0 }, uPower: { value: 0 }, uAt: { value: new THREE.Vector3() }, uWide: { value: 8 } },
        `attribute float aI; uniform float uPower, uWide; uniform vec3 uAt; varying vec2 vP; varying float vI;
        void main(){ float s = aI - 1.5; vec3 p = uAt + vec3(s * uWide + position.x * 6.5, position.y * (6.0 + 25.0 * uPower), 0.0);
          vP = position.xy; vI = aI; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        `uniform float uTime, uPower; varying vec2 vP; varying float vI; ${NOISE}
        void main(){ vec2 q = vec2(vP.x * 1.6 + vI * 7.0, vP.y * 3.2 - uTime * 5.5);
          float n = noise(q) * 0.6 + noise(q * 2.3 + 4.0) * 0.4;
          float w = mix(0.28, 1.0, smoothstep(0.0, 0.4, vP.y)) * (1.0 - vP.y * 0.6);
          float body = 1.0 - smoothstep(0.0, w, abs(vP.x + (n - 0.5) * vP.y * 0.9));
          float f = clamp(body * 1.5 - (1.0 - n) * (0.3 + vP.y * 1.25), 0.0, 1.0) * smoothstep(0.0, 0.03, vP.y);
          vec3 c = mix(vec3(0.95, 0.16, 0.0), vec3(1.0, 0.62, 0.1), smoothstep(0.1, 0.5, f)); c = mix(c, vec3(1.0, 0.95, 0.75), smoothstep(0.72, 1.0, f) * 0.8);
          f *= min(1.0, uPower * 3.0) * smoothstep(1.0, 0.7, vP.y); gl_FragColor = vec4(c * f, f * 0.85); }`
      )
    );
    // fire hides what's behind it. pure glow goes white
    Object.assign(this.flames.material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

    this.fog = new THREE.Mesh(
      quads(small ? 1 : 2),
      glowing(
        { uTime: { value: 0 }, uPower: { value: 0 }, uAt: { value: new THREE.Vector3() } },
        `attribute float aI; uniform vec3 uAt; varying vec2 vP; varying vec2 vQ;
        void main(){ vec3 p = uAt + vec3(position.x * 75.0, position.y * 15.0 - 1.0, aI * 15.0); vP = position.xy; vQ = p.xy * 0.13 + aI * 9.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        `uniform float uTime, uPower; varying vec2 vP; varying vec2 vQ; ${NOISE}
        void main(){ float n = noise(vQ + vec2(uTime * 0.25, -uTime * 0.05)) * 0.6 + noise(vQ * 2.4 - vec2(uTime * 0.3, 0.0)) * 0.4;
          float a = smoothstep(0.25, 0.85, n) * smoothstep(1.0, 0.1, vP.y) * smoothstep(0.0, 0.12, vP.y) * smoothstep(1.0, 0.45, abs(vP.x));
          gl_FragColor = vec4(vec3(1.0, 0.52, 0.26), a * uPower); }`
      )
    );

    const rows = 3;
    const across = 34;
    this.crowd = new THREE.Mesh(
      quads(rows * across),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: false,
        uniforms: { uMap: { value: this.folks }, uBeat: { value: 0 }, uHype: { value: 0 }, uLit: { value: 0 } },
        vertexShader: `attribute float aI; uniform float uBeat, uHype; varying vec2 vUv; varying float vRow, vUp;
          void main(){ float row = floor(aI / ${across}.0); float k = mod(aI, ${across}.0); float r = fract(sin(aI * 91.7) * 4375.5); float r2 = fract(r * 57.3);
            float size = 2.3 + row * 0.55 + r2 * 0.4;
            float hop = abs(sin(3.14159 * (uBeat + r * 0.16))) * uHype * (0.35 + r * 0.6);
            vec2 p = vec2((k - ${(across - 1) / 2}) * 2.15 + (r - 0.5) * 1.3 + row * 0.9, -1.2 - row * 1.35 + hop);
            float lean = sin(uBeat * 1.5708 + r * 2.0) * 0.12 * uHype;
            vec2 c = vec2(position.x * size, position.y * size * 2.0); c.x += c.y * lean;
            float v = floor(r2 * 3.999); vUv = vec2((v + position.x * 0.5 * (r > 0.5 ? 1.0 : -1.0) + 0.5) / 4.0, position.y); vRow = row; vUp = position.y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p + c, 0.0, 1.0); }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uLit; varying vec2 vUv; varying float vRow, vUp;
          void main(){ float a = texture2D(uMap, vUv).a; if (a < 0.02) discard;
            // the light's in front of them, so just the edges catch it
            float edge = 1.0 - smoothstep(0.5, 1.0, texture2D(uMap, vUv + vec2(0.0, 0.035)).a);
            vec3 c = mix(vec3(0.13, 0.06, 0.035), vec3(0.03, 0.02, 0.016), vRow * 0.5) + vec3(1.0, 0.4, 0.1) * edge * vUp * (0.25 + uLit * 0.75) * (1.0 - vRow * 0.22);
            gl_FragColor = vec4(c, a); }`,
      })
    );
    this.crowd.renderOrder = 20;
    for (const m of [this.lasers, this.flames, this.fog, this.crowd]) m.frustumCulled = false;
    this.group.add(this.stacks.group, this.fog, this.flames, this.lasers);
    this.group.visible = this.crowd.visible = false;
  }

  /** hand the gpu the big stuff before anybody needs it */
  warm(renderer: THREE.WebGLRenderer) {
    renderer.initTexture(this.folks);
  }

  /** the reflection skips the see-through stuff. nobody'll miss it */
  air(on: boolean) {
    this.lasers.visible = this.fog.visible = on;
  }

  update(o: {
    on: number; time: number; beat: number; thump: number; fire: number; lights: boolean; calm: boolean; energy: number; floor: number; middle: number; wide: number; size: number;
    place: (s: number, y: number, to: THREE.Object3D) => void;
  }) {
    this.group.visible = this.crowd.visible = o.on > 0.01;
    if (!this.group.visible) return;
    this.stacks.set(o.on, o.floor, o.size, o.middle, o.place);
    const l = this.lasers.material.uniforms;
    l.uTime.value = o.time;
    l.uPower.value = o.lights ? Math.max(0, o.on - 0.4) * (0.55 + o.thump * 0.9) * (o.calm ? 0.35 : 1) : 0;
    l.uAt.value.set(o.middle, 30, -13);
    l.uWide.value = o.wide * 0.5;
    l.uSpread.value = 0.85 + o.energy * 0.5;
    const f = this.flames.material.uniforms;
    f.uTime.value = o.time;
    f.uPower.value = o.fire;
    f.uAt.value.set(o.middle, o.floor, -6);
    f.uWide.value = o.wide * 0.29;
    this.flames.visible = o.fire > 0.01;
    const s = this.fog.material.uniforms;
    s.uTime.value = o.time;
    s.uPower.value = o.on * (0.3 + o.thump * 0.12);
    s.uAt.value.set(o.middle, o.floor, -7);
    const c = this.crowd.material.uniforms;
    c.uBeat.value = o.beat;
    c.uHype.value = o.lights ? (0.5 + o.energy * 0.6) * (o.calm ? 0.35 : 1) : 0;
    c.uLit.value = Math.min(1, o.thump * 0.7 + o.fire);
  }

  /** they stay at the bottom of the screen wherever you're looking from */
  seat(camera: THREE.PerspectiveCamera, on: number) {
    const away = 34;
    const down = away * Math.tan((camera.fov * Math.PI) / 360);
    this.crowd.position.set(0, -down - (1 - on) * 9, -away).applyQuaternion(camera.quaternion).add(camera.position);
    this.crowd.quaternion.copy(camera.quaternion);
  }

  dispose() {
    this.folks.dispose();
    // the amp's materials belong to the amp
    this.stacks.group.children.forEach((m) => {
      (m as THREE.InstancedMesh).geometry.dispose();
      (m as THREE.InstancedMesh).dispose();
    });
    for (const m of [this.lasers, this.flames, this.fog, this.crowd]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}

/* ---------- the glow ---------- */

const FULL = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/** takes the finished picture, keeps the bright parts, blurs them, and adds them back on top */
export class Glow {
  private shot: THREE.FramebufferTexture | null = null;
  private targets: THREE.WebGLRenderTarget[] = [];
  private size = new THREE.Vector2();
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private keep = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uMap: { value: null }, uPx: { value: new THREE.Vector2() } }, vertexShader: FULL,
    fragmentShader: `uniform sampler2D uMap; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = (texture2D(uMap, vUv + uPx).rgb + texture2D(uMap, vUv - uPx).rgb + texture2D(uMap, vUv + vec2(uPx.x, -uPx.y)).rgb + texture2D(uMap, vUv + vec2(-uPx.x, uPx.y)).rgb) * 0.25;
        float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.8, 1.05, l), 1.0); }`,
  });
  private blur = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uMap: { value: null }, uStep: { value: new THREE.Vector2() } }, vertexShader: FULL,
    fragmentShader: `uniform sampler2D uMap; uniform vec2 uStep; varying vec2 vUv;
      void main(){ vec3 c = texture2D(uMap, vUv).rgb * 0.227;
        c += (texture2D(uMap, vUv + uStep * 1.385).rgb + texture2D(uMap, vUv - uStep * 1.385).rgb) * 0.316;
        c += (texture2D(uMap, vUv + uStep * 3.231).rgb + texture2D(uMap, vUv - uStep * 3.231).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.0); }`,
  });
  private add = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uNear: { value: null }, uFar: { value: null }, uPower: { value: 0 } }, vertexShader: FULL,
    fragmentShader: "uniform sampler2D uNear, uFar; uniform float uPower; varying vec2 vUv; void main(){ gl_FragColor = vec4((texture2D(uNear, vUv).rgb * 0.55 + texture2D(uFar, vUv).rgb * 0.8) * uPower, 0.0); }",
  });

  constructor() {
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.keep);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private fit(renderer: THREE.WebGLRenderer) {
    const now = renderer.getDrawingBufferSize(new THREE.Vector2());
    if (this.shot && now.equals(this.size)) return false;
    this.free();
    this.size.copy(now);
    this.shot = new THREE.FramebufferTexture(now.x, now.y);
    this.shot.minFilter = this.shot.magFilter = THREE.LinearFilter;
    const make = (d: number) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(now.x / d)), Math.max(2, Math.round(now.y / d)), { depthBuffer: false });
    // sized off the screen, not the pixels, so it looks the same on every phone
    const d = Math.max(4, Math.round(now.y / 240));
    this.targets = [make(d), make(d), make(d * 3), make(d * 3)];
    return true;
  }

  private pass(renderer: THREE.WebGLRenderer, mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    renderer.setRenderTarget(to);
    renderer.render(this.scene, this.camera);
  }

  private soften(renderer: THREE.WebGLRenderer, from: THREE.WebGLRenderTarget, a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget) {
    const u = this.blur.uniforms;
    u.uMap.value = from.texture;
    u.uStep.value.set(1 / a.width, 0);
    this.pass(renderer, this.blur, b);
    u.uMap.value = b.texture;
    u.uStep.value.set(0, 1 / a.height);
    this.pass(renderer, this.blur, a);
  }

  /** fresh is whether to look at the picture again. a blur can be a frame old and nobody knows */
  render(renderer: THREE.WebGLRenderer, power: number, fresh = true) {
    if (this.fit(renderer) || fresh) this.look(renderer);
    this.add.uniforms.uPower.value = power;
    this.pass(renderer, this.add, null);
  }

  private look(renderer: THREE.WebGLRenderer) {
    renderer.copyFramebufferToTexture(this.shot!);
    const [a, b, c, d] = this.targets;
    this.keep.uniforms.uMap.value = this.shot;
    this.keep.uniforms.uPx.value.set(0.25 / a.width, 0.25 / a.height);
    this.pass(renderer, this.keep, a);
    this.soften(renderer, a, a, b);
    this.soften(renderer, a, c, d);
    this.soften(renderer, c, c, d);
    this.add.uniforms.uNear.value = a.texture;
    this.add.uniforms.uFar.value = c.texture;
  }

  private free() {
    this.shot?.dispose();
    this.targets.forEach((t) => t.dispose());
  }

  dispose() {
    this.free();
    this.quad.geometry.dispose();
    [this.keep, this.blur, this.add].forEach((m) => m.dispose());
  }
}
