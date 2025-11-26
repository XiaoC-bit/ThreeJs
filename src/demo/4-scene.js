import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { useEffect } from "react";

const Scene = () => {
  let scene = null;
  let camera = null;
  let cube = null;
  let sphere = null;
  let renderer = null;
  let controls = null;
  const createScene = () => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );

    renderer = new THREE.WebGLRenderer();
    renderer.setSize(window.innerWidth, window.innerHeight);

    document.body.querySelector("#container").appendChild(renderer.domElement);

    camera.position.z = 5;

    controls = new OrbitControls(camera, renderer.domElement);
    controls.listenToKeyEvents(window); // optional
    controls.keys = {
      LEFT: "ArrowLeft", //left arrow
      UP: "ArrowUp", // up arrow
      RIGHT: "ArrowRight", // right arrow
      BOTTOM: "ArrowDown", // down arrow
    };

    //添加坐标轴
    const axesHelper = new THREE.AxesHelper(15);
    scene.add(axesHelper);
  };

  const createCube = () => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    cube = new THREE.Mesh(geometry, material);
    scene.add(cube);
  };

  const createSphere = () => {
    // 创建球体
    const geometry = new THREE.SphereGeometry(1, 20, 20); // 参数：半径、水平分段数、垂直分段数
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    sphere = new THREE.Mesh(geometry, material);
    sphere.position.x = 5;
    scene.add(sphere);
  };

  const animate = () => {
    requestAnimationFrame(animate);

    renderer.render(scene, camera);
  };

  useEffect(() => {
    createScene();
    createCube();
    createSphere();
    animate();
  });

  return <div id="container"></div>;
};

export default Scene;
