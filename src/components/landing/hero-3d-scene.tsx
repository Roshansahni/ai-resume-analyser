"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

function roundedPanel(width: number, height: number, radius: number) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2 });
}

export default function Hero3DScene() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      // The static illustration underneath is also used where WebGL is unavailable.
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block";
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0, 9);
    scene.add(new THREE.AmbientLight(0xb5f6ff, 1.25));
    const key = new THREE.DirectionalLight(0xd4ffff, 3.3);
    key.position.set(3, 5, 5);
    scene.add(key);
    const cyanLight = new THREE.PointLight(0x08d4e0, 35, 14);
    cyanLight.position.set(-3, -2, 3);
    scene.add(cyanLight);

    const group = new THREE.Group();
    group.rotation.set(-0.1, -0.38, 0.05);
    scene.add(group);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x50d5de, metalness: 0.34, roughness: 0.2, transparent: true, opacity: 0.22, side: THREE.DoubleSide });
    const panelMaterial = new THREE.MeshPhysicalMaterial({ color: 0x123b49, metalness: 0.45, roughness: 0.26, transparent: true, opacity: 0.92 });
    const lineMaterial = new THREE.MeshStandardMaterial({ color: 0xc8faff, emissive: 0x0d6471, emissiveIntensity: 0.45, metalness: 0.3, roughness: 0.35 });
    const accentMaterial = new THREE.MeshStandardMaterial({ color: 0x37e4e3, emissive: 0x14a0a8, emissiveIntensity: 0.7, metalness: 0.32, roughness: 0.22 });

    const back = new THREE.Mesh(roundedPanel(2.2, 3.05, 0.17), glass);
    back.position.set(-0.5, 0.03, -0.6);
    back.rotation.z = 0.13;
    group.add(back);
    const panel = new THREE.Mesh(roundedPanel(2.18, 3, 0.17), panelMaterial);
    panel.position.set(0.08, 0.04, 0);
    group.add(panel);
    const border = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry), new THREE.LineBasicMaterial({ color: 0x6ef9f3, transparent: true, opacity: 0.6 }));
    border.position.copy(panel.position);
    group.add(border);

    const avatar = new THREE.Mesh(new THREE.CircleGeometry(0.22, 36), accentMaterial);
    avatar.position.set(-0.56, 0.94, 0.1);
    group.add(avatar);
    const addLine = (x: number, y: number, width: number, accent = false) => {
      const line = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, 0.03), accent ? accentMaterial : lineMaterial);
      line.position.set(x, y, 0.1);
      group.add(line);
    };
    addLine(0.3, 1.03, 0.85, true);
    addLine(0.2, 0.82, 0.65);
    addLine(-0.12, 0.38, 1.55);
    addLine(-0.22, 0.16, 1.35);
    addLine(-0.36, -0.2, 1.08, true);
    addLine(-0.08, -0.43, 1.65);
    addLine(-0.24, -0.65, 1.34);
    addLine(-0.38, -0.88, 1.05);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.012, 8, 100), new THREE.MeshBasicMaterial({ color: 0x48e9e5, transparent: true, opacity: 0.27 }));
    ring.rotation.set(1.14, 0.1, -0.48);
    scene.add(ring);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), accentMaterial);
    gem.position.set(1.85, 0.95, -0.15);
    scene.add(gem);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 20), lineMaterial);
    orb.position.set(-1.8, -0.8, 0.25);
    scene.add(orb);

    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    let frame = 0;
    let visible = true;
    let pointerX = 0;
    let pointerY = 0;
    const pointerHost = element.parentElement;
    const pointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !window.matchMedia("(pointer: fine)").matches || !pointerHost) return;
      const bounds = pointerHost.getBoundingClientRect();
      pointerX = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
      pointerY = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
    };
    const pointerLeave = () => { pointerX = 0; pointerY = 0; };
    pointerHost?.addEventListener("pointermove", pointerMove, { passive: true });
    pointerHost?.addEventListener("pointerleave", pointerLeave);
    const animate = (time: number) => {
      if (visible && !document.hidden) {
        group.rotation.y += (-0.38 + Math.sin(time * 0.00028) * 0.11 + pointerX * 0.08 - group.rotation.y) * 0.06;
        group.rotation.x += (-0.1 - pointerY * 0.06 - group.rotation.x) * 0.06;
        group.position.y = Math.sin(time * 0.0005) * 0.08;
        gem.rotation.x = time * 0.0003;
        gem.rotation.y = time * 0.0004;
        renderer.render(scene, camera);
      }
      frame = window.requestAnimationFrame(animate);
    };
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    visibility.observe(element);
    frame = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(frame);
      pointerHost?.removeEventListener("pointermove", pointerMove);
      pointerHost?.removeEventListener("pointerleave", pointerLeave);
      visibility.disconnect();
      observer.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="pointer-events-none absolute inset-0 h-full w-full" />;
}
