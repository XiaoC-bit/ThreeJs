import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { useEffect } from "react";

const Scene = () => {
  let scene = null;
  let camera = null;
  let cube = null;
  let renderer = null;
  let orbitControl = null;
  let transformControl = null;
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

    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    cube = new THREE.Mesh(geometry, material);
    scene.add(cube);

    camera.position.z = 5;

    orbitControl = new OrbitControls(camera, renderer.domElement);
    orbitControl.listenToKeyEvents(window); // optional
    orbitControl.keys = {
      LEFT: "ArrowLeft", //left arrow
      UP: "ArrowUp", // up arrow
      RIGHT: "ArrowRight", // right arrow
      BOTTOM: "ArrowDown", // down arrow
    };

    transformControl = new TransformControls(camera, renderer.domElement);
    transformControl.setMode("scale");
    scene.add(transformControl);
    transformControl.addEventListener("dragging-changed", function (event) {
      //拖拽时，禁用轨道控制器
      orbitControl.enabled = !event.value;
    });
    transformControl.attach(cube);
  };

  const animate = () => {
    requestAnimationFrame(animate);

    //屏蔽正方体旋转，更好观察轨道控制器
    // if (cube) {
    //   cube.rotation.x += 0.01;
    //   cube.rotation.y += 0.01;
    // }

    orbitControl.update();
    renderer.render(scene, camera);
  };

  useEffect(() => {
    createScene();
    animate();
  });

  return <div id="container"></div>;
};

export default Scene;
