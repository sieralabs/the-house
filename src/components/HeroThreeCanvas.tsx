"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface SignalEdge {
  start: THREE.Vector3;
  end: THREE.Vector3;
  speed: number;
  phase: number;
  mesh: THREE.Mesh;
}

function createCircleSpriteTexture(): THREE.CanvasTexture | null {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.35, "rgba(255, 190, 120, 0.72)");
  grad.addColorStop(1, "rgba(255, 150, 64, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Deterministic Fibonacci-inspired flanking constellation representing
 * Solana exit-wallet clusters & cross-token overlap flows.
 */
function buildClusterPoints(
  centerX: number,
  centerY: number,
  count: number,
  radius: number,
  seedOffset: number,
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / Math.max(1, count - 1);
    const angle = i * 2.399963 + seedOffset;
    const r = radius * (0.36 + 0.64 * Math.sqrt(t));
    const x = centerX + Math.cos(angle) * r;
    const y = centerY + Math.sin(angle * 1.13) * (r * 0.72);
    const z = ((i % 7) - 3) * 0.34;
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

export function HeroThreeCanvas() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: true,
        powerPreference: "default",
      });
    } catch {
      return;
    }

    const rect = host.getBoundingClientRect();
    const initialW = Math.max(320, rect.width || window.innerWidth);
    const initialH = Math.max(320, rect.height || 620);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialW, initialH, false);
    // Opaque obsidian clear color prevents Wayland/GPU alpha-canvas compositor flashes.
    renderer.setClearColor(0x120e0b, 1);
    renderer.domElement.className = "hero-three-webgl";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, initialW / initialH, 0.1, 100);
    camera.position.set(0, 0, 12.8);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const disposables: Array<{ dispose(): void }> = [];
    const register = <T extends { dispose(): void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const emberHex = 0xff9640;
    const warmCreamHex = 0xf4c79a;
    const sageHex = 0x72b386;

    // Left & right cluster anchor coordinates (keep center lane quiet for typography)
    const leftOrigin = new THREE.Vector3(-5.85, 0.35, -0.4);
    const rightOrigin = new THREE.Vector3(5.85, -0.25, -0.2);

    const createHub = (origin: THREE.Vector3, primaryColor: number, ringColor: number) => {
      const hub = new THREE.Group();
      hub.position.copy(origin);

      const icoGeo = register(new THREE.IcosahedronGeometry(0.95, 1));
      const icoMat = register(
        new THREE.MeshBasicMaterial({
          color: primaryColor,
          wireframe: true,
          transparent: true,
          opacity: 0.24,
        }),
      );
      const icoMesh = new THREE.Mesh(icoGeo, icoMat);
      hub.add(icoMesh);

      const coreGeo = register(new THREE.OctahedronGeometry(0.32, 0));
      const coreMat = register(
        new THREE.MeshBasicMaterial({
          color: warmCreamHex,
          wireframe: true,
          transparent: true,
          opacity: 0.42,
        }),
      );
      hub.add(new THREE.Mesh(coreGeo, coreMat));

      const ringGeo = register(new THREE.TorusGeometry(1.48, 0.015, 8, 72));
      const ringMat = register(
        new THREE.MeshBasicMaterial({
          color: ringColor,
          transparent: true,
          opacity: 0.28,
        }),
      );
      const ringA = new THREE.Mesh(ringGeo, ringMat);
      ringA.rotation.x = Math.PI * 0.36;
      ringA.rotation.y = Math.PI * 0.18;
      hub.add(ringA);

      const ringGeo2 = register(new THREE.TorusGeometry(2.02, 0.012, 8, 84));
      const ringMat2 = register(
        new THREE.MeshBasicMaterial({
          color: primaryColor,
          transparent: true,
          opacity: 0.16,
        }),
      );
      const ringB = new THREE.Mesh(ringGeo2, ringMat2);
      ringB.rotation.x = -Math.PI * 0.28;
      ringB.rotation.z = Math.PI * 0.22;
      hub.add(ringB);

      rootGroup.add(hub);
      return { hub, icoMesh, ringA, ringB };
    };

    const leftHub = createHub(leftOrigin, emberHex, sageHex);
    const rightHub = createHub(rightOrigin, emberHex, emberHex);

    // Constellation nodes + connecting overlap graph lines
    const leftNodes = buildClusterPoints(leftOrigin.x, leftOrigin.y, 18, 2.7, 0.4);
    const rightNodes = buildClusterPoints(rightOrigin.x, rightOrigin.y, 18, 2.7, 2.1);
    const allNodes = [...leftNodes, ...rightNodes];

    const nodePositions = new Float32Array(allNodes.length * 3);
    allNodes.forEach((pt, idx) => {
      nodePositions[idx * 3] = pt.x;
      nodePositions[idx * 3 + 1] = pt.y;
      nodePositions[idx * 3 + 2] = pt.z;
    });

    const nodeGeo = register(new THREE.BufferGeometry());
    nodeGeo.setAttribute("position", new THREE.BufferAttribute(nodePositions, 3));
    const sprite = createCircleSpriteTexture();
    if (sprite) register(sprite);

    const nodeMat = register(
      new THREE.PointsMaterial({
        color: warmCreamHex,
        size: 0.26,
        map: sprite ?? undefined,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    rootGroup.add(new THREE.Points(nodeGeo, nodeMat));

    // Ambient warm dust field across full width
    const dustCount = 85;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      const px = (((i * 73) % 100) / 100 - 0.5) * 18.5;
      const py = (((i * 47) % 100) / 100 - 0.5) * 8.2;
      const pz = (((i * 29) % 100) / 100 - 0.5) * 4.5 - 1.5;
      dustPos[i * 3] = px;
      dustPos[i * 3 + 1] = py;
      dustPos[i * 3 + 2] = pz;
    }
    const dustGeo = register(new THREE.BufferGeometry());
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    const dustMat = register(
      new THREE.PointsMaterial({
        color: emberHex,
        size: 0.14,
        map: sprite ?? undefined,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    rootGroup.add(dustPoints);

    // Overlap edges + traveling packet pulses
    const edgeVertices: number[] = [];
    const signalPairs: Array<[THREE.Vector3, THREE.Vector3]> = [];

    for (let i = 0; i < leftNodes.length; i += 1) {
      edgeVertices.push(leftOrigin.x, leftOrigin.y, leftOrigin.z, leftNodes[i].x, leftNodes[i].y, leftNodes[i].z);
      if (i % 3 === 0) signalPairs.push([leftOrigin, leftNodes[i]]);
      if (i + 2 < leftNodes.length && i % 2 === 0) {
        edgeVertices.push(leftNodes[i].x, leftNodes[i].y, leftNodes[i].z, leftNodes[i + 2].x, leftNodes[i + 2].y, leftNodes[i + 2].z);
      }
    }
    for (let i = 0; i < rightNodes.length; i += 1) {
      edgeVertices.push(rightOrigin.x, rightOrigin.y, rightOrigin.z, rightNodes[i].x, rightNodes[i].y, rightNodes[i].z);
      if (i % 3 === 1) signalPairs.push([rightOrigin, rightNodes[i]]);
      if (i + 2 < rightNodes.length && i % 2 === 1) {
        edgeVertices.push(rightNodes[i].x, rightNodes[i].y, rightNodes[i].z, rightNodes[i + 2].x, rightNodes[i + 2].y, rightNodes[i + 2].z);
      }
    }
    // Cross-cluster bridge links subtly arching behind center
    const bridges: Array<[number, number]> = [
      [1, 3],
      [6, 8],
      [11, 14],
    ];
    for (const [li, ri] of bridges) {
      const a = leftNodes[li];
      const b = rightNodes[ri];
      if (a && b) {
        edgeVertices.push(a.x, a.y, a.z - 0.8, b.x, b.y, b.z - 0.8);
        signalPairs.push([
          new THREE.Vector3(a.x, a.y, a.z - 0.8),
          new THREE.Vector3(b.x, b.y, b.z - 0.8),
        ]);
      }
    }

    const edgeGeo = register(new THREE.BufferGeometry());
    edgeGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(edgeVertices), 3),
    );
    const edgeMat = register(
      new THREE.LineBasicMaterial({
        color: emberHex,
        transparent: true,
        opacity: 0.16,
      }),
    );
    rootGroup.add(new THREE.LineSegments(edgeGeo, edgeMat));

    const packetGeo = register(new THREE.SphereGeometry(0.055, 8, 8));
    const emberPacketMat = register(
      new THREE.MeshBasicMaterial({
        color: emberHex,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const sagePacketMat = register(
      new THREE.MeshBasicMaterial({
        color: sageHex,
        transparent: true,
        opacity: 0.82,
      }),
    );

    const signals: SignalEdge[] = signalPairs.map(([start, end], idx) => {
      const mesh = new THREE.Mesh(
        packetGeo,
        idx % 3 === 0 ? sagePacketMat : emberPacketMat,
      );
      rootGroup.add(mesh);
      return {
        start,
        end,
        speed: 0.18 + (idx % 5) * 0.055,
        phase: (idx * 0.31) % 1,
        mesh,
      };
    });

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      pointerX = nx * 0.7;
      pointerY = -ny * 0.45;
    };

    const onResize = () => {
      const r = host.getBoundingClientRect();
      const w = Math.max(320, r.width || window.innerWidth);
      const h = Math.max(320, r.height || 620);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    const clock = new THREE.Clock();
    let rafId = 0;
    let isVisible = true;
    let disposed = false;

    const renderFrame = (elapsed: number) => {
      leftHub.hub.rotation.y = elapsed * 0.14;
      leftHub.ringA.rotation.z = elapsed * 0.24;
      leftHub.ringB.rotation.y = -elapsed * 0.18;

      rightHub.hub.rotation.y = -elapsed * 0.12;
      rightHub.ringA.rotation.z = -elapsed * 0.21;
      rightHub.ringB.rotation.x = Math.PI * 0.28 + elapsed * 0.15;

      dustPoints.rotation.y = elapsed * 0.018;

      // Smooth damped camera tilt from cursor
      camera.position.x += (pointerX - camera.position.x) * 0.04;
      camera.position.y += (pointerY - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);

      for (const sig of signals) {
        const progress = (sig.phase + elapsed * sig.speed) % 1;
        sig.mesh.position.lerpVectors(sig.start, sig.end, progress);
      }

      renderer.render(scene, camera);
    };

    const cancelNext = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const scheduleNext = () => {
      if (disposed || reduceMotion || !isVisible || document.hidden || rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (disposed || !isVisible || document.hidden) return;
        renderFrame(clock.getElapsedTime());
        scheduleNext();
      });
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelNext();
      } else {
        scheduleNext();
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              isVisible = entries.some((entry) => entry.isIntersecting);
              if (!isVisible) {
                cancelNext();
              } else {
                scheduleNext();
              }
            },
            { threshold: 0.02 },
          )
        : null;
    observer?.observe(host);
    document.addEventListener("visibilitychange", onVisibilityChange);

    renderFrame(0.6);
    scheduleNext();

    return () => {
      disposed = true;
      cancelNext();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="hero-three-stage" ref={hostRef} aria-hidden="true">
      <svg
        className="hero-radar-backdrop"
        viewBox="0 0 1200 680"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <g opacity="0.22">
          <circle
            cx="600"
            cy="310"
            r="260"
            stroke="rgba(255,150,64,0.22)"
            strokeWidth="1"
            strokeDasharray="6 10"
            className="hero-orbit-ring slow"
          />
          <circle
            cx="600"
            cy="310"
            r="380"
            stroke="rgba(114,179,134,0.16)"
            strokeWidth="1"
            strokeDasharray="3 14"
            className="hero-orbit-ring reverse"
          />
        </g>
      </svg>
    </div>
  );
}
