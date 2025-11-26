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
  let sphere = null;
  let raycaster = null;
  let pointer = null;

  const createScene = () => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );

    renderer = new THREE.WebGLRenderer();
    renderer.setPixelRatio( window.devicePixelRatio );
    renderer.setSize(window.innerWidth, window.innerHeight);

    document.body.querySelector("#container").appendChild(renderer.domElement);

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
    scene.add(transformControl);
    transformControl.addEventListener("dragging-changed", function (event) {
      //拖拽时，禁用轨道控制器
      orbitControl.enabled = !event.value;
    });

    //添加坐标轴
    const axesHelper = new THREE.AxesHelper(15);
    scene.add(axesHelper);

    //初始化射线投射器
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
  };

  const createCube = () => {
    const geometry = new THREE.BoxGeometry(1, 2, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x0000cc });
    cube = new THREE.Mesh(geometry, material);
    scene.add(cube);
  };

  const createSphere = () => {
    // 创建球体
    const geometry = new THREE.SphereGeometry(1, 20, 20); // 参数：半径、水平分段数、垂直分段数
    const material = new THREE.MeshBasicMaterial({
      color: 0x0000cc,
    });
    sphere = new THREE.Mesh(geometry, material);
    sphere.position.x = 5;
    scene.add(sphere);
  };

  const render = () => {
    orbitControl.update();
    renderer.render(scene, camera);
  };

  const animate = () => {
    requestAnimationFrame(animate);

    render();
  };

  function onMouseDown(event) {

    event.preventDefault();

    //变换控制器拖动时，禁止更新射线
    if (transformControl.dragging) {
      return;
    }

    // 将鼠标位置归一化为设备坐标。x 和 y 方向的取值范围是 (-1 to +1)
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

    // 通过摄像机和鼠标位置更新射线
    raycaster.setFromCamera(pointer, camera);
    // 计算物体和射线的焦点
    const intersects = raycaster.intersectObjects([cube,sphere]);

    if (intersects.length === 0) {
      transformControl.detach();
      transformControl.visiable = false;
      return;
    }

    transformControl.attach(intersects[0].object);
  }

  function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  useEffect(() => {
    createScene();
    createCube();
    createSphere();

    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("resize", onWindowResize);
    animate();
  });

  return <div id="container"></div>;
};

export default Scene;
