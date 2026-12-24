/* the room the guitars hang in. a curved slatwall with lights on it, a shiny floor, an amp, and whatever
   flies around when you play. scene.ts decides when things move, this draws them. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const ORANGE = "#f26a1b";
const RINGS = 5;
const POOLS = 4;

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

/** one slat: a flat face, a groove at the bottom, and the light catching its lip */
const slat = () =>
  canvas(8, 128, (g) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 8, 128);
    const groove = g.createLinearGradient(0, 108, 0, 128);
    groove.addColorStop(0, "#8a8a8a");
    groove.addColorStop(0.55, "#383838");
    groove.addColorStop(0.8, "#8a8a8a");
    groove.addColorStop(1, "#fff");
    g.fillStyle = groove;
    g.fillRect(0, 108, 8, 20);
    const lip = g.createLinearGradient(0, 0, 0, 108);
    lip.addColorStop(0, "rgba(0,0,0,0)");
    lip.addColorStop(0.9, "rgba(0,0,0,0.14)");
    lip.addColorStop(1, "rgba(0,0,0,0.3)");
    g.fillStyle = lip;
    g.fillRect(0, 0, 8, 108);
  });

/** the pools of light and the ripples, added to a normal material so it still catches shadows */
function lit(mat: THREE.MeshStandardMaterial, uniforms: Record<string, THREE.IUniform>) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoom;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoom = (modelMatrix * vec4(position, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vRoom;
        uniform float uFloor, uFlip, uHouse, uTime;
        uniform vec4 uPools[${POOLS}];
        uniform vec3 uPoolColor[${POOLS}];
        uniform vec4 uRings[${RINGS}];
        uniform vec3 uGlow;`
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        #ifdef WALL
        if ((vRoom.y - uFloor) * uFlip < 0.0) discard;
        #endif`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec2 here = vec2(vRoom.x, uFlip < 0.0 ? 2.0 * uFloor - vRoom.y : vRoom.y);
        vec3 pool = vec3(uHouse);
        for (int i = 0; i < ${POOLS}; i++) {
          vec2 d = (here - uPools[i].xy) / uPools[i].z;
          pool += uPoolColor[i] * uPools[i].w * exp(-dot(d, d));
        }
        diffuseColor.rgb *= pool;`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        for (int i = 0; i < ${RINGS}; i++) {
          float age = uTime - uRings[i].z;
          if (uRings[i].w <= 0.0 || age > 1.8) continue;
          float r = distance(here, uRings[i].xy);
          float edge = (r - age * 34.0) / (1.2 + age * 2.2);
          totalEmissiveRadiance += uGlow * uRings[i].w * exp(-edge * edge) * pow(1.0 - age / 1.8, 2.0);
        }`
      );
  };
}

export class Room {
  readonly group = new THREE.Group();
  readonly wall: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  readonly floor: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  readonly amp: Amp;
  readonly sparks: Sparks;
  private beams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private uniforms = {
    uFloor: { value: -200 },
    uFlip: { value: 1 },
    uHouse: { value: 1 },
    uTime: { value: 0 },
    uPools: { value: Array.from({ length: POOLS }, () => new THREE.Vector4(0, 0, 10, 0)) },
    uPoolColor: { value: Array.from({ length: POOLS }, () => new THREE.Color("#fff")) },
    uRings: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) },
    uGlow: { value: new THREE.Color(ORANGE) },
  };
  private slats: THREE.Texture;
  private ring = 0;

  constructor(small: boolean) {
    this.slats = slat();
    this.slats.wrapS = this.slats.wrapT = THREE.RepeatWrapping;
    this.slats.repeat.set(1, 160 / 3.2);
    const wallMat = new THREE.MeshStandardMaterial({ map: this.slats, roughness: 0.62, side: THREE.BackSide });
    wallMat.defines = { ...wallMat.defines, WALL: "" };
    lit(wallMat, this.uniforms);
    // unit radius, stretched to fit. the arc in front of you is the back of the cylinder
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 160, 96, 1, true, Math.PI - 1.5, 3), wallMat);
    this.wall.receiveShadow = true;

    const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.35, transparent: true, opacity: 0.74 });
    lit(floorMat, this.uniforms);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 160).rotateX(-Math.PI / 2), floorMat);
    this.floor.receiveShadow = true;

    this.amp = new Amp();
    this.sparks = new Sparks(small ? 260 : 520);
    this.group.add(this.wall, this.floor, this.amp.group, this.sparks.points);

    const cone = new THREE.CylinderGeometry(0.6, 9, 62, 28, 1, true).translate(0, -31, 0);
    for (const x of [-1, 0, 1]) {
      const beam = new THREE.Mesh(
        cone,
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          uniforms: { uColor: { value: new THREE.Color(x ? ORANGE : "#ffd9ae") }, uPower: { value: 0 } },
          vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vE; void main(){ vUv=uv; vN=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.0); vE=-p.xyz; gl_Position=projectionMatrix*p; }",
          // brightest looking straight through the middle, gone by the floor
          fragmentShader: "uniform vec3 uColor; uniform float uPower; varying vec2 vUv; varying vec3 vN; varying vec3 vE; void main(){ float f=abs(dot(normalize(vN),normalize(vE))); gl_FragColor=vec4(uColor, pow(f,2.4)*pow(vUv.y,1.6)*uPower); }",
        })
      );
      beam.userData.side = x;
      beam.visible = false;
      this.beams.push(beam);
      this.group.add(beam);
    }

    const n = small ? 50 : 110;
    const seeds = new Float32Array(n * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
    this.dust = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: this.uniforms.uTime, uPower: { value: 0 }, uSize: { value: 1 } },
        vertexShader: "uniform float uTime,uSize; varying float vA; void main(){ vec3 s=position; float t=uTime*(0.012+s.z*0.02); vec3 p=vec3((fract(s.x+t*0.35)-0.5)*80.0,(fract(s.y+t)-0.5)*48.0,mix(-12.0,26.0,s.z)); p.x+=sin(uTime*0.4+s.y*40.0)*1.4; vA=0.35+0.65*sin(uTime*(0.6+s.x)+s.z*30.0); vec4 e=modelViewMatrix*vec4(p,1.0); gl_PointSize=uSize*(2.0+s.x*4.0)*50.0/-e.z; gl_Position=projectionMatrix*e; }",
        fragmentShader: "uniform float uPower; varying float vA; void main(){ float d=length(gl_PointCoord-0.5)*2.0; gl_FragColor=vec4(1.0,0.78,0.5,max(0.0,1.0-d)*max(vA,0.0)*uPower); }",
      })
    );
    this.dust.frustumCulled = false;
    this.group.add(this.dust);
  }

  /** the reflection is upside down, so "below the floor" is above it */
  flip(on: boolean) {
    this.uniforms.uFlip.value = on ? -1 : 1;
  }

  /** a lamp pointed at the wall */
  pool(i: number, x: number, y: number, size: number, power: number, color: string) {
    this.uniforms.uPools.value[i].set(x, y, size, power);
    this.uniforms.uPoolColor.value[i].set(color);
  }

  ripple(x: number, y: number, power: number) {
    this.uniforms.uRings.value[this.ring++ % RINGS].set(x, y, this.uniforms.uTime.value, power);
  }

  update(o: { dt: number; time: number; radius: number; wallZ: number; floor: number; house: number; dark: number; energy: number; show: number; tint: THREE.Color; pixel: number; middle: number }) {
    const u = this.uniforms;
    u.uTime.value = o.time;
    u.uFloor.value = o.floor;
    u.uHouse.value = o.house;
    this.wall.scale.set(o.radius, 1, o.radius);
    this.wall.position.z = o.radius + o.wallZ;
    this.wall.material.color.copy(o.tint);
    this.floor.position.set(0, o.floor, 0);
    this.floor.material.color.copy(o.tint).multiplyScalar(0.8);
    this.floor.visible = o.floor > -45;
    for (const b of this.beams) {
      const side = b.userData.side as number;
      const power = o.dark * (0.3 + o.energy * 0.45) * (side ? 0.8 : 1 - o.show * 0.62);
      b.visible = power > 0.01;
      b.material.uniforms.uPower.value = power;
      b.position.set(o.middle + side * 15, 32, -8);
      b.rotation.z = side * -0.3 + Math.sin(o.time * 0.7 + side * 2) * 0.16;
    }
    this.dust.material.uniforms.uPower.value = 0.12 + o.dark * 0.4;
    this.dust.material.uniforms.uSize.value = o.pixel;
    this.sparks.step(o.dt, o.floor, o.pixel);
  }

  dispose() {
    this.slats.dispose();
    this.amp.dispose();
    this.group.traverse((x) => {
      const m = x as THREE.Mesh;
      m.geometry?.dispose();
      [m.material].flat().forEach((k) => k?.dispose());
    });
  }
}

/* ---------- the hangers, printed in orange ---------- */

let hook: THREE.Mesh | null = null;
/** origin is where the neck goes. z 0 is the wall */
export function makeHook() {
  if (!hook) {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new RoundedBoxGeometry(w, h, d, 2, 0.14).translate(x, y, z);
    const prong = (s: number) => [box(0.62, 0.55, 2.5, s * 1.45, 0, 1.75), box(0.62, 1.15, 0.5, s * 1.45, 0.32, 2.85)];
    const geo = mergeGeometries([box(4.6, 2.6, 0.5, 0, 0.5, 0.25), box(3.5, 0.6, 0.9, 0, 0, 0.7), ...prong(-1), ...prong(1)]);
    hook = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.55 }));
  }
  const m = hook.clone();
  m.castShadow = m.receiveShadow = true;
  return m;
}

/* ---------- the amp ---------- */

class Amp {
  readonly group = new THREE.Group();
  private cones: THREE.Mesh[] = [];
  private jewel: THREE.MeshStandardMaterial;
  private tubes: THREE.MeshStandardMaterial;
  private textures: THREE.Texture[] = [];

  constructor() {
    const mat = (color: string, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
    const tolex = canvas(128, 128, (g) => {
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = i % 2 ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.5)";
        g.fillRect((i * 53.7) % 128, (i * 29.3 + (i % 7) * 11) % 128, 1.6, 1.6);
      }
    });
    tolex.wrapS = tolex.wrapT = THREE.RepeatWrapping;
    tolex.repeat.set(4, 4);
    const cloth = canvas(64, 64, (g) => {
      g.fillStyle = "#15110f";
      g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) {
        g.fillStyle = (x + y) % 16 ? "#3d332c" : "#241d19";
        g.fillRect(x + 1, y + 1, 6, 6);
      }
    });
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    cloth.repeat.set(1.2, 1.2);
    const badge = canvas(256, 96, (g) => {
      g.fillStyle = "#141414";
      g.fillRect(0, 0, 256, 96);
      g.font = "800 78px 'Bricolage Grotesque', sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#fff4ea";
      g.fillText("ry", 62, 46);
      g.fillText("n", 196, 46);
      g.fillStyle = ORANGE;
      g.fillText("4", 134, 46);
    });
    this.textures.push(tolex, cloth, badge);

    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, shadow = false) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return mesh;
    };
    const orange = mat("#f06d1e", 0.7, { map: tolex, bumpMap: tolex, bumpScale: 1.2 });
    const cream = mat("#f3e6d2", 0.5);
    const black = mat("#141210", 0.8);
    const chrome = mat("#d8d8da", 0.22, { metalness: 0.9 });

    // cab on the bottom, head on top. the origin is the middle of the floor under it.
    add(new RoundedBoxGeometry(25, 23, 11, 3, 0.7), orange, 0, 12.1, 0, true);
    add(new RoundedBoxGeometry(22.6, 20.6, 0.5, 2, 0.2), cream, 0, 12.1, 5.4);
    add(new THREE.PlaneGeometry(21.8, 19.8), mat("#fff", 0.95, { map: cloth }), 0, 12.1, 5.7);
    const profile = [[0.02, -0.3], [1.5, -0.25], [1.6, -0.9], [3.9, 0], [4.35, 0.25], [4.6, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    const cone = new THREE.LatheGeometry(profile, 40).rotateX(Math.PI / 2);
    for (const s of [-1, 1]) {
      add(new THREE.TorusGeometry(4.75, 0.2, 10, 44), chrome, s * 5.3, 12.1, 5.8);
      add(new THREE.CircleGeometry(4.75, 40), black, s * 5.3, 12.1, 5.72);
      this.cones.push(add(cone, mat("#4a3d34", 0.85, { side: THREE.DoubleSide }), s * 5.3, 12.1, 6.5));
    }
    add(new RoundedBoxGeometry(23.5, 8.6, 9.5, 3, 0.7), orange, 0, 28.4, 0, true);
    add(new RoundedBoxGeometry(21.4, 6.6, 0.4, 2, 0.2), cream, 0, 28.4, 4.7);
    this.tubes = mat("#2a1206", 0.9, { map: cloth, emissive: new THREE.Color("#ff5a10"), emissiveIntensity: 0 });
    add(new THREE.PlaneGeometry(20.6, 3.3), this.tubes, 0, 29.7, 4.95);
    add(new THREE.PlaneGeometry(5.4, 2), mat("#fff", 0.4, { map: badge }), -6.6, 29.7, 5.02);
    for (let i = 0; i < 6; i++) {
      const x = -7.5 + i * 2.5;
      add(new THREE.CylinderGeometry(0.62, 0.72, 0.8, 18).rotateX(Math.PI / 2), black, x, 26.6, 5.2);
      add(new THREE.BoxGeometry(0.12, 0.6, 0.1), cream, x, 26.8, 5.62).rotation.z = 0.6 - i * 0.35;
    }
    this.jewel = mat("#ff3b10", 0.2, { emissive: new THREE.Color("#ff4a12"), emissiveIntensity: 0.6 });
    add(new THREE.SphereGeometry(0.5, 16, 12), this.jewel, 8.7, 26.6, 5.1);
    add(new RoundedBoxGeometry(7, 0.5, 1.2, 2, 0.2), black, 0, 33.2, 0);
    for (const x of [-1, 1]) for (const [y, z] of [[1.4, 5], [22.9, 5]]) add(new RoundedBoxGeometry(1.8, 1.8, 1.6, 2, 0.5), chrome, x * 11.9, y, z);
  }

  pump(time: number, energy: number, dark: number) {
    const push = energy * (Math.sin(time * 78) * 0.55 + Math.sin(time * 131) * 0.25);
    this.cones.forEach((c) => (c.position.z = 6.5 + push));
    this.jewel.emissiveIntensity = 0.6 + dark * 2 + energy * 2;
    this.tubes.emissiveIntensity = dark * (0.35 + energy * 1.4);
  }

  dispose() {
    this.textures.forEach((t) => t.dispose());
  }
}

/* ---------- sparks ---------- */

class Sparks {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  alive = false;
  private at: Float32Array;
  private life: Float32Array;
  private speed: Float32Array;
  private next = 0;

  constructor(private n: number) {
    this.at = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.speed = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("aLife", new THREE.BufferAttribute(this.life, 1).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        // half glow, half paint, so they show up on the light colors too
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { uSize: { value: 1 } },
        vertexShader: "attribute float aLife; uniform float uSize; varying float vL; void main(){ vL=aLife; vec4 e=modelViewMatrix*vec4(position,1.0); gl_PointSize=aLife>0.0?uSize*(3.0+13.0*aLife)*58.0/-e.z:0.0; gl_Position=projectionMatrix*e; }",
        fragmentShader: "varying float vL; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float core=smoothstep(0.45,0.05,d); float halo=pow(max(0.0,1.0-d),2.0); vec3 c=mix(vec3(0.95,0.22,0.02),vec3(1.0,0.62,0.12),vL); c=mix(c,vec3(1.0,0.95,0.8),core*vL); float a=clamp(core+halo*0.55,0.0,1.0)*min(1.0,vL*2.5); gl_FragColor=vec4(c*a,a*0.55); }",
      })
    );
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  burst(p: THREE.Vector3, count: number, power: number) {
    for (let k = 0; k < count; k++) {
      const i = this.next++ % this.n;
      const a = Math.random() * Math.PI * 2;
      const v = (4 + Math.random() * 16) * power;
      this.at.set([p.x, p.y, p.z], i * 3);
      this.speed.set([Math.cos(a) * v, Math.sin(a) * v + 7 * power, 4 + Math.random() * 14 * power], i * 3);
      this.life[i] = 0.5 + Math.random() * 0.5;
    }
    this.alive = this.points.visible = true;
  }

  step(dt: number, floor: number, pixel: number) {
    if (!this.alive) return;
    this.points.material.uniforms.uSize.value = pixel;
    let any = false;
    const { at, speed, life } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      any = true;
      life[i] = Math.max(0, life[i] - dt * 0.85);
      speed[i * 3 + 1] -= 46 * dt;
      for (let k = 0; k < 3; k++) at[i * 3 + k] += speed[i * 3 + k] * dt;
      if (at[i * 3 + 1] < floor && speed[i * 3 + 1] < 0) {
        at[i * 3 + 1] = floor;
        speed[i * 3 + 1] *= -0.45;
      }
    }
    this.alive = this.points.visible = any;
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.aLife.needsUpdate = true;
  }
}
