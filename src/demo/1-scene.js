import * as THREE from "three";

import { useEffect } from "react";

const Scene = () => {
  let scene = null;
  let camera = null;
  let cube = null;
  let renderer = null;

  const createScene = () => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.z = 5;

    renderer = new THREE.WebGLRenderer();
    renderer.setSize(window.innerWidth, window.innerHeight);

    document.body.querySelector("#container").appendChild(renderer.domElement);
    
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    cube = new THREE.Mesh(geometry, material);
    scene.add(cube);

  };

  const animate = () => {
    requestAnimationFrame(animate);

    if (cube) {
      cube.rotation.x += 0.01;
      cube.rotation.y += 0.01;
    }

    renderer.render(scene, camera);
  };

  useEffect(() => {
    createScene();
    animate();
  });

  return <div id="container"></div>;
};

export default Scene;
