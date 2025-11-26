import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  CSS2DRenderer,
  CSS2DObject,
} from "three/addons/renderers/CSS2DRenderer.js";
import { useEffect } from "react";


import ReactDOM from 'react-dom';
import TestPage from '../pages/TestPage'

const Scene = () => {
  let scene = null;
  let camera = null;
  let renderer = null;
  let orbitControl = null;
  let transformControl = null;
  let raycaster = null;
  let pointer = null;
  let models = [];
  let twoDRenderer = null;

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

    twoDRenderer = new CSS2DRenderer();
    twoDRenderer.setSize(window.innerWidth, window.innerHeight);
    twoDRenderer.domElement.style.position = "absolute";
    twoDRenderer.domElement.style.top = "0px";
    document.body.appendChild(twoDRenderer.domElement);

    camera.position.z = 5;

    //orbitControl = new OrbitControls(camera, renderer.domElement);

    orbitControl = new OrbitControls(camera, twoDRenderer.domElement);
    orbitControl.listenToKeyEvents(window); // optional
    orbitControl.keys = {
      LEFT: "ArrowLeft", //left arrow
      UP: "ArrowUp", // up arrow
      RIGHT: "ArrowRight", // right arrow
      BOTTOM: "ArrowDown", // down arrow
    };

    //添加坐标轴
    const axesHelper = new THREE.AxesHelper(15);
    scene.add(axesHelper);

    transformControl = new TransformControls(camera, twoDRenderer.domElement);
    scene.add(transformControl);
    transformControl.addEventListener("dragging-changed", function (event) {
      //拖拽时，禁用轨道控制器
      orbitControl.enabled = !event.value;
    });

    //初始化射线投射器
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
  };

  // 添加地平线网格
  const addGrid = () => {
    const gridHelper = new THREE.GridHelper(100, 100);
    scene.add(gridHelper);
  };

  const createLight = () => {
    // 环境光
    const light = new THREE.AmbientLight(0x222222, 100); // soft white light
    scene.add(light);
  };

  const loadGLTF = async (file) => {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.load(
        file,
        async function (gltf) {
          let model = gltf.scene.children[0];
          // wait until the model can be added to the scene without blocking due to shader compilation
          await renderer.compileAsync(model, camera, scene);

          let baseObj = new THREE.Object3D();
          baseObj.position.x = 0;
          baseObj.position.y = 0;
          baseObj.position.z = 0;
          if (models.length === 0) {
            baseObj.add(model);
            scene.add(baseObj);

            const container = document.createElement("div");
            ReactDOM.render(<TestPage />, container);

            const earthLabel = new CSS2DObject(container);
            earthLabel.position.set(0, 6, 0);
            earthLabel.center.set(0, 1);
            baseObj.add(earthLabel);
            earthLabel.layers.set(0);
          } else {
            baseObj.add(model);
            let parentModel = models[models.length - 1];

            parentModel.add(baseObj);
            baseObj.position.copy(parentModel.worldToLocal(model.position));
            model.position.x = 0;
            model.position.y = 0;
            model.position.z = 0;

            //问题点：如果模型的坐标原点旋转了，那么添加到父模型中，没有找到合适的方法转换。
            // baseObj.rotation.copy(model.rotation);
            // model.rotation.x = 0;
            // model.rotation.y = 0;
            // model.rotation.z = 0;
          }
          models.push(baseObj);
          resolve();
        },
        undefined,
        reject
      );
    });
  };

  const animate = () => {
    requestAnimationFrame(animate);

    orbitControl.update();

    twoDRenderer.render(scene, camera);
    renderer.render(scene, camera);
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
    const intersects = raycaster.intersectObjects(models, true);

    if (intersects.length === 0) {
      transformControl.detach();
      transformControl.visiable = false;
      return;
    }

    let selectObject = intersects[0].object;
    let index = -1;
    while (selectObject) {
      if (models.includes(selectObject)) {
        index = models.indexOf(selectObject);
        break;
      }
      selectObject = selectObject.parent;
    }
    if (index === -1) {
      transformControl.detach();
      transformControl.visiable = false;
      return;
    }
    console.log(index);

    transformControl.showX = false;
    transformControl.showY = false;
    transformControl.showZ = false;

    if (index === 0) {
      //基座
    } else if (index === 1) {
      transformControl.showY = true;
    } else if (index === 2) {
      transformControl.showX = true;
    } else if (index === 3) {
      transformControl.showX = true;
    } else if (index === 4) {
      transformControl.showZ = true;
    } else if (index === 5) {
      transformControl.showX = true;
    }

    transformControl.space = "local";
    transformControl.setMode("rotate");
    transformControl.attach(selectObject);
  }

  useEffect(() => {
    createScene();
    addGrid();
    createLight();

    window.addEventListener("mousedown", onMouseDown);
    (async () => {
      await loadGLTF("base.glb");
      await loadGLTF("1axes.glb");
      await loadGLTF("2axes.glb");
      await loadGLTF("3axes.glb");
      await loadGLTF("4axes.glb");
      await loadGLTF("5axes.glb");
      animate();
    })();
  });

  return <div id="container"></div>;
};

export default Scene;
