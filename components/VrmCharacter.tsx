import React, { ChangeEvent, ReactNode, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import './VrmCharacter.css';

type CompanionState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'happy' | 'surprised' | 'confused' | 'sad' | 'error' | 'sleeping' | 'pointing' | 'celebrating';

interface VrmCharacterProps {
  fallback: ReactNode;
  state?: CompanionState;
  quality?: 'high' | 'low';
  reducedMotion?: boolean;
}

const DB_NAME = 'heyvex-vexchan-model';
const STORE_NAME = 'models';
const MODEL_KEY = 'active-model';

function openModelDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local avatar storage.'));
  });
}

async function readSavedModel(): Promise<Blob | null> {
  const database = await openModelDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(MODEL_KEY);
      request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null);
      request.onerror = () => reject(request.error || new Error('Could not read the saved avatar.'));
    });
  } finally {
    database.close();
  }
}

async function saveModelLocally(file: File): Promise<void> {
  const database = await openModelDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(file, MODEL_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('Could not save the avatar locally.'));
      transaction.onabort = () => reject(transaction.error || new Error('Avatar storage was interrupted.'));
    });
  } finally {
    database.close();
  }
}

const expressionForState: Partial<Record<CompanionState, string>> = {
  happy: 'happy',
  celebrating: 'happy',
  surprised: 'surprised',
  confused: 'relaxed',
  sad: 'sad',
  error: 'angry',
  sleeping: 'relaxed'
};

const VrmCharacter: React.FC<VrmCharacterProps> = ({ fallback, state = 'idle', quality = 'high', reducedMotion = false }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const vrmRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [modelBlob, setModelBlob] = useState<Blob | null>(null);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [modelName, setModelName] = useState('');
  const [message, setMessage] = useState('Choose a local VRM model');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    readSavedModel().then(blob => {
      if (active && blob) {
        setModelBlob(blob);
        setModelName('Saved local avatar');
        setMessage('Loading saved avatar…');
      }
    }).catch(error => {
      if (active) setMessage(error instanceof Error ? error.message : 'Local avatar storage is unavailable.');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !modelBlob) {
      setModelLoaded(false);
      return;
    }

    let disposed = false;
    let frame = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let vrmInstance: any = null;
    let resizeObserver: ResizeObserver | null = null;
    const scene = new THREE.Scene();
    const ambientLight = new THREE.HemisphereLight(0xffffff, 0x665577, 1.35);
    scene.add(ambientLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(-1.5, 2.5, 3.5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x9c8cff, 0.45);
    fillLight.position.set(2, 1.2, -2);
    scene.add(fillLight);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 1.25, 3.8);
    const clock = new THREE.Clock();
    let modelBaseY = 0;

    const resize = () => {
      if (!renderer || !canvas.clientWidth || !canvas.clientHeight) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    const animate = () => {
      if (disposed || !renderer) return;
      frame = window.requestAnimationFrame(animate);
      if (document.visibilityState === 'hidden') return;
      const delta = Math.min(clock.getDelta(), 0.05);
      if (vrmInstance) {
        const blinkPhase = clock.elapsedTime % 4.1;
        const blink = blinkPhase > 3.88 ? Math.sin(((blinkPhase - 3.88) / 0.22) * Math.PI) : 0;
        if (vrmInstance.expressionManager?.getExpression('blink')) vrmInstance.expressionManager.setValue('blink', blink);
        if (!reducedMotion) {
          vrmInstance.scene.position.y = modelBaseY + Math.sin(clock.elapsedTime * 1.15) * 0.012;
          vrmInstance.scene.rotation.y = Math.sin(clock.elapsedTime * 0.42) * 0.035;
        }
        vrmInstance.update(delta);
      }
      renderer.render(scene, camera);
    };

    const load = async () => {
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: quality === 'high', powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.5 : 1));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        resize();
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(canvas);

        const loader = new GLTFLoader();
        loader.register(parser => new VRMLoaderPlugin(parser));
        const gltf = await loader.parseAsync(await modelBlob.arrayBuffer(), '');
        if (disposed) {
          if (gltf.userData.vrm?.scene) VRMUtils.deepDispose(gltf.userData.vrm.scene);
          return;
        }
        vrmInstance = gltf.userData.vrm;
        if (!vrmInstance) throw new Error('This file is not a supported VRM model.');
        vrmRef.current = vrmInstance;
        VRMUtils.rotateVRM0(vrmInstance);
        scene.add(vrmInstance.scene);

        const bounds = new THREE.Box3().setFromObject(vrmInstance.scene);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        vrmInstance.scene.position.x -= center.x;
        vrmInstance.scene.position.y -= bounds.min.y;
        modelBaseY = vrmInstance.scene.position.y;
        vrmInstance.scene.position.z -= center.z;
        const height = Math.max(size.y, 1);
        camera.position.set(0, height * 0.53, height * 2.9);
        camera.lookAt(0, height * 0.48, 0);
        camera.near = Math.max(0.01, height / 100);
        camera.far = height * 20;
        camera.updateProjectionMatrix();

        setLoadError('');
        setModelLoaded(true);
        setMessage('Avatar loaded locally');
        animate();
      } catch (error) {
        resizeObserver?.disconnect();
        renderer?.dispose();
        renderer = null;
        if (!disposed) {
          setModelLoaded(false);
          const reason = error instanceof Error ? error.message : 'Could not load this VRM model.';
          setLoadError(reason);
          setMessage(reason);
        }
      }
    };

    void load();
    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      if (vrmInstance?.scene) {
        if (vrmRef.current === vrmInstance) vrmRef.current = null;
        scene.remove(vrmInstance.scene);
        VRMUtils.deepDispose(vrmInstance.scene);
      }
      renderer?.dispose();
      renderer = null;
    };
  }, [modelBlob, quality, reducedMotion]);

  useEffect(() => {
    const manager = vrmRef.current?.expressionManager;
    if (!manager) return;
    const knownExpressions = new Set(Object.values(expressionForState));
    knownExpressions.add('aa');
    for (const expression of knownExpressions) {
      if (manager.getExpression(expression)) manager.setValue(expression, 0);
    }
    const selected = expressionForState[state];
    if (selected && manager.getExpression(selected)) manager.setValue(selected, 0.65);
    if (state === 'speaking' && manager.getExpression('aa')) manager.setValue('aa', 0.28);
  }, [state, modelLoaded]);

  const chooseModel = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.vrm')) {
      setMessage('Please choose a .vrm file.');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setMessage('The model is larger than the 100 MB safety limit.');
      return;
    }
    setBusy(true);
    setLoadError('');
    setMessage('Saving model locally…');
    try {
      await saveModelLocally(file);
      setModelName(file.name);
      setModelBlob(file);
      setMessage('Loading model…');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save this model.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="vex-vrm-root">
      <canvas ref={canvasRef} className={`vex-vrm-canvas ${modelLoaded ? 'is-visible' : 'is-hidden'}`} aria-label="Vex-chan 3D avatar" />
      {!modelLoaded && <div className="vex-vrm-fallback">{fallback}</div>}
      <input ref={fileInputRef} className="vex-vrm-file" type="file" accept=".vrm,model/gltf-binary" onChange={chooseModel} />
      <button className="vex-vrm-select" type="button" disabled={busy} onClick={() => fileInputRef.current?.click()}>
        {busy ? 'Saving…' : modelLoaded ? 'Change model' : 'Load VRM'}
      </button>
      <span className={`vex-vrm-status ${loadError ? 'has-error' : ''}`} title={modelName}>{message}</span>
    </div>
  );
};

export default VrmCharacter;
