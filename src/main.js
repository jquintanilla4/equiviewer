import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const canvas = document.getElementById('viewer');
const fileInput = document.getElementById('imageInput');
const statusLabel = document.getElementById('status');
const snapshotBtn = document.getElementById('snapshotBtn');
const viewerWrapper = document.querySelector('.viewer-wrapper');
const resizeHandle = viewerWrapper?.querySelector('.resize-handle');

const VIEWER_ASPECT = 16 / 9;
const DEFAULT_VIEWER_WIDTH = 960;
const MIN_VIEWER_WIDTH = 320;

let userPreferredWidth = null;

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 1000);
camera.position.set(0, 0, 0.01);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.rotateSpeed = -0.25;
controls.minDistance = 0.01;
controls.maxDistance = 0.01;
controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI;
controls.target.set(0, 0, 0);
controls.update();

const sphereGeometry = new THREE.SphereGeometry(500, 128, 64);
sphereGeometry.scale(-1, 1, 1);
const sphereMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
});
const sphere = new THREE.Mesh(sphereGeometry, sphereMaterial);
scene.add(sphere);

const loader = new THREE.TextureLoader();
let currentTexture = null;

function setStatus(message, { isSaved = false } = {}) {
  if (!statusLabel) {
    return;
  }

  statusLabel.textContent = message;
  statusLabel.classList.toggle('status--saved', isSaved);
}

function getMaxViewerWidth() {
  if (!document.body) {
    return Math.max(MIN_VIEWER_WIDTH, window.innerWidth);
  }

  const styles = window.getComputedStyle(document.body);
  const paddingLeft = parseFloat(styles.paddingLeft) || 0;
  const paddingRight = parseFloat(styles.paddingRight) || 0;
  const availableWidth = window.innerWidth - paddingLeft - paddingRight;
  return Math.max(MIN_VIEWER_WIDTH, availableWidth);
}

function applyViewerSize(width, { remember = false } = {}) {
  if (!viewerWrapper) {
    return;
  }

  const maxWidth = getMaxViewerWidth();
  const normalizedWidth = Math.max(width, MIN_VIEWER_WIDTH);
  const clampedWidth = Math.min(normalizedWidth, maxWidth);

  viewerWrapper.style.width = `${clampedWidth}px`;
  viewerWrapper.style.height = `${clampedWidth / VIEWER_ASPECT}px`;

  if (remember) {
    userPreferredWidth = normalizedWidth;
  }

  resizeRendererToDisplaySize();
}

if (viewerWrapper) {
  const initialWidth = Math.min(DEFAULT_VIEWER_WIDTH, getMaxViewerWidth());
  applyViewerSize(initialWidth);
}

if (resizeHandle && viewerWrapper) {
  let isResizing = false;
  let resizeStartX = 0;
  let resizeStartWidth = 0;

  const endResize = (event) => {
    if (!isResizing) {
      return;
    }

    isResizing = false;
    viewerWrapper.classList.remove('is-resizing');

    try {
      resizeHandle.releasePointerCapture(event.pointerId);
    } catch (error) {
      // Pointer might already be released; no action needed.
    }
  };

  resizeHandle.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    resizeHandle.setPointerCapture(event.pointerId);
    isResizing = true;
    resizeStartX = event.clientX;
    resizeStartWidth = viewerWrapper.getBoundingClientRect().width;
    viewerWrapper.classList.add('is-resizing');
  });

  resizeHandle.addEventListener('pointermove', (event) => {
    if (!isResizing) {
      return;
    }

    const deltaX = event.clientX - resizeStartX;
    const targetWidth = resizeStartWidth + deltaX;
    applyViewerSize(targetWidth, { remember: true });
  });

  resizeHandle.addEventListener('pointerup', endResize);
  resizeHandle.addEventListener('pointercancel', endResize);
}

function resizeRendererToDisplaySize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (height === 0) {
    return false;
  }

  const needResize = canvas.width !== width || canvas.height !== height;

  if (needResize) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  return needResize;
}

function render() {
  resizeRendererToDisplaySize();
  controls.update();
  renderer.render(scene, camera);
}

function animate() {
  requestAnimationFrame(animate);
  render();
}

animate();

async function loadTextureFromFile(file) {
  const blobUrl = URL.createObjectURL(file);
  try {
    const texture = await loader.loadAsync(blobUrl);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

fileInput.addEventListener('change', async (event) => {
  const [file] = event.target.files;
  if (!file) {
    return;
  }

  setStatus('Loading image…');
  snapshotBtn.disabled = true;

  try {
    const texture = await loadTextureFromFile(file);

    if (currentTexture) {
      currentTexture.dispose();
    }

    currentTexture = texture;
    sphere.material.map = texture;
    sphere.material.color.setHex(0xffffff);
    sphere.material.needsUpdate = true;

    setStatus(`Loaded ${file.name}`);
    snapshotBtn.disabled = false;
  } catch (error) {
    console.error('Failed to load texture', error);
    setStatus('Failed to load image');
    snapshotBtn.disabled = true;
  }
});

window.addEventListener('resize', () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const fallbackWidth = Math.min(DEFAULT_VIEWER_WIDTH, getMaxViewerWidth());
  const targetWidth = userPreferredWidth ?? fallbackWidth;
  applyViewerSize(targetWidth);
});

snapshotBtn.addEventListener('click', () => {
  if (!currentTexture) {
    return;
  }

  setStatus('Preparing snapshot…');

  try {
    render();

    const sourceImage = currentTexture.image;
    const sourceWidth = typeof sourceImage?.width === 'number' ? sourceImage.width : canvas.width;
    const sourceHeight = typeof sourceImage?.height === 'number' ? sourceImage.height : canvas.height;
    const viewerAspect = canvas.clientWidth && canvas.clientHeight
      ? canvas.clientWidth / canvas.clientHeight
      : VIEWER_ASPECT;
    const maxHeightByWidth = sourceWidth / viewerAspect;
    const targetHeight = Math.max(1, Math.floor(Math.min(sourceHeight, maxHeightByWidth)));
    const targetWidth = Math.max(1, Math.min(sourceWidth, Math.round(targetHeight * viewerAspect)));
    const targetAspect = targetWidth / targetHeight;

    const prevPixelRatio = renderer.getPixelRatio();
    const prevSize = new THREE.Vector2();
    renderer.getSize(prevSize);
    const prevAspect = camera.aspect;

    renderer.setPixelRatio(1);
    renderer.setSize(targetWidth, targetHeight, false);
    camera.aspect = targetAspect;
    camera.updateProjectionMatrix();
    controls.update();
    renderer.render(scene, camera);

    const dataUrl = renderer.domElement.toDataURL('image/png');

    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(prevSize.x, prevSize.y, false);
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    resizeRendererToDisplaySize();
    controls.update();
    renderer.render(scene, camera);

    const timestamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `snapshot-${timestamp}.png`;
    link.click();
    setStatus('Snapshot saved', { isSaved: true });
  } catch (error) {
    console.error('Snapshot failed', error);
    setStatus('Snapshot failed');
  }
});
