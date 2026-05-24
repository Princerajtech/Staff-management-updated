// face-api.js loader and helpers (using CDN script tag in index.html)
// Models hosted at justadudewhohacks/face-api.js GitHub raw
const MODELS_URL = "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights";

let modelsLoaded = false;
let loadingPromise = null;

export async function loadFaceModels() {
  if (modelsLoaded) return true;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    if (typeof window === "undefined" || !window.faceapi) {
      throw new Error("face-api.js script not loaded");
    }
    const faceapi = window.faceapi;
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODELS_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODELS_URL),
    ]);
    modelsLoaded = true;
    return true;
  })();
  return loadingPromise;
}

export function getFaceApi() {
  return window.faceapi;
}

export async function detectDescriptor(videoOrImg) {
  const faceapi = getFaceApi();
  if (!faceapi) throw new Error("face-api.js not loaded");
  const result = await faceapi
    .detectSingleFace(videoOrImg, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptor();
  if (!result) return null;
  return Array.from(result.descriptor);
}

export async function detectDescriptorFromImage(file) {
  await loadFaceModels();
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => resolve(i);
    i.onerror = (e) => reject(new Error("Could not load image"));
    i.src = URL.createObjectURL(file);
  });
  return detectDescriptor(img);
}

export async function getGeolocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Geolocation not supported"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}
