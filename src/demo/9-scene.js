import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { useEffect } from "react";
import { FreiChenShader } from "three/examples/jsm/Addons.js";

const Scene = () => {
  let scene = null;
  let camera = null;
  let renderer = null;
  let orbitControl = null;
  let transformControl = null;
  let raycaster = null;
  let pointer = null;
  let mixers = [];
  let models = [];
  let clips = [];
  let clock = new THREE.Clock();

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

    orbitControl = new OrbitControls(camera, renderer.domElement);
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

    transformControl = new TransformControls(camera, renderer.domElement);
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

          baseObj.name = file.split(".")[0];

          if (models.length === 0) {
            baseObj.add(model);
            scene.add(baseObj);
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

  // 创建移动动画
  function createPosAnimation(
    object,
    actionName = "Action",
    reverse = false,
    {
      x = false,
      y = false,
      z = false,
      distance = 2,
      second = 2,
      timeScale = 0.3,
    }
  ) {
    let frame = [];
    if (reverse) {
      frame = [
        object.position.x + (x ? distance : 0),
        object.position.y + (y ? distance : 0),
        object.position.z + (z ? distance : 0),
        object.position.x + 0,
        object.position.y + 0,
        object.position.z + 0, //第一帧位置
      ];
    } else {
      frame = [
        object.position.x + 0,
        object.position.y + 0,
        object.position.z + 0, //第一帧位置
        object.position.x + (x ? distance : 0),
        object.position.y + (y ? distance : 0),
        object.position.z + (z ? distance : 0),
      ];
    }

    // 移动
    const moveKeyFrame = new THREE.VectorKeyframeTrack(
      object.name + ".position", //要控制关键帧的名称
      [0, 1], // 定义三帧
      frame
    );

    // 动画剪辑
    const clip = new THREE.AnimationClip(
      object.name + "." + actionName, //动画名称
      second, //动画持续时间
      [moveKeyFrame] //轨迹
    );
    clips.push(clip);

    // 通过创建动画混合器实例，实现要做动画的物体与动画关联起来
    const mixer = new THREE.AnimationMixer(object);
    mixer.timeScale = timeScale;
    mixers.push(mixer);
    // 通过动画混合器的clipAction方法，实现动画剪辑AnimationClip与动画混合器的关联
    const clipAction = mixer.clipAction(clip);
    clipAction.setLoop(THREE.LoopOnce);
    clipAction.clampWhenFinished = true;
    clipAction.play();
  }

  //创建旋转动画
  function createRotAnimation(
    object,
    {
      x = false,
      y = false,
      z = false,
      angle = Math.PI,
      second = 4,
      timeScale = 1,
    }
  ) {
    let axes = null;
    if (x) axes = new THREE.Vector3(1, 0, 0);
    else if (y) axes = new THREE.Vector3(0, 1, 0);
    else if (z) axes = new THREE.Vector3(0, 0, 1);

    const qInitial = new THREE.Quaternion().setFromAxisAngle(axes, 0); //起点角度
    const qFinal = new THREE.Quaternion().setFromAxisAngle(axes, angle); //终点角度
    const rotationKeyFrame = new THREE.QuaternionKeyframeTrack(
      object.name + ".quaternion",
      [0, 1, 2], //三帧
      [
        qInitial.x,
        qInitial.y,
        qInitial.z,
        qInitial.w, //第一帧
        qFinal.x,
        qFinal.y,
        qFinal.z,
        qFinal.w, //第二帧
        qInitial.x,
        qInitial.y,
        qInitial.z,
        qInitial.w, //第三帧
      ]
    );

    // 动画剪辑
    const clip = new THREE.AnimationClip(
      object.name + ".Action", //动画名称
      second, //动画持续时间
      [rotationKeyFrame] //轨迹
    );
    clips.push(clip);

    // 通过创建动画混合器实例，实现要做动画的物体与动画关联起来
    const mixer = new THREE.AnimationMixer(object);
    mixer.timeScale = timeScale;
    mixers.push(mixer);
    // 通过动画混合器的clipAction方法，实现动画剪辑AnimationClip与动画混合器的关联
    const clipAction = mixer.clipAction(clip);
    clipAction.play();
  }

  const animate = () => {
    requestAnimationFrame(animate);

    orbitControl.update();
    // 获取流失的时间delta
    const delta = clock.getDelta();
    // 更新mixer，delta 一个时间的概念
    mixers.map((mixer) => {
      mixer.update(delta);
    });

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
    let modelSelect = null;

    while (selectObject) {
      if (models.includes(selectObject)) {
        modelSelect = selectObject;
        break;
      }
      selectObject = selectObject.parent;
    }
    if (modelSelect === null) {
      transformControl.detach();
      transformControl.visiable = false;
      return;
    }
    transformControl.space = "local";
    transformControl.setMode("rotate");
    transformControl.attach(modelSelect);
  }

  function createPosAnimation2(
    object,
    object2,
    actionName = "Action",
    reverse = false,
    {
      x = false,
      y = false,
      z = false,
      distance = 2,
      second = 2,
      timeScale = 0.3,
    }
  ) {
    let frame = [];
    if (reverse) {
      frame = [
        object.position.x + (x ? distance : 0),
        object.position.y + (y ? distance : 0),
        object.position.z + (z ? distance : 0),
        object.position.x + 0,
        object.position.y + 0,
        object.position.z + 0, //第一帧位置
      ];
    } else {
      frame = [
        object.position.x + 0,
        object.position.y + 0,
        object.position.z + 0, //第一帧位置
        object.position.x + (x ? distance : 0),
        object.position.y + (y ? distance : 0),
        object.position.z + (z ? distance : 0),
      ];
    }

    // 移动
    const moveKeyFrame = new THREE.VectorKeyframeTrack(
      object.name + ".position", //要控制关键帧的名称
      [0, 1], // 定义三帧
      frame
    );

    distance = 2.9;
    if (reverse) {
      frame = [
        object.position.x + (x ? distance : 0),
        object.position.y + (y ? distance : 0),
        object.position.z + (z ? distance : 0),
        object.position.x + 0,
        object.position.y + 0,
        object.position.z + 0, //第一帧位置
      ];
    } else {
      frame = [
        object.position.x + 0,
        object.position.y + 0,
        object.position.z + 0, //第一帧位置
        object.position.x + (x ? distance : 0),
        object.position.y + (y ? distance : 0),
        object.position.z + (z ? distance : 0),
      ];
    }

    const moveKeyFrame1 = new THREE.VectorKeyframeTrack(
      object2.name + ".position", //要控制关键帧的名称
      [0, 1], // 定义三帧
      frame
    );

    // 动画剪辑
    const clip = new THREE.AnimationClip(
      actionName, //动画名称
      second, //动画持续时间
      [moveKeyFrame1, moveKeyFrame] //轨迹
    );
    clips.push(clip);

    // 通过创建动画混合器实例，实现要做动画的物体与动画关联起来
    const mixer = new THREE.AnimationMixer(object);
    mixer.timeScale = timeScale;
    mixers.push(mixer);

    const mixer2 = new THREE.AnimationMixer(object2);
    mixer2.timeScale = timeScale;
    mixers.push(mixer2);

    // 通过动画混合器的clipAction方法，实现动画剪辑AnimationClip与动画混合器的关联
    const clipAction = mixer.clipAction(clip);
    clipAction.play();

    mixer2.clipAction(clip).play();
  }

  useEffect(() => {
    createScene();
    addGrid();
    createLight();

    window.addEventListener("mousedown", onMouseDown);
    (async () => {
      await loadGLTF("Brother_U500.glb");

      createPosAnimation2(
        models[0].children[0].children[0],
        models[0].children[0].children[2],
        "openDoor",
        false,
        {
          z: true,
          distance: -2.9,
        }
      );

      
      createPosAnimation2(
        models[0].children[0].children[0],
        models[0].children[0].children[2],
        "closeDoor",
        true,
        {
          z: true,
          distance: -2.9,
        }
      );

      // createPosAnimation(models[0].children[0].children[0], "openDoor", false, {
      //   z: true,
      //   distance: -2.9,
      // });

      // createPosAnimation(models[0].children[0].children[2], "openDoor", false, {
      //   z: true,
      //   distance: 2.9,
      // });

      // createPosAnimation(models[0].children[0].children[0], "closeDoor", true, {
      //   z: true,
      //   distance: -2.9,
      // });

      // createPosAnimation(models[0].children[0].children[2], "closeDoor", true, {
      //   z: true,
      //   distance: 2.9,
      // });

      /**
 * 
          model.children[0].children[0].position.z -= 4;
          model.children[0].children[2].position.z += 2.9;
 * 
 */
      // createRotAnimation(models[1], {
      //   y: true,
      //   angle: Math.PI,
      //   timeScale: 0.5,
      // });

      animate();
    })();
  });

  const link = document.createElement("a");
  link.style.display = "none";
  document.body.appendChild(link); // Firefox workaround, see #6594

  function save(blob, filename) {
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();

    // URL.revokeObjectURL( url ); breaks Firefox...
  }

  const click = () => {
    const exporter = new GLTFExporter();

    const options = {
      binary: true,
      animations: clips,
    };
    // Parse the input and generate the glTF output
    exporter.parse(
      models[0],
      // called when the gltf has been generated
      function (gltf) {
        save(new Blob([gltf], { type: "text/plain" }), "model.glb");
      },
      // called when there is an error in the generation
      function (error) {
        console.log("An error happened");
      },
      options
    );
  };

  return (
    <div id="container">
      <button onClick={click}>导出动画</button>
    </div>
  );
};

export default Scene;
