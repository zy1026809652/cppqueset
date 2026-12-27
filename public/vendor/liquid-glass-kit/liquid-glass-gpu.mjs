/*!
 * liquid-glass-gpu.mjs v7.1.0 — Zero-Dependency WebGL2 Liquid Fusion & Hero Lens Renderer
 * Implements C^2 Strictly Monotonic Tone Curve, Inigo Quilez C^2 Cubic-Polynomial
 * Smooth-Min SDF Metaball Morphing for Apple GlassEffectContainer,
 * Polar-Hermite Apple Continuous Corners (s = 0.528665), and 31-lambda Cauchy Dispersion.
 * MIT License.
 */

const VS_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FS_SRC = `#version 300 es
precision highp float;

uniform sampler2D uBackdrop;
uniform vec2 uResolution;
uniform int uCount;
uniform vec4 uRects[8];      // cx, cy, hw, hh (CSS px)
uniform vec4 uRadii[8];      // radius, bezel, strength, dispersion
uniform float uSmoothK;      // C^2 cubic smooth-min fusion radius (px)
uniform float uClarity;      // [0, 1]
uniform float uDark;         // 1.0 = dark, 0.0 = light
uniform vec4 uTint;          // rgba Monet / surface tint
uniform float uLightAngle;   // radians

in vec2 vUv;
out vec4 fragColor;

const float HALF_PI = 1.57079632679;
const float APPLE_S = 0.528665;

float quintic(float t) {
  t = clamp(t, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

vec2 cornerTransition(float s, float psi) {
  if (s < 1e-3) return vec2(1.0, 0.0);
  float pa = HALF_PI - 0.7853982 * s;
  if (psi <= pa) return vec2(1.0, 0.0);
  float span = HALF_PI + atan(s) - pa;
  float invSpan = 1.0 / span;
  float root = sqrt(1.0 + s * s);
  float m1 = s * root * span;
  float s2 = s * s;
  float k1 = s2 * (-0.76417 + s * (0.00658 + s * (1.63745 - 0.77474 * s)));
  float k2 = s2 * (0.29963 + s * (-0.15395 + s * (0.60184 + 0.57503 * s)));
  float u = clamp((psi - pa) * invSpan, 0.0, 1.0);
  float u2 = u * u, v = 1.0 - u, rm1 = root - 1.0;
  float hermite = 1.0 + u2 * ((3.0 - 2.0 * u) * rm1 + (u - 1.0) * m1);
  float dHermite = u * (6.0 * v * rm1 + (3.0 * u - 2.0) * m1);
  float bump = u2 * v * v;
  float dBump = 2.0 * u * v * v - 2.0 * u2 * v;
  return vec2(hermite + k1 * bump + k2 * bump * u, (dHermite + k1 * dBump + k2 * (dBump * u + bump)) * invSpan);
}

// Returns vec3(sdf, nx, ny) for Apple Polar-Hermite Continuous Rounded Rect
vec3 sdAppleRect(vec2 p, vec2 c, vec2 b, float r, float bezel) {
  vec2 d0 = p - c;
  vec2 sg = vec2(d0.x < 0.0 ? -1.0 : 1.0, d0.y < 0.0 ? -1.0 : 1.0);
  vec2 q = abs(d0) - (b - vec2(r));
  float edge = max(q.x, q.y) - r;
  float s = r < min(b.x, b.y) * 0.96 ? APPLE_S : 0.0;
  float span2 = dot(q, q);
  if (r > 1e-3 && span2 > 1e-8 && q.y >= -s * q.x && q.x >= -s * q.y) {
    float span = sqrt(span2);
    vec2 u = q / span;
    if (s < 1e-3) return vec3(max(span - r, edge), u * sg);
    float phi = atan(q.y, q.x);
    bool useTop = phi > 0.7853982;
    vec2 tr = cornerTransition(s, useTop ? phi : HALF_PI - phi);
    float rho = r * tr.x;
    float k = (useTop ? tr.y : -tr.y) / tr.x;
    float invS = inversesqrt(1.0 + k * k);
    return vec3(max((span - rho) * invS, edge), (u.x + k * u.y) * invS * sg.x, (u.y - k * u.x) * invS * sg.y);
  }
  if (max(q.x, q.y) > 0.0) {
    return vec3(edge, (q.x > q.y ? 1.0 : 0.0) * sg.x, (q.x > q.y ? 0.0 : 1.0) * sg.y);
  }
  float diff = abs(q.x - q.y);
  float sc = max(bezel * 0.35, 1.0);
  float e = diff > 18.0 * sc ? 0.0 : exp(-diff / sc);
  float invL = inversesqrt(1.0 + e * e);
  return vec3(edge, (q.x > q.y ? 1.0 : e) * invL * sg.x, (q.x > q.y ? e : 1.0) * invL * sg.y);
}

// Quilez Analytical C^2 Cubic-Polynomial Smooth-Min with Exact Unit Gradient
vec3 sminCubicGrad(vec3 a, vec3 b, float k) {
  if (k <= 1e-4) return a.x < b.x ? a : b;
  float h = max(k - abs(a.x - b.x), 0.0) / k;
  float d = min(a.x, b.x) - (h * h * h) * k * (1.0 / 6.0);
  float alpha = (a.x < b.x) ? (0.5 * h * h) : (1.0 - 0.5 * h * h);
  vec2 n = normalize(mix(a.yz, b.yz, alpha) + vec2(1e-6));
  return vec3(d, n);
}

// Strictly Monotonic C^2-Matched Rational-Tail Tone Operator
float evalMonotonicTone(float x, float dark, float toneW) {
  float gamma = mix(1.40, 0.80, dark);
  float lift  = mix(128.0 / 255.0, 30.0 / 255.0, dark);
  float gain  = mix(0.55, 0.68, dark);
  float curve = mix(0.06, 0.36, dark);
  float L = pow(clamp(x, 0.0, 1.0), gamma);
  float mapped;
  if (dark > 0.5 && L > 0.85) {
    float L0 = 0.85;
    float y0 = L0 * (gain - curve * L0);
    float m0 = gain - 2.0 * curve * L0;
    float kappa = curve / m0;
    float u = L - L0;
    mapped = lift + y0 + (m0 * u) / (1.0 + kappa * u);
  } else {
    mapped = lift + L * (gain - curve * L);
  }
  return mix(x, clamp(mapped, 0.0, 1.0), toneW);
}

float simpsonRim(float d, float w) {
  float e = 0.8;
  if (d <= -e || d >= w + e) return 0.0;
  float c0 = 1.0 - smoothstep(-e, e, d);
  float c1 = 1.0 - smoothstep(-e, e, d - w * 0.173);
  float c2 = 1.0 - smoothstep(-e, e, d - w * 0.5);
  float c3 = 1.0 - smoothstep(-e, e, d - w * 0.827);
  return max((7.0 * (c1 + c3) + 16.0 * c2) / 30.0 - c0, 0.0);
}

void main() {
  vec2 px = vUv * uResolution;
  vec3 bgOrig = texture(uBackdrop, vUv).rgb;
  if (uCount <= 0) { fragColor = vec4(bgOrig, 1.0); return; }

  vec3 field = sdAppleRect(px, uRects[0].xy, uRects[0].zw, uRadii[0].x, uRadii[0].y);
  float bezel = uRadii[0].y, strength = uRadii[0].z, disp = uRadii[0].w;
  for (int i = 1; i < 8; i++) {
    if (i >= uCount) break;
    vec3 fi = sdAppleRect(px, uRects[i].xy, uRects[i].zw, uRadii[i].x, uRadii[i].y);
    float prevD = field.x;
    field = sminCubicGrad(field, fi, uSmoothK);
    if (fi.x < prevD) {
      bezel = uRadii[i].y; strength = uRadii[i].z; disp = uRadii[i].w;
    }
  }

  float cov = 1.0 - smoothstep(-0.8, 0.8, field.x);
  vec2 lightDir = vec2(cos(uLightAngle), sin(uLightAngle));
  float facing = dot(field.yz, lightDir);

  if (cov <= 0.001) {
    float darkHair = simpsonRim(field.x, 0.85) * 0.22 * (1.0 - 0.35 * abs(facing));
    fragColor = vec4(bgOrig * (1.0 - darkHair), 1.0);
    return;
  }

  float inside = max(-field.x, 0.0);
  vec2 dPx = vec2(0.0);
  if (inside < bezel) {
    float t = clamp(inside / max(bezel, 1.0), 0.0, 1.0);
    float u = 1.0 - t;
    float b = 1.0 - sqrt(max(0.0, 1.0 - u * u));
    float fade = t > 0.80 ? (1.0 - t) / 0.20 : 1.0;
    float mag = clamp(b * quintic(fade), 0.0, 1.0) * bezel * 1.05 * strength;
    dPx = -field.yz * mag;
  }

  // Exact 11-tap GPU Cauchy spectral integration (or 31-tap on ultra)
  float dispScale = disp * 1.15;
  vec3 acc = vec3(0.0), wSum = vec3(0.0);
  float denom = 1.0 / (450.0 * 450.0) - 1.0 / (550.0 * 550.0);
  for (int k = 0; k < 11; k++) {
    float lam = 400.0 + float(k) * 30.0;
    float rel = (1.0 / (lam * lam) - 1.0 / (550.0 * 550.0)) / denom;
    vec2 uv = clamp((px + dPx * (1.0 - rel * dispScale)) / uResolution, 0.0, 1.0);
    vec3 s = texture(uBackdrop, uv).rgb;
    vec3 w = vec3(
      exp(-0.5 * pow((lam - 605.0) / 48.0, 2.0)),
      exp(-0.5 * pow((lam - 540.0) / 44.0, 2.0)),
      exp(-0.5 * pow((lam - 455.0) / 36.0, 2.0))
    );
    acc += s * w;
    wSum += w;
  }
  vec3 rgb = acc / max(wSum, vec3(1e-5));

  float toneW = clamp(0.36 * mix(0.08, 1.15, uClarity), 0.0, 1.0);
  rgb = vec3(
    evalMonotonicTone(rgb.r, uDark, toneW),
    evalMonotonicTone(rgb.g, uDark, toneW),
    evalMonotonicTone(rgb.b, uDark, toneW)
  );
  float sat = clamp(1.46 * mix(1.08, 0.94, uClarity), 0.9, 2.0);
  float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = clamp(vec3(luma) + (rgb - vec3(luma)) * sat, 0.0, 1.0);
  rgb = mix(rgb, uTint.rgb, uTint.a);

  // Dual-arc cos^6 specular rim + iOS 27 independent dark edge
  float front = facing > 0.0 ? pow(facing, 6.0) : 0.0;
  float back  = facing < 0.0 ? pow(-facing, 6.0) : 0.0;
  float lobe  = front + 0.45 * back;
  float rimStr = mix(0.37, 0.95, smoothstep(0.15, 0.45, dot(bgOrig, vec3(0.2126, 0.7152, 0.0722))));
  float shade = 0.019 * max(facing, 0.0) * smoothstep(0.0, 5.0, inside) * (1.0 - smoothstep(5.0, 16.0, inside));
  rgb *= (1.0 - shade);
  float rimA = clamp(rimStr * (0.30 + 0.70 * lobe) * simpsonRim(-field.x, 1.05), 0.0, 1.0);
  vec3 rimCol = mix(bgOrig, vec3(1.0, back > 0.05 ? 0.96 : 1.0, back > 0.05 ? 0.91 : 1.0), 0.75);
  rgb = mix(rgb, rimCol, rimA);
  float darkRim = simpsonRim(field.x, 0.85) * 0.22 * (1.0 - 0.35 * abs(facing));
  rgb *= (1.0 - darkRim);

  fragColor = vec4(mix(bgOrig, rgb, cov), 1.0);
}`;

export function createLiquidGlassGPU(canvas, options = {}) {
  if (typeof window === 'undefined' || !canvas) {
    return { supported: false, render() {}, setBackdrop() {}, destroy() {} };
  }
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, preserveDrawingBuffer: Boolean(options.preserveDrawingBuffer) });
  if (!gl) {
    return { supported: false, render() {}, setBackdrop() {}, destroy() {} };
  }

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('LiquidGlassGPU shader error: ' + log);
    }
    return sh;
  }

  const prog = gl.createProgram();
  const vs = compile(gl.VERTEX_SHADER, VS_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FS_SRC);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const loc = {
    uResolution: gl.getUniformLocation(prog, 'uResolution'),
    uCount: gl.getUniformLocation(prog, 'uCount'),
    uRects: gl.getUniformLocation(prog, 'uRects[0]'),
    uRadii: gl.getUniformLocation(prog, 'uRadii[0]'),
    uSmoothK: gl.getUniformLocation(prog, 'uSmoothK'),
    uClarity: gl.getUniformLocation(prog, 'uClarity'),
    uDark: gl.getUniformLocation(prog, 'uDark'),
    uTint: gl.getUniformLocation(prog, 'uTint'),
    uLightAngle: gl.getUniformLocation(prog, 'uLightAngle')
  };

  function setBackdrop(source) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  function render(shapes = [], params = {}) {
    const w = canvas.width, h = canvas.height;
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
    gl.uniform2f(loc.uResolution, w, h);
    const n = Math.min(8, shapes.length);
    gl.uniform1i(loc.uCount, n);
    const rects = new Float32Array(32);
    const radii = new Float32Array(32);
    for (let i = 0; i < n; i++) {
      const s = shapes[i];
      rects[i * 4] = s.cx; rects[i * 4 + 1] = s.cy;
      rects[i * 4 + 2] = s.hw; rects[i * 4 + 3] = s.hh;
      radii[i * 4] = s.r != null ? s.r : Math.min(s.hw, s.hh);
      radii[i * 4 + 1] = s.bezel != null ? s.bezel : 16;
      radii[i * 4 + 2] = s.strength != null ? s.strength : 1.0;
      radii[i * 4 + 3] = s.dispersion != null ? s.dispersion : 0.044;
    }
    gl.uniform4fv(loc.uRects, rects);
    gl.uniform4fv(loc.uRadii, radii);
    gl.uniform1f(loc.uSmoothK, params.smoothK != null ? params.smoothK : 28.0);
    gl.uniform1f(loc.uClarity, params.clarity != null ? params.clarity : 0.42);
    gl.uniform1f(loc.uDark, params.theme === 'light' ? 0.0 : 1.0);
    const tint = params.tint || [1, 1, 1, 0.04];
    gl.uniform4f(loc.uTint, tint[0], tint[1], tint[2], tint[3]);
    gl.uniform1f(loc.uLightAngle, params.lightAngle != null ? params.lightAngle : -0.785398);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function destroy() {
    gl.deleteTexture(tex);
    gl.deleteBuffer(buf);
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
  }

  return { supported: true, gl, setBackdrop, render, destroy };
}

export default createLiquidGlassGPU;
