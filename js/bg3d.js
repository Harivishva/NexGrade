/**
 * NexGrade - 3D Gradient & Interactive Parallax Background Engine
 * WebGL terrain for dark and light modes. Three.js is only downloaded when the
 * scene will be shown; otherwise the CSS gradient (.no-3d in styles.css) is used.
 */

(function () {
  'use strict';

  const THEME_PALETTES = {
    dark: {
      bg: 0x080a18, hills: 0x0d0f28, wires: 0x8b5cf6, wireOpacity: 0.34,
      stars: 0xd9d6ff, starOpacity: 0.75, glows: [0x6366f1, 0xec4899, 0x22a5d8], glowOpacity: 0.26
    },
    light: {
      bg: 0xf5f4ff, hills: 0xeae8ff, wires: 0x7c6cf0, wireOpacity: 0.26,
      stars: 0x8f86d8, starOpacity: 0.5, glows: [0xa5a8ff, 0xf9a8d4, 0x93d5f5], glowOpacity: 0.5
    }
  };

  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const THREE_INTEGRITY = 'sha384-CI3ELBVUz9XQO+97x6nwMDPosPR5XvsxW2ua7N1Xeygeh1IxtgqtCkGfQY9WWdHu';

  let canvas, scene, camera, renderer;
  let hills, wires, stars, glows;
  let mouseX = 0, mouseY = 0;
  let targetMouseX = 0, targetMouseY = 0;
  let windowHalfX = window.innerWidth / 2;
  let windowHalfY = window.innerHeight / 2;

  function shouldRender3D() {
    return window.matchMedia('(min-width: 768px)').matches
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      && !(navigator.connection && navigator.connection.saveData);
  }

  function useGradientOnly() {
    document.documentElement.classList.add('no-3d');
  }

  function initEngine() {
    canvas = document.getElementById('bg-3d-canvas');
    if (!canvas || !shouldRender3D()) {
      useGradientOnly();
      return;
    }

    const script = document.createElement('script');
    script.src = THREE_URL;
    script.integrity = THREE_INTEGRITY;
    script.crossOrigin = 'anonymous';
    script.onerror = useGradientOnly;
    script.onload = startScene;
    document.head.append(script);
  }

  function startScene() {
    try {
      initThreeScene();
    } catch (error) {
      console.warn('WebGL is unavailable, using the gradient background.', error);
      useGradientOnly();
      return;
    }

    window.addEventListener('resize', onWindowResize);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('touchmove', onTouchMove, { passive: true });
  }

  // A soft round dot, used for the stars and the glows
  function createDotTexture() {
    const dot = document.createElement('canvas');
    dot.width = dot.height = 128;
    const context = dot.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    gradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
    gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.1)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(dot);
  }

  function initThreeScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color();
    scene.fog = new THREE.FogExp2(0x000000, 0.016);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);

    // Neon hills: a wireframe over a dark surface that hides the wires behind it
    const hillGeometry = new THREE.PlaneGeometry(150, 120, 50, 40);
    hills = new THREE.Mesh(hillGeometry, new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
    }));
    wires = new THREE.Mesh(hillGeometry, new THREE.MeshBasicMaterial({ wireframe: true, transparent: true }));
    [hills, wires].forEach(mesh => {
      mesh.rotation.x = -Math.PI / 2.8;
      mesh.position.y = -21;
      scene.add(mesh);
    });

    const dotTexture = createDotTexture();

    // Glows drifting behind the hills
    glows = [[-28, 16, -20, 64], [28, 10, -26, 76], [0, 30, -34, 58]].map(([x, y, z, size]) => {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dotTexture, transparent: true, depthWrite: false, fog: false
      }));
      glow.position.set(x, y, z);
      glow.scale.set(size, size, 1);
      glow.userData = { x, y };
      scene.add(glow);
      return glow;
    });

    const starPositions = new Float32Array(260 * 3);
    for (let i = 0; i < starPositions.length; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 160;
      starPositions[i + 1] = (Math.random() - 0.5) * 100;
      starPositions[i + 2] = -10 - Math.random() * 60; // always behind the content
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({
      map: dotTexture, size: 0.8, transparent: true, depthWrite: false, fog: false
    }));
    scene.add(stars);

    window.switch3DTheme(document.documentElement.dataset.theme);
    animate(performance.now());
  }

  function animate(timestamp) {
    requestAnimationFrame(animate);
    const time = timestamp * 0.0008;

    // Smooth mouse parallax
    mouseX += (targetMouseX - mouseX) * 0.04;
    mouseY += (targetMouseY - mouseY) * 0.04;
    camera.position.set(mouseX * 0.012, -15 - mouseY * 0.01, 35);
    camera.lookAt(0, 0, 0);

    const position = hills.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      position.setZ(i, Math.sin(position.getX(i) * 0.15 + time * 1.5) * 2.4
        + Math.cos(position.getY(i) * 0.15 + time * 1.2) * 2.4);
    }
    position.needsUpdate = true;

    glows.forEach((glow, i) => {
      glow.position.x = glow.userData.x + Math.sin(time * 0.6 + i * 2) * 6;
      glow.position.y = glow.userData.y + Math.cos(time * 0.8 + i * 2) * 4;
    });
    stars.rotation.z = time * 0.012;

    renderer.render(scene, camera);
  }

  // Called by the theme button. Does nothing when the 3D scene is not in use.
  window.switch3DTheme = function (themeName) {
    if (!stars) return;
    const palette = THEME_PALETTES[themeName === 'light' ? 'light' : 'dark'];
    scene.background.setHex(palette.bg);
    scene.fog.color.setHex(palette.bg);
    hills.material.color.setHex(palette.hills);
    wires.material.color.setHex(palette.wires);
    wires.material.opacity = palette.wireOpacity;
    stars.material.color.setHex(palette.stars);
    stars.material.opacity = palette.starOpacity;
    glows.forEach((glow, i) => {
      glow.material.color.setHex(palette.glows[i]);
      glow.material.opacity = palette.glowOpacity;
    });
  };

  function onWindowResize() {
    windowHalfX = window.innerWidth / 2;
    windowHalfY = window.innerHeight / 2;

    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  function onMouseMove(event) {
    targetMouseX = event.clientX - windowHalfX;
    targetMouseY = event.clientY - windowHalfY;
  }

  function onTouchMove(event) {
    if (event.touches.length > 0) {
      targetMouseX = event.touches[0].clientX - windowHalfX;
      targetMouseY = event.touches[0].clientY - windowHalfY;
    }
  }

  initEngine();
})();
