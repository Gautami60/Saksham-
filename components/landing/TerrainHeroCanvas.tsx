"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * Interactive Elevation-Heatmap 3D Terrain Field.
 * - Multi-tone elevation gradient: deep slate teal valleys -> mineral green slopes -> olive -> amber ridge peaks
 * - Smooth damped cursor parallax on pointer devices (disabled on touch / reduced-motion)
 * - Scroll-linked camera travel/zoom across the terrain ridge
 * - Clean IntersectionObserver pause offscreen + static SVG contour fallback
 */
export function TerrainHeroCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setFallbackMode(true);
      return;
    }

    const isTouchDevice =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(hover: none)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let animationId = 0;
    let isVisible = true;

    try {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x060908, 0.068);

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 3.6, 8.2);
      camera.lookAt(0, -0.25, 0);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.appendChild(renderer.domElement);

      const terrainGroup = new THREE.Group();
      scene.add(terrainGroup);

      // 1. Multi-tone vertex-colored elevation wireframe mesh
      const planeGeo = new THREE.PlaneGeometry(13.5, 11.0, 88, 70);
      planeGeo.rotateX(-Math.PI / 2);

      const posAttr = planeGeo.attributes.position;
      const colors = new Float32Array(posAttr.count * 3);

      const colDeep = new THREE.Color(0x144554); // deep slate-teal valley
      const colMid = new THREE.Color(0x3a8261);  // desaturated mineral green
      const colHigh = new THREE.Color(0x7fa668); // muted sage-olive
      const colPeak = new THREE.Color(0xc78d4a); // restrained warm amber ridge
      const tmp = new THREE.Color();

      const ridgePoints: number[] = [];
      const ridgeColors: number[] = [];

      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const dist = Math.hypot(x * 0.85, z);
        const envelope = Math.max(0, 1 - Math.pow(dist / 6.2, 2.2));

        const ridge =
          Math.sin(x * 0.62 + 0.3) * Math.cos(z * 0.58 - 0.2) * 1.15 +
          Math.sin(x * 1.35 - z * 0.95) * 0.42 +
          Math.cos(x * 2.1 + z * 1.7) * 0.16;

        const h = (ridge + 0.55) * envelope - 0.75;
        posAttr.setY(i, h);

        // Normalize height roughly to [0, 1] for color ramp
        const t = Math.max(0, Math.min(1, (h + 0.85) / 2.25));
        if (t < 0.38) {
          tmp.copy(colDeep).lerp(colMid, t / 0.38);
        } else if (t < 0.74) {
          tmp.copy(colMid).lerp(colHigh, (t - 0.38) / 0.36);
        } else {
          tmp.copy(colHigh).lerp(colPeak, (t - 0.74) / 0.26);
        }

        colors[i * 3] = tmp.r;
        colors[i * 3 + 1] = tmp.g;
        colors[i * 3 + 2] = tmp.b;

        if (envelope > 0.25 && t > 0.58 && i % 11 === 0) {
          ridgePoints.push(x, h + 0.04, z);
          ridgeColors.push(tmp.r * 1.15, tmp.g * 1.15, tmp.b * 1.1);
        }
      }

      planeGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      planeGeo.computeVertexNormals();

      const wireMat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        wireframe: true,
        transparent: true,
        opacity: 0.46,
      });
      const terrainMesh = new THREE.Mesh(planeGeo, wireMat);
      terrainGroup.add(terrainMesh);

      // 2. Subtle luminous ridge points
      const pointsGeo = new THREE.BufferGeometry();
      pointsGeo.setAttribute("position", new THREE.Float32BufferAttribute(ridgePoints, 3));
      pointsGeo.setAttribute("color", new THREE.Float32BufferAttribute(ridgeColors, 3));
      const pointsMat = new THREE.PointsMaterial({
        vertexColors: true,
        size: 0.065,
        transparent: true,
        opacity: 0.82,
      });
      terrainGroup.add(new THREE.Points(pointsGeo, pointsMat));

      // 3. Concentric horizon azimuth rings around terrain
      const ringGeo1 = new THREE.RingGeometry(4.85, 4.88, 128);
      ringGeo1.rotateX(-Math.PI / 2);
      const ringMat1 = new THREE.MeshBasicMaterial({
        color: 0x3f7d63,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.22,
      });
      const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
      ring1.position.y = -0.78;
      terrainGroup.add(ring1);

      const ringGeo2 = new THREE.RingGeometry(5.65, 5.67, 128);
      ringGeo2.rotateX(-Math.PI / 2);
      const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0x929d97,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.14,
      });
      const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
      ring2.position.y = -0.82;
      terrainGroup.add(ring2);

      // Pointer & scroll target state (damped smoothly in RAF)
      let targetMouseX = 0;
      let targetMouseY = 0;
      let currentMouseX = 0;
      let currentMouseY = 0;
      let targetScroll = 0;
      let currentScroll = 0;

      const onPointerMove = (e: PointerEvent) => {
        if (isTouchDevice) return;
        targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
      };

      const onScroll = () => {
        targetScroll = Math.min(1.4, Math.max(0, window.scrollY / Math.max(window.innerHeight, 1)));
      };

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.02 }
      );
      observer.observe(container);

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onResize);

      let t = 0;
      const render = () => {
        animationId = requestAnimationFrame(render);
        if (!isVisible || !renderer) return;

        t += 0.0022;

        // Smooth interpolation (damping)
        currentMouseX += (targetMouseX - currentMouseX) * 0.045;
        currentMouseY += (targetMouseY - currentMouseY) * 0.045;
        currentScroll += (targetScroll - currentScroll) * 0.06;

        // Controlled camera travel across ridge on scroll + gentle cursor parallax
        camera.position.x = currentMouseX * 0.95;
        camera.position.y = 3.6 - currentScroll * 1.45 - currentMouseY * 0.35;
        camera.position.z = 8.2 - currentScroll * 3.1;
        camera.lookAt(currentMouseX * 0.2, -0.25 + currentScroll * 0.2, 0);

        terrainGroup.rotation.y = Math.sin(t * 0.45) * 0.14 + currentMouseX * 0.07;
        ring1.rotation.z = t * 0.2;
        ring2.rotation.z = -t * 0.12;

        renderer.render(scene, camera);
      };
      render();

      return () => {
        cancelAnimationFrame(animationId);
        observer.disconnect();
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onResize);
        planeGeo.dispose();
        wireMat.dispose();
        pointsGeo.dispose();
        pointsMat.dispose();
        ringGeo1.dispose();
        ringMat1.dispose();
        ringGeo2.dispose();
        ringMat2.dispose();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      setFallbackMode(true);
    }
  }, []);

  if (fallbackMode) {
    return (
      <div className="w-full h-full flex items-center justify-center opacity-55" aria-hidden="true">
        <svg viewBox="0 0 800 420" className="w-full max-w-4xl h-auto">
          <path d="M0 300 Q180 200 360 250 T800 210" stroke="rgba(63,125,99,0.45)" fill="none" strokeWidth="1.2" />
          <path d="M0 260 Q210 150 400 215 T800 175" stroke="rgba(127,166,104,0.38)" fill="none" strokeWidth="1.1" />
          <path d="M0 220 Q190 115 390 175 T800 135" stroke="rgba(199,141,74,0.28)" fill="none" strokeWidth="1" />
          <path d="M0 340 Q240 245 450 285 T800 260" stroke="rgba(20,69,84,0.5)" fill="none" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full" aria-hidden="true" />;
}
