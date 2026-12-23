import { THREE as T } from '/client/kit/three.js';

// Keep the HTML interface at desktop resolution. Only scale the 3D drawing buffer.
export function display(root, report) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
  if (!context)
    throw new Error('This game needs WebGL 2. Enable graphics acceleration and restart your browser.');
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const software =
    !!info &&
    /swiftshader|llvmpipe|softpipe|basic render driver/i.test(
      context.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  const renderer = new T.WebGLRenderer({ canvas, context });
  canvas.style.cssText = 'width:100%;height:100%;display:block';
  root.append(canvas);
  const scene = new T.Scene();
  scene.background = new T.Color(0x9ce2fa);
  scene.fog = new T.Fog(0x9ce2fa, 28, 94);
  const camera = new T.PerspectiveCamera(53, 1, 0.05, 500);
  const sun = new T.DirectionalLight(0xfff4e0, 1.6);
  scene.add(new T.HemisphereLight(0xffffff, 0x55606e, 1.6), sun);

  let fast = false,
    width = 0,
    height = 0,
    scale = 1;
  let frames = 0,
    start = 0,
    slow = 0,
    smooth = 0,
    fps = null;
  function resize() {
    width = root.clientWidth;
    height = root.clientHeight;
    if (!width || !height) return;
    const budget = software ? 960 * 540 : 1920 * 1080;
    const base = Math.min(devicePixelRatio || 1, software ? 1 : 2, Math.sqrt(budget / (width * height)));
    const ratio = base * (fast ? 0.6 : scale);
    renderer.setSize(Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio)), false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();

  function reset() {
    start = frames = slow = smooth = 0;
  }
  document.addEventListener('visibilitychange', reset);
  function update() {
    report(fps, fast, software, canvas.width, canvas.height);
  }

  return {
    canvas,
    camera,
    scene,
    sun,
    software,
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    toggle() {
      fast = !fast;
      reset();
      resize();
      update();
    },
    // Sample actual draw submissions over wall time, including skipped frames and stalls.
    sample(now) {
      if (!start) start = now;
      const elapsed = now - start;
      if (elapsed < 1000) return;
      fps = Math.round((frames * 1000) / elapsed);
      frames = 0;
      start = now;
      if (!fast) {
        slow = fps < 42 ? slow + 1 : 0;
        smooth = fps >= 57 ? smooth + 1 : 0;
        if (slow >= 2 || smooth >= 6) {
          const next = Math.max(0.7, Math.min(1, scale + (slow ? -0.15 : 0.075)));
          slow = smooth = 0;
          if (scale !== next) {
            scale = next;
            resize();
          }
        }
      }
      update();
    },
    render() {
      renderer.render(scene, camera);
      frames++;
    },
    destroy() {
      document.removeEventListener('visibilitychange', reset);
      observer.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
