(function (global) {
  'use strict';

  const Mat4 = {
    create() {
      return new Float32Array(16);
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy / 2);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },
    lookAt(out, eye, center, up) {
      let x0, x1, x2, y0, y1, y2, z0, z1, z2, len;
      z0 = eye[0] - center[0];
      z1 = eye[1] - center[1];
      z2 = eye[2] - center[2];
      len = Math.hypot(z0, z1, z2) || 1;
      z0 /= len; z1 /= len; z2 /= len;

      x0 = up[1] * z2 - up[2] * z1;
      x1 = up[2] * z0 - up[0] * z2;
      x2 = up[0] * z1 - up[1] * z0;
      len = Math.hypot(x0, x1, x2);
      if (len) { x0 /= len; x1 /= len; x2 /= len; }

      y0 = z1 * x2 - z2 * x1;
      y1 = z2 * x0 - z0 * x2;
      y2 = z0 * x1 - z1 * x0;

      out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
      out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
      out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
      out[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]);
      out[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]);
      out[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
      out[15] = 1;
      return out;
    },
    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      for (let i = 0; i < 4; i++) {
        const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
        out[i * 4]     = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      }
      return out;
    }
  };

  class Engine3D {
    constructor(glCanvas, labelCanvas, isPreview) {
      this.canvas = glCanvas;
      this.labelCanvas = labelCanvas;
      this.labelCtx = labelCanvas ? labelCanvas.getContext('2d') : null;
      this.isPreview = !!isPreview;
      this.gl = glCanvas.getContext('webgl', {
        alpha: !!isPreview,
        antialias: true,
        powerPreference: 'high-performance'
      }) || glCanvas.getContext('experimental-webgl');

      this.width = 1;
      this.height = 1;
      this.darkMode = true;
      this.graphicsMode = 'smart';
      this.dpr = 1.0;

      this.projMatrix = Mat4.create();
      this.viewMatrix = Mat4.create();
      this.vpMatrix = Mat4.create();

      this.camPos = [0, 260, 115];
      this.camTarget = [0, 0, 0];
      this.camZoom = 1.0;

      this.time = 0;
      this.emaDt = 0.0166;
      this.adaptiveDprScale = 1.0;
      this.adaptiveSegStep = 1;
      this.perfCooldown = 0;
      this.initGL();
    }

    initGL() {
      const gl = this.gl;
      if (!gl) return;

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      const floorVS = `
        attribute vec3 aPos;
        uniform mat4 uVP;
        varying vec3 vWorldPos;
        void main() {
          vWorldPos = aPos;
          gl_Position = uVP * vec4(aPos, 1.0);
        }
      `;
      const floorFS = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        varying vec3 vWorldPos;
        uniform float uRadius;
        uniform float uTime;
        uniform float uDark;
        uniform float uTheme;

        float hexDist(vec2 p) {
          p = abs(p);
          float c = dot(p, normalize(vec2(1.0, 1.7320508)));
          return max(c, p.x);
        }

        void main() {
          vec2 uv = vWorldPos.xz * 0.022;
          vec2 r = vec2(1.0, 1.7320508);
          vec2 h = r * 0.5;
          vec2 a = mod(uv, r) - h;
          vec2 b = mod(uv - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          float d = 0.5 - hexDist(gv);
          float hexEdge = 1.0 - smoothstep(0.0, 0.055, d);

          // Normalize by uRadius BEFORE length() so FP16 mediump GPUs never overflow 65504
          vec2 normPos = vWorldPos.xz / max(uRadius, 1.0);
          float rawRadial = length(normPos);
          float radial = clamp(rawRadial, 0.0, 1.2);

          vec3 baseDark = mix(vec3(0.045, 0.075, 0.14), vec3(0.02, 0.035, 0.07), radial);
          vec3 lineDark = vec3(0.0, 0.72, 0.92) * 0.24;
          vec3 fillTint = vec3(0.0, 0.85, 1.0);

          if (uTheme > 0.5 && uTheme < 1.5) {
            baseDark = mix(vec3(0.11, 0.035, 0.025), vec3(0.05, 0.015, 0.01), radial);
            lineDark = vec3(1.0, 0.36, 0.08) * 0.28;
            fillTint = vec3(1.0, 0.38, 0.08);
          } else if (uTheme >= 1.5 && uTheme < 2.5) {
            baseDark = mix(vec3(0.05, 0.11, 0.18), vec3(0.02, 0.05, 0.10), radial);
            lineDark = vec3(0.55, 0.92, 1.0) * 0.26;
            fillTint = vec3(0.65, 0.95, 1.0);
          } else if (uTheme >= 2.5) {
            baseDark = mix(vec3(0.07, 0.03, 0.13), vec3(0.03, 0.015, 0.06), radial);
            lineDark = vec3(0.85, 0.18, 0.95) * 0.26;
            fillTint = vec3(0.92, 0.22, 1.0);
          }

          vec3 baseLight = mix(vec3(0.70, 0.87, 0.92), vec3(0.55, 0.77, 0.84), radial);
          vec3 lineLight = vec3(0.92, 0.98, 1.0) * 0.32;

          vec3 baseCol = mix(baseLight, baseDark, uDark);
          vec3 lineCol = mix(lineLight, lineDark, uDark);
          vec3 col = baseCol + lineCol * hexEdge;

          float hexFill = smoothstep(0.48, 0.1, d) * 0.038;
          col += mix(vec3(1.0), fillTint, uDark) * hexFill;

          float ringDist = abs(rawRadial - 1.0) * uRadius;
          float ring = 1.0 - smoothstep(4.0, 22.0, ringDist);
          vec3 ringColor = vec3(1.0, 0.16, 0.28);
          col = mix(col, ringColor, ring);

          if (rawRadial > 1.0) {
            float outsideFade = smoothstep(1.0, 1.05, rawRadial);
            vec3 voidCol = mix(vec3(0.32, 0.45, 0.52), vec3(0.015, 0.02, 0.04), uDark);
            col = mix(col, voidCol, outsideFade * 0.90);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `;
      this.floorProg = this.createProgram(floorVS, floorFS);

      const meshVS = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        uniform mat4 uVP;
        uniform vec3 uTranslation;
        uniform vec3 uScale;
        uniform float uRotY;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          float c = cos(uRotY);
          float s = sin(uRotY);
          vec3 rp = vec3(aPos.x * c - aPos.z * s, aPos.y, aPos.x * s + aPos.z * c);
          vec3 rn = vec3(aNorm.x * c - aNorm.z * s, aNorm.y, aNorm.x * s + aNorm.z * c);
          vec3 worldPos = rp * uScale + uTranslation;
          vWorldPos = worldPos;
          vNormal = normalize(rn);
          gl_Position = uVP * vec4(worldPos, 1.0);
        }
      `;
      const meshFS = `
        precision mediump float;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        uniform vec3 uColor;
        uniform vec3 uEmissive;
        uniform vec3 uCamPos;
        uniform float uDark;
        uniform float uRim;
        uniform float uFastShader;

        void main() {
          vec3 N = normalize(vNormal);
          vec3 L = normalize(vec3(0.38, 0.88, 0.42));
          vec3 V = normalize(uCamPos - vWorldPos);
          vec3 H = normalize(L + V);

          float diff = max(dot(N, L), 0.0);
          float backDiff = max(dot(N, vec3(-0.4, 0.3, -0.5)), 0.0) * 0.28;
          float nh = clamp(dot(N, H), 0.001, 1.0);
          float nv = clamp(1.0 - max(dot(N, V), 0.0), 0.001, 1.0);

          float spec;
          float rim;
          if (uFastShader > 0.5) {
            float nh2 = nh * nh;
            spec = nh2 * nh2 * 0.38;
            rim = nv * nv * uRim;
          } else {
            spec = pow(nh, 32.0) * 0.55;
            rim = pow(nv, 2.4) * uRim;
          }

          float ambient = mix(0.50, 0.38, uDark);
          vec3 lit = uColor * (ambient + diff * 0.68 + backDiff) + vec3(1.0) * spec;
          lit += uColor * rim + uEmissive;

          gl_FragColor = vec4(lit, 1.0);
        }
      `;
      this.meshProg = this.createProgram(meshVS, meshFS);

      this.floorMesh = this.buildPlane(7200);
      this.highSphereMesh = this.buildSphere(16, 12);
      this.lowSphereMesh = this.buildSphere(8, 8);
      this.ultraLowSphereMesh = this.buildSphere(6, 6);
      this.sphereMesh = this.lowSphereMesh;
      this.gemMesh = this.buildGem();
      this.crownMesh = this.buildCrown();
      this.ringMesh = this.buildTorus(1.0, 0.14, 24, 8);
      this.pedestalRingMesh = this.buildTorus(1.0, 0.038, 36, 10);
      this.magnetMesh = this.buildMagnet();
      this.boltMesh = this.buildLightningBolt();
      this.starMesh = this.buildStar();
      this.shieldMesh = this.buildShieldMesh();
      this.snowflakeMesh = this.buildSnowflakeMesh();
      this.spikedOrbMesh = this.buildSpikedOrbMesh();

      this.floorLocs = {
        aPos: gl.getAttribLocation(this.floorProg, 'aPos'),
        uVP: gl.getUniformLocation(this.floorProg, 'uVP'),
        uRadius: gl.getUniformLocation(this.floorProg, 'uRadius'),
        uTime: gl.getUniformLocation(this.floorProg, 'uTime'),
        uDark: gl.getUniformLocation(this.floorProg, 'uDark'),
        uTheme: gl.getUniformLocation(this.floorProg, 'uTheme')
      };
      this.meshLocs = {
        aPos: gl.getAttribLocation(this.meshProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.meshProg, 'aNorm'),
        uVP: gl.getUniformLocation(this.meshProg, 'uVP'),
        uTrans: gl.getUniformLocation(this.meshProg, 'uTranslation'),
        uScale: gl.getUniformLocation(this.meshProg, 'uScale'),
        uRotY: gl.getUniformLocation(this.meshProg, 'uRotY'),
        uColor: gl.getUniformLocation(this.meshProg, 'uColor'),
        uEmissive: gl.getUniformLocation(this.meshProg, 'uEmissive'),
        uCamPos: gl.getUniformLocation(this.meshProg, 'uCamPos'),
        uDark: gl.getUniformLocation(this.meshProg, 'uDark'),
        uRim: gl.getUniformLocation(this.meshProg, 'uRim'),
        uFastShader: gl.getUniformLocation(this.meshProg, 'uFastShader')
      };
    }

    createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, vsSrc);
      gl.compileShader(vs);

      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, fsSrc);
      gl.compileShader(fs);

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      return prog;
    }

    buildPlane(size) {
      const gl = this.gl;
      const h = size / 2;
      const verts = new Float32Array([
        -h, 0, -h, -h, 0, h, h, 0, h,
        -h, 0, -h, h, 0, h, h, 0, -h
      ]);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      return { buf, count: 6 };
    }

    buildSphere(latBands, longBands) {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const indices = [];

      for (let lat = 0; lat <= latBands; lat++) {
        const theta = (lat * Math.PI) / latBands;
        const sinTheta = Math.sin(theta);
        const cosTheta = Math.cos(theta);
        for (let lon = 0; lon <= longBands; lon++) {
          const phi = (lon * 2 * Math.PI) / longBands;
          const x = Math.cos(phi) * sinTheta;
          const y = cosTheta;
          const z = Math.sin(phi) * sinTheta;
          normals.push(x, y, z);
          positions.push(x, y, z);
        }
      }

      for (let lat = 0; lat < latBands; lat++) {
        for (let lon = 0; lon < longBands; lon++) {
          const first = lat * (longBands + 1) + lon;
          const second = first + longBands + 1;
          indices.push(first, first + 1, second);
          indices.push(second, first + 1, second + 1);
        }
      }

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

      return { posBuf, normBuf, idxBuf, count: indices.length };
    }

    buildGem() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const sides = 6;
      const rMid = 1.0;
      const yTop = 1.35;
      const yMid = 0.25;
      const yBot = -1.1;

      const addTri = (a, b, c) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        positions.push(...a, ...b, ...c);
        normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      };

      for (let i = 0; i < sides; i++) {
        const a0 = (i / sides) * Math.PI * 2;
        const a1 = ((i + 1) / sides) * Math.PI * 2;
        const p0 = [Math.cos(a0) * rMid, yMid, Math.sin(a0) * rMid];
        const p1 = [Math.cos(a1) * rMid, yMid, Math.sin(a1) * rMid];
        const top = [0, yTop, 0];
        const bot = [0, yBot, 0];
        addTri(top, p1, p0);
        addTri(bot, p0, p1);
      }

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

      return { posBuf, normBuf, count: positions.length / 3 };
    }

    buildTorus(R, r, segR, segr) {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const indices = [];
      for (let i = 0; i <= segR; i++) {
        const u = (i / segR) * Math.PI * 2;
        const cu = Math.cos(u), su = Math.sin(u);
        for (let j = 0; j <= segr; j++) {
          const v = (j / segr) * Math.PI * 2;
          const cv = Math.cos(v), sv = Math.sin(v);
          const x = (R + r * cv) * cu;
          const y = r * sv;
          const z = (R + r * cv) * su;
          positions.push(x, y, z);
          normals.push(cv * cu, sv, cv * su);
        }
      }
      for (let i = 0; i < segR; i++) {
        for (let j = 0; j < segr; j++) {
          const a = i * (segr + 1) + j;
          const b = (i + 1) * (segr + 1) + j;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
      return { posBuf, normBuf, idxBuf, count: indices.length };
    }

    buildCrown() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const spikes = 5;
      for (let i = 0; i < spikes; i++) {
        const a0 = (i / spikes) * Math.PI * 2;
        const a1 = ((i + 0.5) / spikes) * Math.PI * 2;
        const a2 = ((i + 1) / spikes) * Math.PI * 2;
        const r = 1.0;
        const p0 = [Math.cos(a0) * r, 0, Math.sin(a0) * r];
        const p1 = [Math.cos(a1) * r * 1.15, 1.35, Math.sin(a1) * r * 1.15];
        const p2 = [Math.cos(a2) * r, 0, Math.sin(a2) * r];
        const nx = Math.cos(a1), nz = Math.sin(a1);
        positions.push(...p0, ...p2, ...p1, ...p0, ...p1, ...p2);
        normals.push(nx, 0.3, nz, nx, 0.3, nz, nx, 0.3, nz, -nx, 0.3, -nz, -nx, 0.3, -nz, -nx, 0.3, -nz);
      }
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      return { posBuf, normBuf, count: positions.length / 3 };
    }

    buildBoxPart(positions, normals, cx, cy, cz, sx, sy, sz) {
      const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      const faces = [
        { n: [0, 0, 1],  v: [[-hx,-hy,hz], [hx,-hy,hz], [hx,hy,hz], [-hx,hy,hz]] },
        { n: [0, 0, -1], v: [[hx,-hy,-hz], [-hx,-hy,-hz], [-hx,hy,-hz], [hx,hy,-hz]] },
        { n: [0, 1, 0],  v: [[-hx,hy,hz], [hx,hy,hz], [hx,hy,-hz], [-hx,hy,-hz]] },
        { n: [0, -1, 0], v: [[-hx,-hy,-hz], [hx,-hy,-hz], [hx,-hy,hz], [-hx,-hy,hz]] },
        { n: [1, 0, 0],  v: [[hx,-hy,hz], [hx,-hy,-hz], [hx,hy,-hz], [hx,hy,hz]] },
        { n: [-1, 0, 0], v: [[-hx,-hy,-hz], [-hx,-hy,hz], [-hx,hy,hz], [-hx,hy,-hz]] }
      ];
      for (const f of faces) {
        const p = f.v.map(pt => [pt[0] + cx, pt[1] + cy, pt[2] + cz]);
        positions.push(...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]);
        for (let k = 0; k < 6; k++) normals.push(f.n[0], f.n[1], f.n[2]);
      }
    }

    // 3D Horseshoe Magnet Mesh
    buildMagnet() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const segs = 10;
      const R = 0.72, thick = 0.34, depth = 0.42;
      for (let i = 0; i < segs; i++) {
        const a0 = Math.PI + (i / segs) * Math.PI;
        const a1 = Math.PI + ((i + 1) / segs) * Math.PI;
        const am = (a0 + a1) * 0.5;
        const cx = Math.cos(am) * R;
        const cy = Math.sin(am) * R - 0.1;
        this.buildBoxPart(positions, normals, cx, cy, 0, thick, thick, depth);
      }
      // Left & right arms
      this.buildBoxPart(positions, normals, -R, 0.38, 0, thick, 0.95, depth);
      this.buildBoxPart(positions, normals,  R, 0.38, 0, thick, 0.95, depth);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      return { posBuf, normBuf, count: positions.length / 3 };
    }

    // 3D Lightning Bolt Mesh (Speed)
    buildLightningBolt() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const pts = [
        [0.15, 1.15], [-0.55, 0.05], [-0.05, 0.05],
        [-0.35, -1.15], [0.55, -0.05], [0.05, -0.05]
      ];
      const hz = 0.22;
      const addTri = (a, b, c) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        positions.push(...a, ...b, ...c);
        normals.push(nx/l, ny/l, nz/l, nx/l, ny/l, nz/l, nx/l, ny/l, nz/l);
      };
      const cf = [0, 0, hz], cb = [0, 0, -hz];
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
        const f0 = [p0[0], p0[1], hz], f1 = [p1[0], p1[1], hz];
        const b0 = [p0[0], p0[1], -hz], b1 = [p1[0], p1[1], -hz];
        addTri(cf, f0, f1);
        addTri(cb, b1, b0);
        addTri(f0, b0, b1);
        addTri(f0, b1, f1);
      }
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      return { posBuf, normBuf, count: positions.length / 3 };
    }

    // 3D Star Mesh (2x Score)
    buildStar() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 1.15 : 0.52;
        pts.push([Math.cos(a) * r, -Math.sin(a) * r]);
      }
      const hz = 0.28;
      const addTri = (a, b, c) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        positions.push(...a, ...b, ...c);
        normals.push(nx/l, ny/l, nz/l, nx/l, ny/l, nz/l, nx/l, ny/l, nz/l);
      };
      const cf = [0, 0, hz], cb = [0, 0, -hz];
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
        const f0 = [p0[0], p0[1], hz], f1 = [p1[0], p1[1], hz];
        const b0 = [p0[0], p0[1], -hz], b1 = [p1[0], p1[1], -hz];
        addTri(cf, f1, f0);
        addTri(cb, b0, b1);
        addTri(f0, b1, b0);
        addTri(f0, f1, b1);
      }
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      return { posBuf, normBuf, count: positions.length / 3 };
    }

    // 3D Heraldic Shield Mesh (Ghost / Phase)
    buildShieldMesh() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const pts = [
        [0, 1.1], [0.85, 0.92], [0.9, 0.08], [0.56, -0.68],
        [0, -1.18], [-0.56, -0.68], [-0.9, 0.08], [-0.85, 0.92]
      ];
      const hz = 0.24;
      const addTri = (a, b, c) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        positions.push(...a, ...b, ...c);
        normals.push(nx/l, ny/l, nz/l, nx/l, ny/l, nz/l, nx/l, ny/l, nz/l);
      };
      const cf = [0, 0.05, hz + 0.14], cb = [0, 0.05, -(hz + 0.14)];
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
        const f0 = [p0[0], p0[1], hz], f1 = [p1[0], p1[1], hz];
        const b0 = [p0[0], p0[1], -hz], b1 = [p1[0], p1[1], -hz];
        addTri(cf, f1, f0);
        addTri(cb, b0, b1);
        addTri(f0, b1, b0);
        addTri(f0, f1, b1);
      }
      // Raised central crest on both sides
      this.buildBoxPart(positions, normals, 0, 0.08, 0, 0.34, 1.15, hz * 2.55);
      this.buildBoxPart(positions, normals, 0, 0.18, 0, 0.82, 0.30, hz * 2.55);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      return { posBuf, normBuf, count: positions.length / 3 };
    }

    // 3D Ice Crystal / Snowflake Mesh (Frost)
    buildSnowflakeMesh() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      const addRotBox = (cx, cy, cz, sx, sy, sz, ang) => {
        const tmpP = [], tmpN = [];
        this.buildBoxPart(tmpP, tmpN, 0, 0, 0, sx, sy, sz);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        for (let i = 0; i < tmpP.length; i += 3) {
          const x = tmpP[i], y = tmpP[i + 1], z = tmpP[i + 2];
          positions.push(x * ca - y * sa + cx, x * sa + y * ca + cy, z + cz);
          const nx = tmpN[i], ny = tmpN[i + 1], nz = tmpN[i + 2];
          normals.push(nx * ca - ny * sa, nx * sa + ny * ca, nz);
        }
      };
      // 3 main intersecting crystalline axes
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        addRotBox(0, 0, 0, 0.28, 2.25, 0.34, a);
        const bx = -Math.sin(a) * 0.65;
        const by = Math.cos(a) * 0.65;
        addRotBox(bx, by, 0, 0.68, 0.22, 0.28, a);
      }
      // Central crystal core
      addRotBox(0, 0, 0, 0.54, 0.54, 0.54, Math.PI / 4);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      return { posBuf, normBuf, count: positions.length / 3 };
    }

    // 3D Spiked Naval Mine Mesh (Hazards)
    buildSpikedOrbMesh() {
      const gl = this.gl;
      const positions = [];
      const normals = [];
      // Core body
      this.buildBoxPart(positions, normals, 0, 0, 0, 1.15, 1.15, 1.15);
      const addTri = (a, b, c) => {
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        positions.push(...a, ...b, ...c);
        normals.push(nx/l, ny/l, nz/l, nx/l, ny/l, nz/l, nx/l, ny/l, nz/l);
      };
      const addSpike = (dir) => {
        const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
        const d = [dir[0] / len, dir[1] / len, dir[2] / len];
        const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        let tx = up[1] * d[2] - up[2] * d[1];
        let ty = up[2] * d[0] - up[0] * d[2];
        let tz = up[0] * d[1] - up[1] * d[0];
        const tl = Math.hypot(tx, ty, tz) || 1;
        tx /= tl; ty /= tl; tz /= tl;
        const bx = d[1] * tz - d[2] * ty;
        const by = d[2] * tx - d[0] * tz;
        const bz = d[0] * ty - d[1] * tx;

        const baseR = 0.24, baseD = 0.52, tipD = 1.32;
        const tip = [d[0] * tipD, d[1] * tipD, d[2] * tipD];
        const ring = [
          [d[0]*baseD + tx*baseR, d[1]*baseD + ty*baseR, d[2]*baseD + tz*baseR],
          [d[0]*baseD + bx*baseR, d[1]*baseD + by*baseR, d[2]*baseD + bz*baseR],
          [d[0]*baseD - tx*baseR, d[1]*baseD - ty*baseR, d[2]*baseD - tz*baseR],
          [d[0]*baseD - bx*baseR, d[1]*baseD - by*baseR, d[2]*baseD - bz*baseR]
        ];
        for (let i = 0; i < 4; i++) {
          addTri(ring[i], ring[(i + 1) % 4], tip);
        }
      };
      const dirs = [
        [1,0,0], [-1,0,0], [0,1,0], [0,-1,0], [0,0,1], [0,0,-1],
        [1,1,1], [1,1,-1], [1,-1,1], [1,-1,-1],
        [-1,1,1], [-1,1,-1], [-1,-1,1], [-1,-1,-1]
      ];
      for (const dir of dirs) addSpike(dir);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
      return { posBuf, normBuf, count: positions.length / 3 };
    }

    resize() {
      const baseDpr = this.graphicsMode === 'low'
        ? 0.72
        : (this.graphicsMode === 'smart'
          ? Math.max(0.72, Math.min(window.devicePixelRatio || 1, 1.25) * this.adaptiveDprScale)
          : (this.graphicsMode === 'smooth'
            ? Math.max(0.75, 1.0 * this.adaptiveDprScale)
            : Math.min(window.devicePixelRatio || 1, 2)));
      this.dpr = baseDpr;
      const w = this.canvas.clientWidth || (this.isPreview ? 320 : window.innerWidth);
      const h = this.canvas.clientHeight || (this.isPreview ? 240 : window.innerHeight);
      if (this.width !== w || this.height !== h) {
        this.width = w;
        this.height = h;
        this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
        this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
        if (this.labelCanvas) {
          this.labelCanvas.width = this.canvas.width;
          this.labelCanvas.height = this.canvas.height;
        }
      }
      if (this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    setDarkMode(isDark) {
      this.darkMode = !!isDark;
    }

    setGraphicsMode(mode) {
      this.graphicsMode = (mode === 'high' || mode === 'low' || mode === 'smart' || mode === 'smooth') ? mode : 'smart';
      this.adaptiveDprScale = 1.0;
      this.adaptiveSegStep = 1;
      this.emaDt = 0.0166;
      this.sphereMesh = this.graphicsMode === 'high'
        ? this.highSphereMesh
        : (this.graphicsMode === 'low' ? this.ultraLowSphereMesh : this.lowSphereMesh);
      this.width = 0;
      this.resize();
    }

    triggerShake(mag) {
      this.shakeMag = Math.max(this.shakeMag || 0, mag || 6);
      this.shakeTime = 0.28;
    }

    updateCamera(targetX, targetZ, zoom, dt) {
      const lerp = 1 - Math.exp(-8 * dt);
      this.camTarget[0] += (targetX - this.camTarget[0]) * lerp;
      this.camTarget[2] += (targetZ - this.camTarget[2]) * lerp;
      this.camZoom += (zoom - this.camZoom) * (1 - Math.exp(-3 * dt));

      let sx = 0, sz = 0;
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        const s = (this.shakeMag || 6) * (this.shakeTime / 0.28);
        sx = (Math.random() - 0.5) * 2 * s;
        sz = (Math.random() - 0.5) * 2 * s;
      }

      this.camPos[0] = this.camTarget[0] + sx;
      this.camPos[1] = 430 * this.camZoom;
      this.camPos[2] = this.camTarget[2] + 185 * this.camZoom + sz;

      const aspect = this.width / Math.max(1, this.height);
      const fovDeg = aspect < 1.0 ? 58 : (aspect < 1.45 ? 52 : 48);
      Mat4.perspective(this.projMatrix, (fovDeg * Math.PI) / 180, aspect, 10, 4500);
      Mat4.lookAt(this.viewMatrix, this.camPos, this.camTarget, [0, 1, 0]);
      Mat4.multiply(this.vpMatrix, this.projMatrix, this.viewMatrix);
    }

    projectToScreen(wx, wy, wz) {
      const m = this.vpMatrix;
      const x = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
      const y = m[1] * wx + m[5] * wy + m[9] * wz + m[13];
      const w = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
      if (w <= 0.01) return null;
      return {
        x: ((x / w) * 0.5 + 0.5) * this.width,
        y: (0.5 - (y / w) * 0.5) * this.height
      };
    }

    bindMeshAttributes(mesh, posLoc, normLoc) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
      gl.enableVertexAttribArray(normLoc);
      gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);
    }

    drawEyes(gl, ml, headX, headZ, hr, ang, eyeStyle, yOffset) {
      const cosA = Math.cos(ang), sinA = Math.sin(ang);
      const eyeFwd = hr * 0.62, eyeSide = hr * 0.48, eyeY = hr * 1.38 + (yOffset || 0);
      const eyeR = hr * 0.34, pupilR = eyeR * 0.56;
      const st = eyeStyle || 'normal';

      if (st === 'shades') {
        for (let side = -1; side <= 1; side += 2) {
          const ex = headX + cosA * (eyeFwd + 1.0) - sinA * eyeSide * side;
          const ez = headZ + sinA * (eyeFwd + 1.0) + cosA * eyeSide * side;
          gl.uniform3f(ml.uTrans, ex, eyeY, ez);
          gl.uniform3f(ml.uScale, eyeR * 1.25, eyeR * 0.85, eyeR * 1.25);
          gl.uniform3f(ml.uColor, 0.06, 0.07, 0.10);
          gl.uniform3f(ml.uEmissive, 0.05, 0.12, 0.18);
          gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
        }
        return;
      }

      const sclCol = st === 'cyber' ? [0.15, 0.95, 1.0] : (st === 'laser' ? [1.0, 0.18, 0.25] : [0.98, 0.98, 1.0]);
      const sclEm = st === 'cyber' ? [0.05, 0.55, 0.7] : (st === 'laser' ? [0.8, 0.1, 0.15] : [0.15, 0.15, 0.15]);
      const pupCol = st === 'angry' ? [0.95, 0.15, 0.1] : (st === 'laser' ? [1.0, 0.85, 0.2] : [0.05, 0.06, 0.09]);

      for (let side = -1; side <= 1; side += 2) {
        const ex = headX + cosA * eyeFwd - sinA * eyeSide * side;
        const ez = headZ + sinA * eyeFwd + cosA * eyeSide * side;
        gl.uniform3f(ml.uTrans, ex, eyeY, ez);
        gl.uniform3f(ml.uScale, eyeR, st === 'angry' ? eyeR * 0.82 : eyeR, eyeR);
        gl.uniform3f(ml.uColor, sclCol[0], sclCol[1], sclCol[2]);
        gl.uniform3f(ml.uEmissive, sclEm[0], sclEm[1], sclEm[2]);
        gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);

        gl.uniform3f(ml.uTrans, ex + cosA * (eyeR * 0.45), eyeY + eyeR * 0.1, ez + sinA * (eyeR * 0.45));
        gl.uniform3f(ml.uScale, pupilR, pupilR, pupilR);
        gl.uniform3f(ml.uColor, pupCol[0], pupCol[1], pupCol[2]);
        gl.uniform3f(ml.uEmissive, st === 'laser' ? 0.5 : 0.0, 0.0, 0.0);
        gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
      }
    }

    // Live 3D Lobby Snake Showcase on Holographic Pedestal
    renderPreview(skinFn, dt, eyeStyle, trailColor) {
      const gl = this.gl;
      if (!gl) return;
      this.time += dt;
      this.resize();

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const aspect = this.width / Math.max(1, this.height);
      this.camPos = [0, 138, 136];
      this.camTarget = [0, 6, 0];
      Mat4.perspective(this.projMatrix, (42 * Math.PI) / 180, aspect, 5, 1000);
      Mat4.lookAt(this.viewMatrix, this.camPos, this.camTarget, [0, 1, 0]);
      Mat4.multiply(this.vpMatrix, this.projMatrix, this.viewMatrix);

      const ml = this.meshLocs;
      gl.useProgram(this.meshProg);
      gl.uniformMatrix4fv(ml.uVP, false, this.vpMatrix);
      gl.uniform3fv(ml.uCamPos, this.camPos);
      gl.uniform1f(ml.uDark, this.darkMode ? 1.0 : 0.0);
      gl.uniform1f(ml.uFastShader, (this.graphicsMode !== 'high') ? 1.0 : 0.0);

      // Sleek Thin Holographic Pedestal Rings
      this.bindMeshAttributes(this.pedestalRingMesh, ml.aPos, ml.aNorm);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.pedestalRingMesh.idxBuf);
      gl.uniform1f(ml.uRim, 0.85);
      gl.uniform3f(ml.uTrans, 0, -9, 0);
      gl.uniform3f(ml.uScale, 62, 1.8, 62);
      gl.uniform1f(ml.uRotY, this.time * 0.5);
      gl.uniform3f(ml.uColor, 0.0, 0.88, 1.0);
      gl.uniform3f(ml.uEmissive, 0.0, 0.42, 0.58);
      gl.drawElements(gl.TRIANGLES, this.pedestalRingMesh.count, gl.UNSIGNED_SHORT, 0);

      gl.uniform3f(ml.uTrans, 0, -11, 0);
      gl.uniform3f(ml.uScale, 44, 1.4, 44);
      gl.uniform1f(ml.uRotY, -this.time * 0.8);
      gl.uniform3f(ml.uColor, 0.0, 0.55, 0.92);
      gl.uniform3f(ml.uEmissive, 0.0, 0.22, 0.38);
      gl.drawElements(gl.TRIANGLES, this.pedestalRingMesh.count, gl.UNSIGNED_SHORT, 0);

      // Preview Snake
      gl.uniform1f(ml.uRotY, 0);
      gl.uniform1f(ml.uRim, 0.55);
      this.bindMeshAttributes(this.sphereMesh, ml.aPos, ml.aNorm);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphereMesh.idxBuf);

      const segCount = 22;
      const pts = [];
      for (let i = 0; i < segCount; i++) {
        const t = this.time * 2.4 - i * 0.22;
        const x = Math.sin(t) * 52;
        const z = Math.sin(t * 2.0) * 24;
        pts.push({ x, z });
      }

      for (let i = segCount - 1; i >= 0; i--) {
        const p = pts[i];
        const taper = i > segCount - 5 ? 0.6 + 0.4 * ((segCount - i) / 5) : (i === 0 ? 1.15 : 1.0);
        const r = 10.5 * taper;
        const col = skinFn(i, this.time);
        gl.uniform3f(ml.uTrans, p.x, r * 0.9 + 4, p.z);
        gl.uniform3f(ml.uScale, r, r * 0.92, r);
        gl.uniform3fv(ml.uColor, col);
        gl.uniform3f(ml.uEmissive, col[0] * 0.16, col[1] * 0.16, col[2] * 0.16);
        gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
      }

      const tailPt = pts[segCount - 1];
      const prevTail = pts[segCount - 2];
      const tailDirX = tailPt.x - prevTail.x;
      const tailDirZ = tailPt.z - prevTail.z;
      const tailLen = Math.hypot(tailDirX, tailDirZ) || 1;
      const tnx = tailDirX / tailLen, tnz = tailDirZ / tailLen;
      const tCol = trailColor || skinFn(0, this.time);
      for (let p = 0; p < 8; p++) {
        const phase = ((this.time * 2.2 + p * 0.125) % 1.0);
        const dist = 8 + phase * 38;
        const spread = Math.sin(p * 2.7 + this.time * 6.0) * 6.5 * phase;
        const px = tailPt.x + tnx * dist - tnz * spread;
        const pz = tailPt.z + tnz * dist + tnx * spread;
        const pr = (1.0 - phase) * 5.2 + 0.8;
        gl.uniform3f(ml.uTrans, px, 10 + phase * 9, pz);
        gl.uniform3f(ml.uScale, pr, pr, pr);
        gl.uniform3fv(ml.uColor, tCol);
        gl.uniform3f(ml.uEmissive, tCol[0] * 0.75, tCol[1] * 0.75, tCol[2] * 0.75);
        gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
      }

      const h0 = pts[0];
      const h1 = pts[1];
      const ang = Math.atan2(h0.z - h1.z, h0.x - h1.x);
      this.drawEyes(gl, ml, h0.x, h0.z, 12.1, ang, eyeStyle, 4);
    }

    render(state, dt) {
      const gl = this.gl;
      if (!gl) return;
      this.time += dt;
      if (!this.isPreview && (this.graphicsMode === 'smart' || this.graphicsMode === 'smooth')) {
        this.emaDt = this.emaDt * 0.92 + Math.min(0.05, dt) * 0.08;
        this.perfCooldown -= dt;
        if (this.perfCooldown <= 0) {
          if (this.emaDt > 0.0195) {
            this.adaptiveDprScale = Math.max(0.72, this.adaptiveDprScale - 0.14);
            this.adaptiveSegStep = 2;
            this.perfCooldown = 1.0;
          } else if (this.emaDt < 0.0155 && (this.adaptiveDprScale < 1.0 || this.adaptiveSegStep > 1)) {
            this.adaptiveDprScale = Math.min(1.0, this.adaptiveDprScale + 0.08);
            if (this.adaptiveDprScale >= 0.95) this.adaptiveSegStep = 1;
            this.perfCooldown = 2.0;
          }
        }
      }
      this.resize();

      const darkVal = this.darkMode ? 1.0 : 0.0;
      if (this.darkMode) {
        gl.clearColor(0.02, 0.03, 0.06, 1.0);
      } else {
        gl.clearColor(0.45, 0.65, 0.75, 1.0);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const fl = this.floorLocs;
      gl.useProgram(this.floorProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.floorMesh.buf);
      gl.enableVertexAttribArray(fl.aPos);
      gl.vertexAttribPointer(fl.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(fl.uVP, false, this.vpMatrix);
      gl.uniform1f(fl.uRadius, state.arenaRadius);
      gl.uniform1f(fl.uTime, this.time);
      gl.uniform1f(fl.uDark, darkVal);
      gl.uniform1f(fl.uTheme, state.themeIdx || 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, this.floorMesh.count);

      const ml = this.meshLocs;
      gl.useProgram(this.meshProg);
      const mPosLoc = ml.aPos;
      const mNormLoc = ml.aNorm;
      const uVP = ml.uVP;
      const uTrans = ml.uTrans;
      const uScale = ml.uScale;
      const uRotY = ml.uRotY;
      const uColor = ml.uColor;
      const uEmissive = ml.uEmissive;
      const uCamPos = ml.uCamPos;
      const uDark = ml.uDark;
      const uRim = ml.uRim;

      gl.uniformMatrix4fv(uVP, false, this.vpMatrix);
      gl.uniform3fv(uCamPos, this.camPos);
      gl.uniform1f(uDark, darkVal);
      gl.uniform1f(ml.uFastShader, (this.graphicsMode === 'low' || this.graphicsMode === 'smart') ? 1.0 : 0.0);

      const viewRange = 680 * this.camZoom;
      const cx = this.camTarget[0];
      const cz = this.camTarget[2];

      // 2. Draw Rotating 3D Gem Crystals
      this.bindMeshAttributes(this.gemMesh, mPosLoc, mNormLoc);
      gl.uniform1f(uRim, 0.45);
      for (let i = 0; i < state.pellets.length; i++) {
        const p = state.pellets[i];
        if (Math.abs(p.x - cx) > viewRange || Math.abs(p.z - cz) > viewRange) continue;
        const pulse = 1.0 + 0.18 * Math.sin(this.time * 4.5 + p.phase);
        const r = p.radius * pulse;
        const bob = r * 1.15 + 3.5 + Math.sin(this.time * 3.2 + p.phase) * 2.2;
        gl.uniform3f(uTrans, p.x, bob, p.z);
        gl.uniform3f(uScale, r, r, r);
        gl.uniform1f(uRotY, this.time * 2.2 + p.phase);
        gl.uniform3fv(uColor, p.color);
        gl.uniform3f(uEmissive, p.color[0] * 0.45, p.color[1] * 0.45, p.color[2] * 0.45);
        gl.drawArrays(gl.TRIANGLES, 0, this.gemMesh.count);
      }

      // 3. Draw Scattered Power-Ups (batched bases)
      if (state.powerups && state.powerups.length > 0) {
        const visiblePw = [];
        let lastMesh = null;
        gl.uniform1f(uRim, 0.85);
        for (let i = 0; i < state.powerups.length; i++) {
          const pw = state.powerups[i];
          if (Math.abs(pw.x - cx) > viewRange || Math.abs(pw.z - cz) > viewRange) continue;
          const col = pw.type === 'speed' ? [0.0, 0.95, 1.0]
            : (pw.type === 'double' ? [1.0, 0.84, 0.1]
            : (pw.type === 'ghost' ? [0.82, 0.96, 1.0]
            : (pw.type === 'frost' ? [0.35, 0.78, 1.0] : [0.95, 0.2, 0.95])));
          visiblePw.push({ pw, col, idx: i });

          const pwMesh = pw.type === 'magnet' ? this.magnetMesh
            : (pw.type === 'speed' ? this.boltMesh
            : (pw.type === 'ghost' ? this.shieldMesh
            : (pw.type === 'frost' ? this.snowflakeMesh : this.starMesh)));
          if (lastMesh !== pwMesh) {
            this.bindMeshAttributes(pwMesh, mPosLoc, mNormLoc);
            lastMesh = pwMesh;
          }
          const bob = 18 + Math.sin(this.time * 3.8 + i) * 4.0;
          gl.uniform3f(uTrans, pw.x, bob, pw.z);
          gl.uniform3f(uScale, 14, 14, 14);
          gl.uniform1f(uRotY, this.time * 3.2);
          gl.uniform3fv(uColor, col);
          gl.uniform3f(uEmissive, col[0] * 0.65, col[1] * 0.65, col[2] * 0.65);
          gl.drawArrays(gl.TRIANGLES, 0, pwMesh.count);
        }
        if (visiblePw.length > 0) {
          this.bindMeshAttributes(this.pedestalRingMesh, mPosLoc, mNormLoc);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.pedestalRingMesh.idxBuf);
          gl.uniform1f(uRotY, -this.time * 2.5);
          for (let i = 0; i < visiblePw.length; i++) {
            const { pw, col } = visiblePw[i];
            gl.uniform3f(uTrans, pw.x, 6, pw.z);
            gl.uniform3f(uScale, 22, 2.5, 22);
            gl.uniform3fv(uColor, col);
            gl.uniform3f(uEmissive, col[0] * 0.65, col[1] * 0.65, col[2] * 0.65);
            gl.drawElements(gl.TRIANGLES, this.pedestalRingMesh.count, gl.UNSIGNED_SHORT, 0);
          }
        }
      }

      // 3b. Draw Boost Pads, Warp Portals, Spiked Hazards, Loot Vortex & Crown Pickup (batched)
      if (state.boostPads && state.boostPads.length > 0) {
        const visBp = [];
        for (let i = 0; i < state.boostPads.length; i++) {
          const bp = state.boostPads[i];
          if (Math.abs(bp.x - cx) <= viewRange && Math.abs(bp.z - cz) <= viewRange) visBp.push({ bp, i });
        }
        if (visBp.length > 0) {
          gl.uniform1f(uRim, 0.95);
          this.bindMeshAttributes(this.pedestalRingMesh, mPosLoc, mNormLoc);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.pedestalRingMesh.idxBuf);
          for (let k = 0; k < visBp.length; k++) {
            const { bp, i } = visBp[k];
            const pulse = 1.0 + 0.1 * Math.sin(this.time * 6 + i);
            gl.uniform3f(uTrans, bp.x, 3, bp.z);
            gl.uniform3f(uScale, 36 * pulse, 2.0, 36 * pulse);
            gl.uniform1f(uRotY, this.time * 3.0);
            gl.uniform3f(uColor, 0.0, 0.95, 0.65);
            gl.uniform3f(uEmissive, 0.0, 0.55, 0.35);
            gl.drawElements(gl.TRIANGLES, this.pedestalRingMesh.count, gl.UNSIGNED_SHORT, 0);

            gl.uniform3f(uTrans, bp.x, 5, bp.z);
            gl.uniform3f(uScale, 20 * (2.0 - pulse), 2.5, 20 * (2.0 - pulse));
            gl.uniform1f(uRotY, -this.time * 4.5);
            gl.uniform3f(uColor, 0.35, 1.0, 0.85);
            gl.uniform3f(uEmissive, 0.15, 0.7, 0.5);
            gl.drawElements(gl.TRIANGLES, this.pedestalRingMesh.count, gl.UNSIGNED_SHORT, 0);
          }
          this.bindMeshAttributes(this.gemMesh, mPosLoc, mNormLoc);
          gl.uniform3f(uColor, 0.35, 1.0, 0.85);
          gl.uniform3f(uEmissive, 0.15, 0.7, 0.5);
          gl.uniform1f(uRotY, this.time * 4.0);
          for (let k = 0; k < visBp.length; k++) {
            const { bp, i } = visBp[k];
            gl.uniform3f(uTrans, bp.x, 12 + Math.sin(this.time * 5 + i) * 3, bp.z);
            gl.uniform3f(uScale, 8, 10, 8);
            gl.drawArrays(gl.TRIANGLES, 0, this.gemMesh.count);
          }
        }
      }

      if (state.portals && state.portals.length > 0) {
        const visPt = [];
        for (let i = 0; i < state.portals.length; i++) {
          const pt = state.portals[i];
          if (Math.abs(pt.x - cx) <= viewRange && Math.abs(pt.z - cz) <= viewRange) visPt.push({ pt, i });
        }
        if (visPt.length > 0) {
          gl.uniform1f(uRim, 1.0);
          this.bindMeshAttributes(this.ringMesh, mPosLoc, mNormLoc);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ringMesh.idxBuf);
          for (let k = 0; k < visPt.length; k++) {
            const { pt, i } = visPt[k];
            const isA = i === 0;
            gl.uniform3f(uTrans, pt.x, 12, pt.z);
            gl.uniform3f(uScale, 38, 10, 38);
            gl.uniform1f(uRotY, this.time * (isA ? 2.8 : -2.8));
            gl.uniform3f(uColor, isA ? 0.1 : 1.0, isA ? 0.68 : 0.45, isA ? 1.0 : 0.08);
            gl.uniform3f(uEmissive, isA ? 0.05 : 0.68, isA ? 0.38 : 0.25, isA ? 0.78 : 0.03);
            gl.drawElements(gl.TRIANGLES, this.ringMesh.count, gl.UNSIGNED_SHORT, 0);
          }
          this.bindMeshAttributes(this.pedestalRingMesh, mPosLoc, mNormLoc);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.pedestalRingMesh.idxBuf);
          for (let k = 0; k < visPt.length; k++) {
            const { pt, i } = visPt[k];
            const isA = i === 0;
            gl.uniform3f(uTrans, pt.x, 16, pt.z);
            gl.uniform3f(uScale, 25, 5, 25);
            gl.uniform1f(uRotY, this.time * (isA ? -4.5 : 4.5));
            gl.uniform3f(uColor, isA ? 0.1 : 1.0, isA ? 0.68 : 0.45, isA ? 1.0 : 0.08);
            gl.uniform3f(uEmissive, isA ? 0.05 : 0.68, isA ? 0.38 : 0.25, isA ? 0.78 : 0.03);
            gl.drawElements(gl.TRIANGLES, this.pedestalRingMesh.count, gl.UNSIGNED_SHORT, 0);
          }
          this.bindMeshAttributes(this.gemMesh, mPosLoc, mNormLoc);
          gl.uniform1f(uRotY, this.time * 3.5);
          for (let k = 0; k < visPt.length; k++) {
            const { pt, i } = visPt[k];
            const isA = i === 0;
            gl.uniform3f(uTrans, pt.x, 17 + Math.sin(this.time * 4 + i) * 3, pt.z);
            gl.uniform3f(uScale, 10, 14, 10);
            gl.uniform3f(uColor, isA ? 0.1 : 1.0, isA ? 0.68 : 0.45, isA ? 1.0 : 0.08);
            gl.uniform3f(uEmissive, isA ? 0.05 : 0.68, isA ? 0.38 : 0.25, isA ? 0.78 : 0.03);
            gl.drawArrays(gl.TRIANGLES, 0, this.gemMesh.count);
          }
        }
      }

      if (state.hazards && state.hazards.length > 0) {
        this.bindMeshAttributes(this.spikedOrbMesh, mPosLoc, mNormLoc);
        gl.uniform1f(uRim, 0.9);
        for (let i = 0; i < state.hazards.length; i++) {
          const hz = state.hazards[i];
          if (Math.abs(hz.x - cx) > viewRange || Math.abs(hz.z - cz) > viewRange) continue;
          const pulse = 1.0 + 0.14 * Math.sin(this.time * 7 + i);
          gl.uniform3f(uTrans, hz.x, 16, hz.z);
          gl.uniform3f(uScale, 16 * pulse, 16 * pulse, 16 * pulse);
          gl.uniform1f(uRotY, this.time * 1.8 + i);
          gl.uniform3f(uColor, 0.92, 0.10, 0.22);
          gl.uniform3f(uEmissive, 0.60, 0.04, 0.10);
          gl.drawArrays(gl.TRIANGLES, 0, this.spikedOrbMesh.count);
        }
      }

      if (state.vortex) {
        this.bindMeshAttributes(this.pedestalRingMesh, mPosLoc, mNormLoc);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.pedestalRingMesh.idxBuf);
        gl.uniform1f(uRim, 1.0);
        gl.uniform3f(uTrans, state.vortex.x, 5, state.vortex.z);
        gl.uniform3f(uScale, 56 + Math.sin(this.time * 8) * 6, 3.0, 56 + Math.sin(this.time * 8) * 6);
        gl.uniform1f(uRotY, this.time * 5.0);
        gl.uniform3f(uColor, 1.0, 0.82, 0.15);
        gl.uniform3f(uEmissive, 0.6, 0.45, 0.05);
        gl.drawElements(gl.TRIANGLES, this.pedestalRingMesh.count, gl.UNSIGNED_SHORT, 0);
      }

      if (state.crownPickup) {
        this.bindMeshAttributes(this.crownMesh, mPosLoc, mNormLoc);
        gl.uniform3f(uTrans, state.crownPickup.x, 22 + Math.sin(this.time * 4) * 4, state.crownPickup.z);
        gl.uniform3f(uScale, 20, 20, 20);
        gl.uniform1f(uRotY, this.time * 2.2);
        gl.uniform3f(uColor, 1.0, 0.85, 0.15);
        gl.uniform3f(uEmissive, 0.55, 0.4, 0.05);
        gl.uniform1f(uRim, 0.9);
        gl.drawArrays(gl.TRIANGLES, 0, this.crownMesh.count);
      }

      // 4. Draw Spheres: Particles & Snakes
      this.bindMeshAttributes(this.sphereMesh, mPosLoc, mNormLoc);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphereMesh.idxBuf);
      gl.uniform1f(uRotY, 0);
      gl.uniform1f(uRim, 0.25);

      for (let i = 0; i < state.particles.length; i++) {
        const pt = state.particles[i];
        if (Math.abs(pt.x - cx) > viewRange || Math.abs(pt.z - cz) > viewRange) continue;
        const r = pt.size * (pt.life / pt.maxLife);
        gl.uniform3f(uTrans, pt.x, pt.y, pt.z);
        gl.uniform3f(uScale, r, r, r);
        gl.uniform3fv(uColor, pt.color);
        gl.uniform3f(uEmissive, pt.color[0] * 0.6, pt.color[1] * 0.6, pt.color[2] * 0.6);
        gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
      }



      const labelQueue = [];
      const shieldQueue = [];
      const smartRadiusBoost = this.graphicsMode === 'smart' ? 1.07 : 1.0;

      for (let sIdx = 0; sIdx < state.snakes.length; sIdx++) {
        const s = state.snakes[sIdx];
        if (!s.alive) continue;

        const segs = s.segments;
        const r = s.radius * smartRadiusBoost;
        const hasSpeed = s.buffSpeed > 0;
        const hasShield = s.spawnShield > 0 || s.buffGhost > 0;
        const isFrozen = s.buffFrozen > 0;
        const shieldPulse = hasShield ? (0.25 + 0.2 * Math.sin(this.time * 14.0)) : (isFrozen ? 0.35 : 0.0);
        const boostGlow = (s.boosting || hasSpeed) ? 0.36 : 0.0;
        gl.uniform1f(uRim, hasShield ? 1.1 : ((s.boosting || hasSpeed) ? 0.9 : 0.3));

        const segStep = ((this.graphicsMode === 'low' || (this.adaptiveSegStep > 1 && s.id !== state.playerId)) && segs.length > 16) ? 2 : 1;
        for (let i = segs.length - 1; i >= 1; i -= segStep) {
          const seg = segs[i];
          if (Math.abs(seg.x - cx) > viewRange + 80 || Math.abs(seg.z - cz) > viewRange + 80) continue;
          const taper = i > segs.length - 5 ? 0.62 + 0.38 * ((segs.length - i) / 5) : 1.0;
          const sr = r * taper;
          const col = s.getSegmentColor(i, this.time);
          gl.uniform3f(uTrans, seg.x, sr * 0.92, seg.z);
          gl.uniform3f(uScale, sr, sr * 0.9, sr);
          gl.uniform3fv(uColor, col);
          gl.uniform3f(
            uEmissive,
            col[0] * boostGlow + shieldPulse * 0.15,
            col[1] * boostGlow + shieldPulse * 0.55,
            col[2] * boostGlow + shieldPulse * 0.65
          );
          gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
        }

        const head = segs[0];
        if (Math.abs(head.x - cx) <= viewRange + 80 && Math.abs(head.z - cz) <= viewRange + 80) {
          const hr = r * 1.12;
          const hCol = s.getSegmentColor(0, this.time);
          gl.uniform3f(uTrans, head.x, hr * 0.95, head.z);
          gl.uniform3f(uScale, hr, hr * 0.92, hr);
          gl.uniform3fv(uColor, hCol);
          gl.uniform3f(
            uEmissive,
            hCol[0] * (boostGlow + 0.08) + shieldPulse * 0.15,
            hCol[1] * (boostGlow + 0.08) + shieldPulse * 0.55,
            hCol[2] * (boostGlow + 0.08) + shieldPulse * 0.65
          );
          gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);

          if (hasShield) {
            shieldQueue.push({ x: head.x, z: head.z, r: hr * 1.9 });
          }

          if (this.graphicsMode !== 'low' || s.id === state.playerId) {
            this.drawEyes(gl, ml, head.x, head.z, hr, s.angle, s.eyeStyle, 0);
          }

          const screenPos = this.projectToScreen(head.x, hr * 2.4, head.z);
          if (screenPos) {
            labelQueue.push({
              x: screenPos.x,
              y: screenPos.y,
              name: s.name,
              isLeader: s.id === state.leaderId,
              isPlayer: s.id === state.playerId,
              team: s.team || null,
              signal: s.signalTimer > 0 ? s.signalText : null
            });
          }
        }
      }

      // 4b. Draw Spawn Shield Halos
      if (shieldQueue.length > 0) {
        this.bindMeshAttributes(this.ringMesh, mPosLoc, mNormLoc);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ringMesh.idxBuf);
        gl.uniform1f(uRim, 1.0);
        for (let i = 0; i < shieldQueue.length; i++) {
          const sh = shieldQueue[i];
          const pulse = 1.0 + 0.12 * Math.sin(this.time * 10.0);
          gl.uniform3f(uTrans, sh.x, 10, sh.z);
          gl.uniform3f(uScale, sh.r * pulse, 6, sh.r * pulse);
          gl.uniform1f(uRotY, this.time * 5.0);
          gl.uniform3f(uColor, 0.1, 0.95, 1.0);
          gl.uniform3f(uEmissive, 0.05, 0.55, 0.75);
          gl.drawElements(gl.TRIANGLES, this.ringMesh.count, gl.UNSIGNED_SHORT, 0);
        }
      }

      // 5. Crown on #1 Leader
      if (state.leaderId) {
        const leader = state.snakes.find(s => s.id === state.leaderId && s.alive);
        if (leader) {
          const head = leader.segments[0];
          if (Math.abs(head.x - cx) <= viewRange + 80 && Math.abs(head.z - cz) <= viewRange + 80) {
            this.bindMeshAttributes(this.crownMesh, mPosLoc, mNormLoc);
            const cr = leader.radius * 0.85;
            gl.uniform3f(uTrans, head.x, leader.radius * 2.15 + Math.sin(this.time * 4) * 1.5, head.z);
            gl.uniform3f(uScale, cr, cr, cr);
            gl.uniform1f(uRotY, this.time * 1.8);
            gl.uniform3f(uColor, 1.0, 0.82, 0.15);
            gl.uniform3f(uEmissive, 0.35, 0.25, 0.02);
            gl.uniform1f(uRim, 0.6);
            gl.drawArrays(gl.TRIANGLES, 0, this.crownMesh.count);
          }
        }
      }

      this.renderLabels(labelQueue, state.wallWarning || 0);
    }

    renderLabels(labels, wallWarning) {
      const ctx = this.labelCtx;
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);

      if (wallWarning > 0) {
        const grad = ctx.createRadialGradient(
          this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.35,
          this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.62
        );
        grad.addColorStop(0, 'rgba(255, 30, 70, 0)');
        grad.addColorStop(1, `rgba(255, 30, 70, ${(0.38 * wallWarning).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }

      ctx.font = '700 13px "Cairo", system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (let i = 0; i < labels.length; i++) {
        const l = labels[i];
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(5, 10, 20, 0.82)';
        ctx.strokeText(l.name, l.x, l.y - 6);
        ctx.fillStyle = l.team === 'cyan' ? '#00e5ff'
          : (l.team === 'pink' ? '#ff4081'
          : (l.isLeader ? '#ffd54f' : (l.isPlayer ? '#00e5ff' : '#ffffff')));
        ctx.fillText(l.name, l.x, l.y - 6);

        if (l.signal) {
          ctx.font = '800 14px "Cairo", system-ui, sans-serif';
          ctx.fillStyle = '#ffd54f';
          ctx.strokeText(l.signal, l.x, l.y - 24);
          ctx.fillText(l.signal, l.x, l.y - 24);
          ctx.font = '700 13px "Cairo", system-ui, -apple-system, sans-serif';
        }
      }
      ctx.restore();
    }
  }

  global.Engine3D = Engine3D;
})(window);
