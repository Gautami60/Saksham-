"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export function TerrainHeroCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let animationId = 0;
    let isVisible = true;

    try {
      const width = container.clientWidth || 800;
      const height = container.clientHeight || 600;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.4, 6.2);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.appendChild(renderer.domElement);

      const group = new THREE.Group();
      scene.add(group);

      // 1. Displaced Topographic Sphere (Wireframe Contours)
      const sphereGeo = new THREE.IcosahedronGeometry(1.85, 5);
      const posAttr = sphereGeo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i);
        const ridge =
          Math.sin(v.x * 2.7 + 0.4) * Math.cos(v.y * 2.4) * 0.14 +
          Math.sin(v.z * 3.1 - v.x * 1.5) * 0.08;
        v.normalize().multiplyScalar(1.85 + ridge);
        posAttr.setXYZ(i, v.x, v.y, v.z);
      }
      sphereGeo.computeVertexNormals();

      const wireframeMat = new THREE.MeshBasicMaterial({
        color: 0x65744a,
        wireframe: true,
        transparent: true,
        opacity: 0.32,
      });
      const terrainMesh = new THREE.Mesh(sphereGeo, wireframeMat);
      group.add(terrainMesh);

      // Inner dark solid core for depth occlusion
      const coreGeo = new THREE.SphereGeometry(1.72, 32, 32);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x0b0f0b,
        transparent: true,
        opacity: 0.9,
      });
      group.add(new THREE.Mesh(coreGeo, coreMat));

      // 2. Radar orbital rings
      const ringGeo1 = new THREE.RingGeometry(2.35, 2.37, 96);
      const ringMat1 = new THREE.MeshBasicMaterial({
        color: 0x8b9b62,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.35,
      });
      const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
      ring1.rotation.x = Math.PI / 2.4;
      group.add(ring1);

      const ringGeo2 = new THREE.RingGeometry(2.72, 2.735, 96);
      const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0xc2b99b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.2,
      });
      const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
      ring2.rotation.x = Math.PI / 1.9;
      ring2.rotation.y = Math.PI / 6;
      group.add(ring2);

      // 3. Glowing telemetry data points on the sphere surface
      const pointCount = 42;
      const pointPositions = new Float32Array(pointCount * 3);
      for (let i = 0; i < pointCount; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / pointCount);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const r = 1.96;
        pointPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pointPositions[i * 3 + 1] = r * Math.cos(phi);
        pointPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      const pointsGeo = new THREE.BufferGeometry();
      pointsGeo.setAttribute("position", new THREE.BufferAttribute(pointPositions, 3));
      const pointsMat = new THREE.PointsMaterial({
        color: 0xb4d477,
        size: 0.065,
        transparent: true,
        opacity: 0.88,
      });
      const dataPoints = new THREE.Points(pointsGeo, pointsMat);
      group.add(dataPoints);

      // 4. Delicate ambient particles
      const dustCount = 160;
      const dustPos = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 10;
        dustPos[i * 3 + 1] = (Math.random() - 0.5) * 7;
        dustPos[i * 3 + 2] = (Math.random() - 0.5) * 6;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
      const dustMat = new THREE.PointsMaterial({
        color: 0x92998b,
        size: 0.025,
        transparent: true,
        opacity: 0.45,
      });
      const dust = new THREE.Points(dustGeo, dustMat);
      scene.add(dust);

      const handleResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 800;
        const h = container.clientHeight || 600;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.05 }
      );
      observer.observe(container);

      window.addEventListener("resize", handleResize);

      let t = 0;
      const renderLoop = () => {
        animationId = requestAnimationFrame(renderLoop);
        if (!isVisible || !renderer) return;
        if (!prefersReducedMotion) {
          t += 0.004;
          group.rotation.y = t * 0.45;
          group.rotation.x = Math.sin(t * 0.35) * 0.08;
          ring1.rotation.z = t * 0.5;
          ring2.rotation.z = -t * 0.3;
          dust.rotation.y = -t * 0.08;
        }
        renderer.render(scene, camera);
      };
      renderLoop();

      return () => {
        cancelAnimationFrame(animationId);
        observer.disconnect();
        window.removeEventListener("resize", handleResize);
        sphereGeo.dispose();
        wireframeMat.dispose();
        coreGeo.dispose();
        coreMat.dispose();
        ringGeo1.dispose();
        ringMat1.dispose();
        ringGeo2.dispose();
        ringMat2.dispose();
        pointsGeo.dispose();
        pointsMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      setWebglFailed(true);
    }
  }, []);

  if (webglFailed) {
    return (
      <div className="w-full h-full flex items-center justify-center opacity-70">
        <svg viewBox="0 0 400 400" className="w-[340px] h-[340px] sm:w-[460px] sm:h-[460px]">
          <circle cx="200" cy="200" r="165" stroke="rgba(139,155,98,0.28)" strokeWidth="1" fill="none" strokeDasharray="6 6" />
          <circle cx="200" cy="200" r="125" stroke="rgba(180,212,119,0.22)" strokeWidth="1" fill="none" />
          <circle cx="200" cy="200" r="85" stroke="rgba(194,185,155,0.2)" strokeWidth="1" fill="none" />
          <ellipse cx="200" cy="200" rx="165" ry="54" stroke="rgba(139,155,98,0.22)" strokeWidth="1" fill="none" />
          <ellipse cx="200" cy="200" rx="54" ry="165" stroke="rgba(139,155,98,0.22)" strokeWidth="1" fill="none" />
        </svg>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full h-full" aria-hidden="true" />;
}

