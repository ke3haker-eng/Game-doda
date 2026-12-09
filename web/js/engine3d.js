(function (global) {
  'use strict';

  // Minimal 4x4 Matrix math (Column-major for WebGL)
  const Mat4 = {
    create() {
      return new Float32Array(16);
    },
    identity(out) {
      out.fill(0);
      out[0] = out[5] = out[10] = out[15] = 1;
      return out;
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
    constructor(glCanvas, labelCanvas) {
      this.canvas = glCanvas;
      this.labelCanvas = labelCanvas;
      this.labelCtx = labelCanvas ? labelCanvas.getContext('2d') : null;
      this.gl = glCanvas.getContext('webgl', {
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance'
      }) || glCanvas.getContext('experimental-webgl');

      this.width = 1;
      this.height = 1;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.darkMode = true;

      this.projMatrix = Mat4.create();
      this.viewMatrix = Mat4.create();
      this.vpMatrix = Mat4.create();

      this.camPos = [0, 260, 115];
      this.camTarget = [0, 0, 0];
      this.camZoom = 1.0;

      this.time = 0;
      this.initGL();
    }

    initGL() {
      const gl = this.gl;
      if (!gl) return;

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);

      // 1. Arena Floor Shader (Hexagonal Grid + Glowing Boundary)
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
        precision mediump float;
        varying vec3 vWorldPos;
        uniform float uRadius;
        uniform float uTime;
        uniform float uDark;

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

          float dist = length(vWorldPos.xz);
          float radial = clamp(dist / uRadius, 0.0, 1.2);

          vec3 baseDark = mix(vec3(0.045, 0.075, 0.14), vec3(0.02, 0.035, 0.07), radial);
          vec3 lineDark = vec3(0.0, 0.72, 0.92) * 0.22;

          vec3 baseLight = mix(vec3(0.70, 0.87, 0.92), vec3(0.55, 0.77, 0.84), radial);
          vec3 lineLight = vec3(0.92, 0.98, 1.0) * 0.32;

          vec3 baseCol = mix(baseLight, baseDark, uDark);
          vec3 lineCol = mix(lineLight, lineDark, uDark);
          vec3 col = baseCol + lineCol * hexEdge;

          // Subtle hex center highlight
          float hexFill = smoothstep(0.48, 0.1, d) * 0.035;
          col += mix(vec3(1.0), vec3(0.0, 0.85, 1.0), uDark) * hexFill;

          // Arena Perimeter Neon Ring
          float ringDist = abs(dist - uRadius);
          float ring = exp(-ringDist * 0.085) * (0.85 + 0.15 * sin(uTime * 4.0));
          vec3 ringColor = mix(vec3(1.0, 0.22, 0.35), vec3(0.0, 0.95, 1.0), step(dist, uRadius) * 0.35);
          col = mix(col, ringColor, clamp(ring, 0.0, 1.0));

          // Outside arena void
          if (dist > uRadius) {
            float outsideFade = smoothstep(uRadius, uRadius + 80.0, dist);
            vec3 voidCol = mix(vec3(0.32, 0.45, 0.52), vec3(0.015, 0.02, 0.04), uDark);
            col = mix(col, voidCol, outsideFade * 0.88);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `;
      this.floorProg = this.createProgram(floorVS, floorFS);

      // 2. 3D Lit Mesh Shader (Blinn-Phong + Specular + Rim + Emissive)
      const meshVS = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        uniform mat4 uVP;
        uniform vec3 uTranslation;
        uniform vec3 uScale;
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vec3 worldPos = aPos * uScale + uTranslation;
          vWorldPos = worldPos;
          vNormal = normalize(aNorm / max(uScale, vec3(0.001)));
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

        void main() {
          vec3 N = normalize(vNormal);
          vec3 L = normalize(vec3(0.38, 0.88, 0.42));
          vec3 V = normalize(uCamPos - vWorldPos);
          vec3 H = normalize(L + V);

          float diff = max(dot(N, L), 0.0);
          float backDiff = max(dot(N, vec3(-0.4, 0.3, -0.5)), 0.0) * 0.25;
          float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.58;
          float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6) * uRim;

          float ambient = mix(0.48, 0.32, uDark);
          vec3 lit = uColor * (ambient + diff * 0.72 + backDiff) + vec3(1.0) * spec;
          lit += uColor * rim + uEmissive;

          gl_FragColor = vec4(lit, 1.0);
        }
      `;
      this.meshProg = this.createProgram(meshVS, meshFS);

      this.floorMesh = this.buildPlane(7200);
      this.sphereMesh = this.buildSphere(16, 12);
      this.crownMesh = this.buildCrown();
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
        -h, 0, -h,
        -h, 0,  h,
         h, 0,  h,
        -h, 0, -h,
         h, 0,  h,
         h, 0, -h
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
        positions.push(...p0, ...p2, ...p1);
        normals.push(nx, 0.3, nz, nx, 0.3, nz, nx, 0.3, nz);
        // Back face so visible from all angles
        positions.push(...p0, ...p1, ...p2);
        normals.push(-nx, 0.3, -nz, -nx, 0.3, -nz, -nx, 0.3, -nz);
      }
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

      return { posBuf, normBuf, count: positions.length / 3 };
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = this.canvas.clientWidth || window.innerWidth;
      const h = this.canvas.clientHeight || window.innerHeight;
      if (this.width !== w || this.height !== h) {
        this.width = w;
        this.height = h;
        this.canvas.width = Math.floor(w * this.dpr);
        this.canvas.height = Math.floor(h * this.dpr);
        if (this.labelCanvas) {
          this.labelCanvas.width = Math.floor(w * this.dpr);
          this.labelCanvas.height = Math.floor(h * this.dpr);
        }
      }
      if (this.gl) {
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    setDarkMode(isDark) {
      this.darkMode = !!isDark;
    }

    updateCamera(targetX, targetZ, zoom, dt) {
      const lerp = 1 - Math.exp(-8 * dt);
      this.camTarget[0] += (targetX - this.camTarget[0]) * lerp;
      this.camTarget[2] += (targetZ - this.camTarget[2]) * lerp;
      this.camZoom += (zoom - this.camZoom) * (1 - Math.exp(-3 * dt));

      const height = 430 * this.camZoom;
      const zOffset = 185 * this.camZoom;
      this.camPos[0] = this.camTarget[0];
      this.camPos[1] = height;
      this.camPos[2] = this.camTarget[2] + zOffset;

      const aspect = this.width / Math.max(1, this.height);
      Mat4.perspective(this.projMatrix, (48 * Math.PI) / 180, aspect, 10, 4500);
      Mat4.lookAt(this.viewMatrix, this.camPos, this.camTarget, [0, 1, 0]);
      Mat4.multiply(this.vpMatrix, this.projMatrix, this.viewMatrix);
    }

    projectToScreen(wx, wy, wz) {
      const m = this.vpMatrix;
      const x = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
      const y = m[1] * wx + m[5] * wy + m[9] * wz + m[13];
      const w = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
      if (w <= 0.01) return null;
      const ndcX = x / w;
      const ndcY = y / w;
      return {
        x: (ndcX * 0.5 + 0.5) * this.width,
        y: (0.5 - ndcY * 0.5) * this.height
      };
    }

    render(state, dt) {
      const gl = this.gl;
      if (!gl) return;
      this.time += dt;
      this.resize();

      const darkVal = this.darkMode ? 1.0 : 0.0;
      if (this.darkMode) {
        gl.clearColor(0.02, 0.03, 0.06, 1.0);
      } else {
        gl.clearColor(0.45, 0.65, 0.75, 1.0);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 1. Draw Arena Floor
      gl.useProgram(this.floorProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.floorMesh.buf);
      const fPosLoc = gl.getAttribLocation(this.floorProg, 'aPos');
      gl.enableVertexAttribArray(fPosLoc);
      gl.vertexAttribPointer(fPosLoc, 3, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.floorProg, 'uVP'), false, this.vpMatrix);
      gl.uniform1f(gl.getUniformLocation(this.floorProg, 'uRadius'), state.arenaRadius);
      gl.uniform1f(gl.getUniformLocation(this.floorProg, 'uTime'), this.time);
      gl.uniform1f(gl.getUniformLocation(this.floorProg, 'uDark'), darkVal);
      gl.drawArrays(gl.TRIANGLES, 0, this.floorMesh.count);

      // 2. Setup 3D Mesh Shader for Spheres (Pellets, Snakes, Particles)
      gl.useProgram(this.meshProg);
      const mPosLoc = gl.getAttribLocation(this.meshProg, 'aPos');
      const mNormLoc = gl.getAttribLocation(this.meshProg, 'aNorm');
      const uVP = gl.getUniformLocation(this.meshProg, 'uVP');
      const uTrans = gl.getUniformLocation(this.meshProg, 'uTranslation');
      const uScale = gl.getUniformLocation(this.meshProg, 'uScale');
      const uColor = gl.getUniformLocation(this.meshProg, 'uColor');
      const uEmissive = gl.getUniformLocation(this.meshProg, 'uEmissive');
      const uCamPos = gl.getUniformLocation(this.meshProg, 'uCamPos');
      const uDark = gl.getUniformLocation(this.meshProg, 'uDark');
      const uRim = gl.getUniformLocation(this.meshProg, 'uRim');

      gl.uniformMatrix4fv(uVP, false, this.vpMatrix);
      gl.uniform3fv(uCamPos, this.camPos);
      gl.uniform1f(uDark, darkVal);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereMesh.posBuf);
      gl.enableVertexAttribArray(mPosLoc);
      gl.vertexAttribPointer(mPosLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.sphereMesh.normBuf);
      gl.enableVertexAttribArray(mNormLoc);
      gl.vertexAttribPointer(mNormLoc, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphereMesh.idxBuf);

      const viewRange = 650 * this.camZoom;
      const cx = this.camTarget[0];
      const cz = this.camTarget[2];

      // Draw Pellets (cull off-screen)
      gl.uniform1f(uRim, 0.35);
      for (let i = 0; i < state.pellets.length; i++) {
        const p = state.pellets[i];
        if (Math.abs(p.x - cx) > viewRange || Math.abs(p.z - cz) > viewRange) continue;
        const pulse = 1.0 + 0.16 * Math.sin(this.time * 5.0 + p.phase);
        const r = p.radius * pulse;
        const bob = r + 2.5 + Math.sin(this.time * 3.5 + p.phase) * 1.8;
        gl.uniform3f(uTrans, p.x, bob, p.z);
        gl.uniform3f(uScale, r, r, r);
        gl.uniform3fv(uColor, p.color);
        gl.uniform3f(uEmissive, p.color[0] * 0.42, p.color[1] * 0.42, p.color[2] * 0.42);
        gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
      }

      // Draw Particles
      gl.uniform1f(uRim, 0.2);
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

      // Draw Snakes
      const labelQueue = [];
      for (let sIdx = 0; sIdx < state.snakes.length; sIdx++) {
        const s = state.snakes[sIdx];
        if (!s.alive) continue;

        const segs = s.segments;
        const r = s.radius;
        const boostGlow = s.boosting ? 0.35 : 0.0;
        gl.uniform1f(uRim, s.boosting ? 0.85 : 0.28);

        // Draw body segments from tail to head
        for (let i = segs.length - 1; i >= 1; i--) {
          const seg = segs[i];
          if (Math.abs(seg.x - cx) > viewRange + 80 || Math.abs(seg.z - cz) > viewRange + 80) continue;
          const taper = i > segs.length - 5 ? 0.62 + 0.38 * ((segs.length - i) / 5) : 1.0;
          const sr = r * taper;
          const col = s.getSegmentColor(i, this.time);
          gl.uniform3f(uTrans, seg.x, sr * 0.92, seg.z);
          gl.uniform3f(uScale, sr, sr * 0.9, sr);
          gl.uniform3fv(uColor, col);
          gl.uniform3f(uEmissive, col[0] * boostGlow, col[1] * boostGlow, col[2] * boostGlow);
          gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
        }

        // Draw Head
        const head = segs[0];
        if (Math.abs(head.x - cx) <= viewRange + 80 && Math.abs(head.z - cz) <= viewRange + 80) {
          const hr = r * 1.12;
          const hCol = s.getSegmentColor(0, this.time);
          gl.uniform3f(uTrans, head.x, hr * 0.95, head.z);
          gl.uniform3f(uScale, hr, hr * 0.92, hr);
          gl.uniform3fv(uColor, hCol);
          gl.uniform3f(uEmissive, hCol[0] * (boostGlow + 0.08), hCol[1] * (boostGlow + 0.08), hCol[2] * (boostGlow + 0.08));
          gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);

          // Draw 3D Eyes
          const cosA = Math.cos(s.angle);
          const sinA = Math.sin(s.angle);
          const eyeFwd = hr * 0.62;
          const eyeSide = hr * 0.48;
          const eyeY = hr * 1.38;
          const eyeR = hr * 0.34;
          const pupilR = eyeR * 0.56;

          for (let side = -1; side <= 1; side += 2) {
            const ex = head.x + cosA * eyeFwd - sinA * eyeSide * side;
            const ez = head.z + sinA * eyeFwd + cosA * eyeSide * side;
            // White sclera
            gl.uniform3f(uTrans, ex, eyeY, ez);
            gl.uniform3f(uScale, eyeR, eyeR, eyeR);
            gl.uniform3f(uColor, 0.98, 0.98, 1.0);
            gl.uniform3f(uEmissive, 0.15, 0.15, 0.15);
            gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);

            // Dark pupil
            const px = ex + cosA * (eyeR * 0.45);
            const pz = ez + sinA * (eyeR * 0.45);
            gl.uniform3f(uTrans, px, eyeY + eyeR * 0.1, pz);
            gl.uniform3f(uScale, pupilR, pupilR, pupilR);
            gl.uniform3f(uColor, 0.05, 0.06, 0.09);
            gl.uniform3f(uEmissive, 0.0, 0.0, 0.0);
            gl.drawElements(gl.TRIANGLES, this.sphereMesh.count, gl.UNSIGNED_SHORT, 0);
          }

          // Queue name label
          const screenPos = this.projectToScreen(head.x, hr * 2.4, head.z);
          if (screenPos) {
            labelQueue.push({
              x: screenPos.x,
              y: screenPos.y,
              name: s.name,
              isLeader: s.id === state.leaderId,
              isPlayer: s.id === state.playerId
            });
          }
        }
      }

      // Draw 3D Crown on #1 Leader
      if (state.leaderId) {
        const leader = state.snakes.find(s => s.id === state.leaderId && s.alive);
        if (leader) {
          const head = leader.segments[0];
          if (Math.abs(head.x - cx) <= viewRange + 80 && Math.abs(head.z - cz) <= viewRange + 80) {
            gl.bindBuffer(gl.ARRAY_BUFFER, this.crownMesh.posBuf);
            gl.vertexAttribPointer(mPosLoc, 3, gl.FLOAT, false, 0, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.crownMesh.normBuf);
            gl.vertexAttribPointer(mNormLoc, 3, gl.FLOAT, false, 0, 0);

            const cr = leader.radius * 0.85;
            gl.uniform3f(uTrans, head.x, leader.radius * 2.15 + Math.sin(this.time * 4) * 1.5, head.z);
            gl.uniform3f(uScale, cr, cr, cr);
            gl.uniform3f(uColor, 1.0, 0.82, 0.15);
            gl.uniform3f(uEmissive, 0.35, 0.25, 0.02);
            gl.uniform1f(uRim, 0.6);
            gl.drawArrays(gl.TRIANGLES, 0, this.crownMesh.count);
          }
        }
      }

      // Draw 2D Nameplates
      this.renderLabels(labelQueue);
    }

    renderLabels(labels) {
      const ctx = this.labelCtx;
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);
      ctx.font = '700 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      for (let i = 0; i < labels.length; i++) {
        const l = labels[i];
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(5, 10, 20, 0.82)';
        ctx.strokeText(l.name, l.x, l.y - 6);
        ctx.fillStyle = l.isLeader ? '#ffd54f' : (l.isPlayer ? '#00e5ff' : '#ffffff');
        ctx.fillText(l.name, l.x, l.y - 6);
      }
      ctx.restore();
    }
  }

  global.Engine3D = Engine3D;
})(window);
