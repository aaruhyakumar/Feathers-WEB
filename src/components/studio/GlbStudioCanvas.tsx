"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { isWebGLAvailable } from "@/lib/perf";

export interface GlbStudioCanvasProps {
  modelUrl: string;
  productName: string;
  reducedMotion: boolean;
  autoRotate: boolean;
  resetToken: number;
  zoomStepSignal: { seq: number; delta: number };
  rotateStepSignal: { seq: number; deltaRad: number };
  onModelLoaded?: () => void;
  onFallbackRequired: (reason: string) => void;
}

export function GlbStudioCanvas({
  modelUrl,
  productName,
  reducedMotion,
  autoRotate,
  resetToken,
  zoomStepSignal,
  rotateStepSignal,
  onModelLoaded,
  onFallbackRequired,
}: GlbStudioCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<{
    target: { set: (x: number, y: number, z: number) => void };
    update: () => void;
    autoRotate: boolean;
    object: {
      position: {
        set: (x: number, y: number, z: number) => void;
        clone: () => unknown;
      };
    };
  } | null>(null);
  const cameraHomeRef = useRef<{
    pos: [number, number, number];
    target: [number, number, number];
  }>({ pos: [0, 0.2, 3.2], target: [0, 0, 0] });
  const renderTriggerRef = useRef<(() => void) | null>(null);
  const zoomFnRef = useRef<((scaleFactor: number) => void) | null>(null);
  const rotateFnRef = useRef<((rad: number) => void) | null>(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!isWebGLAvailable()) {
      onFallbackRequired(
        "WebGL is unavailable on this browser or device. Switched to image inspection."
      );
      return;
    }

    let disposed = false;
    let animationId: number | null = null;
    let isVisible = true;
    let cleanupFns: Array<() => void> = [];

    const init = async () => {
      try {
        const THREE = await import("three");
        const { GLTFLoader } = await import(
          "three/examples/jsm/loaders/GLTFLoader.js"
        );
        const { OrbitControls } = await import(
          "three/examples/jsm/controls/OrbitControls.js"
        );

        if (disposed || !container) return;

        const width = Math.max(240, container.clientWidth);
        const height = Math.max(240, container.clientHeight);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 100);
        camera.position.set(0, 0.25, 3.4);

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        container.innerHTML = "";
        container.appendChild(renderer.domElement);
        renderer.domElement.style.display = "block";
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.setAttribute(
          "aria-label",
          `Interactive 3D view of ${productName}`
        );

        // Neutral studio three-point lighting
        const ambient = new THREE.AmbientLight(0xffffff, 0.78);
        const keyLight = new THREE.DirectionalLight(0xffffff, 0.92);
        keyLight.position.set(3, 5, 4);
        const fillLight = new THREE.DirectionalLight(0xeef2f7, 0.45);
        fillLight.position.set(-4, -2, -3);
        scene.add(ambient, keyLight, fillLight);

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.enablePan = false;
        controls.minDistance = 1.2;
        controls.maxDistance = 6.5;
        controls.autoRotate = autoRotate && !reducedMotion;
        controls.autoRotateSpeed = 1.2;
        controlsRef.current = controls;

        let activeRoot: InstanceType<typeof THREE.Object3D> | null = null;
        let dirty = true;

        const scheduleRender = () => {
          dirty = true;
          if (!isVisible || animationId !== null || disposed) return;
          animationId = window.requestAnimationFrame(tick);
        };

        const tick = () => {
          animationId = null;
          if (disposed || !isVisible) return;

          const moving = controls.update();
          if (moving || dirty || controls.autoRotate) {
            renderer.render(scene, camera);
            dirty = false;
          }

          if (moving || controls.autoRotate) {
            animationId = window.requestAnimationFrame(tick);
          }
        };

        renderTriggerRef.current = scheduleRender;
        zoomFnRef.current = (factor: number) => {
          const dir = camera.position.clone().sub(controls.target);
          const dist = dir.length();
          const clampedDist = Math.max(
            controls.minDistance,
            Math.min(controls.maxDistance, dist * factor)
          );
          dir.normalize().multiplyScalar(clampedDist);
          camera.position.copy(controls.target).add(dir);
          controls.update();
          scheduleRender();
        };
        rotateFnRef.current = (rad: number) => {
          const offset = camera.position.clone().sub(controls.target);
          offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), rad);
          camera.position.copy(controls.target).add(offset);
          controls.update();
          scheduleRender();
        };

        const onControlsChange = () => scheduleRender();
        controls.addEventListener("change", onControlsChange);

        const resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[0];
          if (!entry || disposed) return;
          const w = Math.max(240, entry.contentRect.width);
          const h = Math.max(240, entry.contentRect.height);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          scheduleRender();
        });
        resizeObserver.observe(container);

        const intersectionObserver = new IntersectionObserver(
          (entries) => {
            isVisible = Boolean(entries[0]?.isIntersecting);
            if (isVisible) scheduleRender();
          },
          { threshold: 0.05 }
        );
        intersectionObserver.observe(container);

        const onVisibility = () => {
          isVisible = !document.hidden;
          if (isVisible) scheduleRender();
        };
        document.addEventListener("visibilitychange", onVisibility);

        // Load verified GLB / GLTF model
        const loader = new GLTFLoader();
        loader.load(
          modelUrl,
          (gltf) => {
            if (disposed) return;
            const root = gltf.scene;
            const box = new THREE.Box3().setFromObject(root);
            const size = box.getSize(new THREE.Vector3());
            const center = box.getCenter(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const scale = 2.0 / maxDim;

            root.scale.setScalar(scale);
            root.position.set(
              -center.x * scale,
              -center.y * scale,
              -center.z * scale
            );
            scene.add(root);
            activeRoot = root;

            cameraHomeRef.current = {
              pos: [0, 0.25, 3.2],
              target: [0, 0, 0],
            };
            camera.position.set(0, 0.25, 3.2);
            controls.target.set(0, 0, 0);
            controls.update();

            setLoading(false);
            onModelLoaded?.();
            scheduleRender();
          },
          undefined,
          () => {
            if (disposed) return;
            setLoading(false);
            onFallbackRequired(
              "Could not load the 3D model asset. Switched to studio image inspection."
            );
          }
        );

        cleanupFns = [
          () => resizeObserver.disconnect(),
          () => intersectionObserver.disconnect(),
          () => document.removeEventListener("visibilitychange", onVisibility),
          () => controls.removeEventListener("change", onControlsChange),
          () => controls.dispose(),
          () => {
            if (activeRoot) {
              activeRoot.traverse((obj) => {
                const mesh = obj as {
                  geometry?: { dispose: () => void };
                  material?:
                    | { dispose: () => void }
                    | Array<{ dispose: () => void }>;
                };
                mesh.geometry?.dispose?.();
                if (Array.isArray(mesh.material)) {
                  mesh.material.forEach((m) => m.dispose?.());
                } else {
                  mesh.material?.dispose?.();
                }
              });
            }
          },
          () => {
            renderer.dispose();
            if (renderer.domElement.parentNode === container) {
              container.removeChild(renderer.domElement);
            }
          },
        ];
      } catch {
        if (!disposed) {
          setLoading(false);
          onFallbackRequired(
            "3D renderer failed to initialize. Switched to studio image inspection."
          );
        }
      }
    };

    void init();

    return () => {
      disposed = true;
      if (animationId !== null) window.cancelAnimationFrame(animationId);
      cleanupFns.forEach((fn) => fn());
      controlsRef.current = null;
      renderTriggerRef.current = null;
      zoomFnRef.current = null;
      rotateFnRef.current = null;
    };
  }, [modelUrl, productName, reducedMotion, autoRotate, onModelLoaded, onFallbackRequired]);

  useEffect(() => {
    if (resetToken === 0 || !controlsRef.current) return;
    const { pos, target } = cameraHomeRef.current;
    controlsRef.current.object.position.set(pos[0], pos[1], pos[2]);
    controlsRef.current.target.set(target[0], target[1], target[2]);
    controlsRef.current.update();
    renderTriggerRef.current?.();
  }, [resetToken]);

  useEffect(() => {
    if (zoomStepSignal.seq === 0) return;
    zoomFnRef.current?.(zoomStepSignal.delta > 0 ? 0.85 : 1.18);
  }, [zoomStepSignal]);

  useEffect(() => {
    if (rotateStepSignal.seq === 0) return;
    rotateFnRef.current?.(rotateStepSignal.deltaRad);
  }, [rotateStepSignal]);

  return (
    <div className="relative w-full h-full">
      {loading && (
        <div
          role="status"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#F2F4F7]/90 text-[#475569] text-[13px]"
        >
          <Loader2 size={22} className="animate-spin text-[#162332]" />
          <span>Loading 3D model...</span>
        </div>
      )}
      <div ref={containerRef} className="w-full h-full touch-none" />
    </div>
  );
}
