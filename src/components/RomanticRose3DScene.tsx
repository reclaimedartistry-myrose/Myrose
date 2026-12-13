'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface RomanticRose3DSceneProps {
  variant?: 'wall' | 'splash' | 'ambient';
  className?: string;
}

function createCurvedPetalGeometry(width: number, height: number, cupDepth: number, flare: number) {
  const geo = new THREE.PlaneGeometry(width, height, 14, 18);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Normalize u in [-1, 1], v in [0, 1] from base to tip
    const u = x / (width * 0.5);
    const v = (y + height * 0.5) / height;

    // Taper base and round top like a natural rose petal
    const profileWidth = Math.sin(Math.pow(v, 0.65) * Math.PI * 0.92) * (0.35 + 0.75 * v);
    const shapedX = u * (width * 0.5) * Math.max(0.14, profileWidth);

    // Cupped bowl in middle + delicate outward lip curl at top edge
    const bowl = -cupDepth * (1 - u * u) * Math.sin(v * Math.PI);
    const topLip = flare * Math.pow(Math.max(0, v - 0.62) / 0.38, 2.1) * (0.6 + 0.4 * u * u);
    const shapedZ = bowl + topLip;

    pos.setXYZ(i, shapedX, v * height, shapedZ);
  }

  geo.computeVertexNormals();
  return geo;
}

function createSoftGlowSprite(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 236, 242, 1)');
    grad.addColorStop(0.35, 'rgba(245, 188, 206, 0.65)');
    grad.addColorStop(1, 'rgba(107, 18, 41, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

export function RomanticRose3DScene({
  variant = 'wall',
  className = '',
}: RomanticRose3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animId = 0;

    try {
      const scene = new THREE.Scene();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
      if (variant === 'splash') {
        camera.position.set(0, 1.35, 5.4);
      } else if (variant === 'wall') {
        camera.position.set(width > 900 ? -1.85 : 0, 1.25, width > 900 ? 6.4 : 7.4);
      } else {
        camera.position.set(2.1, 1.2, 7.2);
      }

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      container.appendChild(renderer.domElement);

      // Romantic Three-Point Lighting
      const ambient = new THREE.AmbientLight('#F9E5EA', 0.85);
      scene.add(ambient);

      const keyLight = new THREE.DirectionalLight('#FFE5EC', 2.4);
      keyLight.position.set(4, 6, 5);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight('#F5BCCE', 3.2, 16);
      rimLight.position.set(-4, 3.5, -2.5);
      scene.add(rimLight);

      const warmGoldLight = new THREE.PointLight('#FFD8A8', 1.8, 12);
      warmGoldLight.position.set(1.5, -2, 4);
      scene.add(warmGoldLight);

      // Build Sculptural 3D Blooming Velvet Rose
      const roseGroup = new THREE.Group();
      if (variant === 'wall' && width > 900) {
        roseGroup.position.set(-2.35, -0.35, 0);
      } else if (variant === 'ambient') {
        roseGroup.position.set(2.5, -0.4, -0.8);
      } else {
        roseGroup.position.set(0, -0.3, 0);
      }
      roseGroup.rotation.x = 0.42;
      scene.add(roseGroup);

      const geometriesToDispose: THREE.BufferGeometry[] = [];
      const materialsToDispose: THREE.Material[] = [];

      const totalPetals = 34;
      const goldenAngle = 2.399963229728653;

      for (let i = 0; i < totalPetals; i++) {
        const t = i / (totalPetals - 1); // 0 = inner bud, 1 = outer bloom
        const pWidth = 0.44 + t * 0.92;
        const pHeight = 0.72 + t * 0.82;
        const cup = 0.22 + (1 - t) * 0.16;
        const flare = 0.08 + t * 0.36;

        const geo = createCurvedPetalGeometry(pWidth, pHeight, cup, flare);
        geometriesToDispose.push(geo);

        // Color gradient from deep Bordeaux heart to velvet burgundy & dusty rose edge
        const color = new THREE.Color().lerpColors(
          new THREE.Color('#4A091B'),
          new THREE.Color(t > 0.7 ? '#9F2647' : '#73122C'),
          t
        );

        const mat = new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.36,
          metalness: 0.04,
          clearcoat: 0.22,
          clearcoatRoughness: 0.45,
          sheen: 1.0,
          sheenRoughness: 0.35,
          sheenColor: new THREE.Color('#FAD9E3'),
          side: THREE.DoubleSide,
        });
        materialsToDispose.push(mat);

        const petalMesh = new THREE.Mesh(geo, mat);
        const radius = 0.06 + Math.pow(t, 1.15) * 0.56;
        const theta = i * goldenAngle;

        const holder = new THREE.Group();
        holder.rotation.y = theta;
        petalMesh.position.set(0, -0.12 * t, radius);
        // Inner petals stand nearly upright; outer petals open gracefully outward
        petalMesh.rotation.x = -(0.16 + Math.pow(t, 1.25) * 0.98);
        holder.add(petalMesh);
        roseGroup.add(holder);
      }

      // Warm golden-rose stamen glow inside the heart of the rose
      const coreGeo = new THREE.SphereGeometry(0.16, 16, 16);
      const coreMat = new THREE.MeshBasicMaterial({ color: '#FFD6E0' });
      geometriesToDispose.push(coreGeo);
      materialsToDispose.push(coreMat);
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.set(0, 0.28, 0);
      roseGroup.add(coreMesh);

      // Subtle sculpted stem
      const stemGeo = new THREE.CylinderGeometry(0.055, 0.075, 2.4, 12);
      const stemMat = new THREE.MeshStandardMaterial({
        color: '#3B1D26',
        roughness: 0.6,
      });
      geometriesToDispose.push(stemGeo);
      materialsToDispose.push(stemMat);
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(0, -1.25, 0);
      roseGroup.add(stem);

      // Drifting 3D Velvet Rose Petals in Space
      const floatingPetalGeo = createCurvedPetalGeometry(0.34, 0.44, 0.12, 0.14);
      const floatingPetalMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#B53E60'),
        roughness: 0.4,
        sheen: 1.0,
        sheenColor: new THREE.Color('#FDECF1'),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.82,
      });
      geometriesToDispose.push(floatingPetalGeo);
      materialsToDispose.push(floatingPetalMat);

      interface DriftingPetal {
        mesh: THREE.Mesh;
        speedY: number;
        rotSpeedX: number;
        rotSpeedY: number;
        swayOffset: number;
        baseX: number;
      }

      const driftingPetals: DriftingPetal[] = [];
      const petalCount = variant === 'splash' ? 38 : 28;

      for (let i = 0; i < petalCount; i++) {
        const m = new THREE.Mesh(floatingPetalGeo, floatingPetalMat);
        const bx = (Math.random() - 0.5) * 11;
        m.position.set(bx, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 5 - 1);
        m.rotation.set(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI
        );
        const sc = 0.55 + Math.random() * 0.75;
        m.scale.setScalar(sc);
        scene.add(m);
        driftingPetals.push({
          mesh: m,
          speedY: 0.004 + Math.random() * 0.007,
          rotSpeedX: (Math.random() - 0.5) * 0.016,
          rotSpeedY: (Math.random() - 0.5) * 0.018,
          swayOffset: Math.random() * Math.PI * 2,
          baseX: bx,
        });
      }

      // Champagne & Rose-Gold Luminous Bokeh Dust
      const dustCount = 85;
      const dustPositions = new Float32Array(dustCount * 3);
      for (let i = 0; i < dustCount; i++) {
        dustPositions[i * 3] = (Math.random() - 0.5) * 12;
        dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 8;
        dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 6;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
      const spriteTex = createSoftGlowSprite();
      const dustMat = new THREE.PointsMaterial({
        size: 0.22,
        map: spriteTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      geometriesToDispose.push(dustGeo);
      materialsToDispose.push(dustMat);
      const dustPoints = new THREE.Points(dustGeo, dustMat);
      scene.add(dustPoints);

      // Pointer parallax state
      let targetPtrX = 0;
      let targetPtrY = 0;
      let curPtrX = 0;
      let curPtrY = 0;

      const onPointerMove = (e: PointerEvent) => {
        targetPtrX = (e.clientX / window.innerWidth - 0.5) * 2;
        targetPtrY = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (variant === 'wall') {
          roseGroup.position.x = w > 900 ? -2.35 : 0;
          camera.position.x = w > 900 ? -1.85 : 0;
          camera.position.z = w > 900 ? 6.4 : 7.4;
        }
      };
      window.addEventListener('resize', onResize);

      const startTime = performance.now();
      const animate = () => {
        animId = requestAnimationFrame(animate);
        const elapsed = (performance.now() - startTime) * 0.001;

        curPtrX += (targetPtrX - curPtrX) * 0.05;
        curPtrY += (targetPtrY - curPtrY) * 0.05;

        // Gentle breathing scale & 3D rotation on the sculptural rose
        const spinSpeed = variant === 'splash' ? 0.55 : 0.24;
        roseGroup.rotation.y = elapsed * spinSpeed + curPtrX * 0.45;
        roseGroup.rotation.x = 0.44 + Math.sin(elapsed * 0.7) * 0.06 + curPtrY * 0.22;
        roseGroup.rotation.z = Math.cos(elapsed * 0.5) * 0.04;

        if (variant === 'splash') {
          const bloomScale = Math.min(1.16, 0.78 + elapsed * 0.14);
          roseGroup.scale.setScalar(bloomScale);
        } else {
          const breathe = 1 + Math.sin(elapsed * 1.1) * 0.025;
          roseGroup.scale.setScalar(breathe);
        }

        // Animate drifting petals
        for (const p of driftingPetals) {
          p.mesh.position.y += p.speedY;
          p.mesh.position.x = p.baseX + Math.sin(elapsed * 0.8 + p.swayOffset) * 0.45;
          p.mesh.rotation.x += p.rotSpeedX;
          p.mesh.rotation.y += p.rotSpeedY;
          if (p.mesh.position.y > 4.5) {
            p.mesh.position.y = -4.5;
          }
        }

        dustPoints.rotation.y = elapsed * 0.04;
        renderer?.render(scene, camera);
      };

      animate();

      return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        geometriesToDispose.forEach((g) => g.dispose());
        materialsToDispose.forEach((m) => m.dispose());
        spriteTex.dispose();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      // Graceful silent fallback when WebGL is disabled
      return () => {
        if (animId) cancelAnimationFrame(animId);
      };
    }
  }, [variant]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden ${className}`}
    />
  );
}
