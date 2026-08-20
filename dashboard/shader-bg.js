(function () {
  const canvas = document.getElementById("shader-canvas");
  if (!canvas) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return; // leave the plain page background in place

  function syncSize() {
    const w = canvas.clientWidth || 1280;
    const h = canvas.clientHeight || 720;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(syncSize).observe(canvas);
  }
  syncSize();

  const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
  if (!gl) return; // no WebGL support: plain page background stays visible

  const vs = `attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

  // Drifting soft color blobs using the four company brand hues.
  const fs = `precision highp float;
uniform float u_time;
uniform vec2 u_resolution;
uniform float u_intensity;

void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float time = u_time * 0.15;

    vec3 colorNotion   = vec3(0.165, 0.471, 0.839); // #2a78d6
    vec3 colorSupabase = vec3(0.922, 0.408, 0.204); // #eb6834
    vec3 colorLinear   = vec3(0.106, 0.686, 0.478); // #1baf7a
    vec3 colorVercel   = vec3(0.929, 0.631, 0.000); // #eda100

    float n1 = sin(uv.x * 2.0 + time) * cos(uv.y * 3.0 - time);
    float n2 = sin(uv.y * 2.5 - time * 0.8) * cos(uv.x * 1.5 + time);
    float n3 = sin(length(uv - vec2(0.5)) * 4.0 + time);

    vec3 finalColor = mix(colorNotion, colorSupabase, n1 * 0.5 + 0.5);
    finalColor = mix(finalColor, colorLinear, n2 * 0.5 + 0.5);
    finalColor = mix(finalColor, colorVercel, n3 * 0.3 + 0.3);

    gl_FragColor = vec4(finalColor * u_intensity, 1.0);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(program);
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uTime = gl.getUniformLocation(program, "u_time");
  const uRes = gl.getUniformLocation(program, "u_resolution");
  const uIntensity = gl.getUniformLocation(program, "u_intensity");

  function isDark() {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark") return true;
    if (attr === "light") return false;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  function render(t) {
    if (typeof ResizeObserver === "undefined") syncSize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (uTime) gl.uniform1f(uTime, t * 0.001);
    if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
    if (uIntensity) gl.uniform1f(uIntensity, isDark() ? 0.1 : 0.06);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
})();
