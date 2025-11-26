import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { useEffect } from "react";

const Scene = () => {
  let scene = null;
  let camera = null;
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

    renderer.setClearColor(0x444444, 1.0);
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

  // 添加地平线网格
  const addGrid = () => {
    const gridHelper = new THREE.GridHelper(100, 100);
    scene.add(gridHelper);
  };

  const createLight = () => {
    // 环境光
    const light = new THREE.AmbientLight(0xffffff, 4); // soft white light
    scene.add(light);

    const slight = new THREE.PointLight(0xffffff, 1000, 100);
    slight.position.set(10, 30, 10);
    scene.add(slight);
  };

  const loadGLTF = async (file) => {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.load(
        file,
        async function (gltf) {
          let model = gltf.scene;
          // wait until the model can be added to the scene without blocking due to shader compilation
          await renderer.compileAsync(model, camera, scene);
          scene.add(model);

          model.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.material.metalness = 0.7;
              child.material.roughness = 0.1;
            }
          });

          model.children[0].children[0].position.z -= 4;
          model.children[0].children[2].position.z += 2.9;
          resolve();
        },
        undefined,
        reject
      );
    });
  };

  const animate = () => {
    requestAnimationFrame(animate);

    controls.update();
    renderer.render(scene, camera);
  };

  useEffect(() => {
    createScene();
    addGrid();
    createLight();
    (async () => {
      await loadGLTF("Brother_U500.glb");
      animate();
    })();
  });

  return <div id="container"></div>;
};

export default Scene;
