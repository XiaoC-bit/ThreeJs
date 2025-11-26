import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { OutlinePass } from "three/addons/postprocessing/OutlinePass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { MapControls } from "three/addons/controls/MapControls.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { useEffect } from "react";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";

const Scene = () => {
  let scene = null;
  let camera = null;
  let renderer = null;
  let orbitControl = null;
  let transformControl = null;
  let raycaster = null;
  let pointer = null;
  let composer = null;
  let outlinePass = null;
  let outlinePassRed = null;
  let renderTarget = null;
  let mixers = [];
  let robotModels = [];
  let machModels = [];
  let clips = [];
  let clock = new THREE.Clock();
  let flyControls = null;

  const createScene = () => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );

    renderer = new THREE.WebGLRenderer({ antialias: true });

    renderer.setClearColor(0x444444, 1.0);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);

    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    //使用了轮廓发光，导致锯齿。
    //解决方案 https://discourse.threejs.org/t/antialiasing-not-working-in-outlinepass/19575/8
    renderTarget = new THREE.WebGLRenderTarget(size.width, size.height, {
      samples: 4,
      type: THREE.HalfFloatType,
    });

    document.body.querySelector("#container").appendChild(renderer.domElement);

    camera.position.z = 100;
    camera.position.y = 100;

    orbitControl = new OrbitControls(camera, renderer.domElement);
    orbitControl.listenToKeyEvents(window); // optional
    orbitControl.keys = {
      LEFT: "ArrowLeft", //left arrow
      UP: "ArrowUp", // up arrow
      RIGHT: "ArrowRight", // right arrow
      BOTTOM: "ArrowDown", // down arrow
    };

    //添加坐标轴
    // const axesHelper = new THREE.AxesHelper(15);
    // scene.add(axesHelper);

    transformControl = new TransformControls(camera, renderer.domElement);
    scene.add(transformControl);
    transformControl.addEventListener("dragging-changed", function (event) {
      //拖拽时，禁用轨道控制器
      orbitControl.enabled = !event.value;
    });

    //初始化射线投射器
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    flyControls = new MapControls(camera, renderer.domElement);
    flyControls.enableDamping = true;

    flyControls.dampingFactor = 0.5;
  };

  // 添加地平线网格
  const addGrid = () => {
    const gridHelper = new THREE.GridHelper(200, 200);
    scene.add(gridHelper);
  };

  const createLight = () => {
    // 环境光
    const light = new THREE.AmbientLight(0x444444, 50); // soft white light
    scene.add(light);
  };

  const loadRobot = async (file) => {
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

          if (robotModels.length === 0) {
            baseObj.add(model);
            scene.add(baseObj);
          } else {
            baseObj.add(model);
            let parentModel = robotModels[robotModels.length - 1];

            parentModel.add(baseObj);
            baseObj.position.copy(parentModel.worldToLocal(model.position));
            model.position.x = 0;
            model.position.y = 0;
            model.position.z = 0;
          }
          robotModels.push(baseObj);
          resolve();
        },
        undefined,
        reject
      );
    });
  };

  const loadMach = async (file) => {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.load(
        file,
        async function (gltf) {
          let model = gltf.scene.children[0];
          // wait until the model can be added to the scene without blocking due to shader compilation
          await renderer.compileAsync(model, camera, scene);
          scene.add(model);
          machModels.push(model);
          resolve(model);
        },
        undefined,
        reject
      );
    });
  };

  // 创建移动动画
  function createRobotPosAnimation(object) {
    // 移动
    const gridSize = 20; // 你可以根据需要设置网格大小
    const rowCount = 6; // 行数
    const columnCount = 6; // 列数

    // 存储关键帧的数组
    const keyFrames = [];

    // 初始点位置
    const initialPosition = new THREE.Vector3(-60, 0, -40);

    let dir = 1;
    let position = initialPosition.clone();
    // 生成关键帧
    for (let row = 0; row < rowCount; row++) {
      for (let column = 0; column < columnCount; column++) {
        // 计算当前行列对应的位置，并与初始点进行偏移
        position.x += dir * gridSize;

        // 将位置添加到关键帧数组中
        keyFrames.push(position.toArray());
      }
      if (columnCount === row + 1) break;
      position.z += gridSize;
      keyFrames.push(position.toArray());
      dir *= -1;
    }

    // 创建关键帧轨道
    const moveKeyFrame = new THREE.VectorKeyframeTrack(
      object.name + ".position", // 要控制关键帧的名称
      [...Array(rowCount * columnCount + rowCount - 1).keys()], // 定义帧数数组，从0到rowCount * columnCount - 1
      keyFrames.flat() // 将关键帧数组展平为一维数组
    );

    // 动画剪辑
    const clip = new THREE.AnimationClip(
      object.name + ".Action", //动画名称
      -1, //动画持续时间
      [moveKeyFrame] //轨迹
    );
    clips.push(clip);

    // 通过创建动画混合器实例，实现要做动画的物体与动画关联起来
    const mixer = new THREE.AnimationMixer(object);
    mixers.push(mixer);
    // 通过动画混合器的clipAction方法，实现动画剪辑AnimationClip与动画混合器的关联
    const clipAction = mixer.clipAction(clip);
    clipAction.play();
  }

  function createMachPosAnimation(object, { x = 0, y = 0, z = 0 }) {
    // 创建关键帧轨道
    const moveKeyFrame = new THREE.VectorKeyframeTrack(
      object.name + ".position", // 要控制关键帧的名称
      [0, 1, 2],
      [0, 0, 0, x, y, z, 0, 0, 0]
    );

    // 动画剪辑
    const clip = new THREE.AnimationClip(
      object.name + ".Action", //动画名称
      -1, //动画持续时间
      [moveKeyFrame] //轨迹
    );
    clips.push(clip);

    // 通过创建动画混合器实例，实现要做动画的物体与动画关联起来
    const mixer = new THREE.AnimationMixer(object);
    mixers.push(mixer);
    // 通过动画混合器的clipAction方法，实现动画剪辑AnimationClip与动画混合器的关联
    const clipAction = mixer.clipAction(clip);
    clipAction.play();
  }

  //创建旋转动画
  function createRotAnimation(
    object,
    { x = false, y = false, z = false, reverse = false }
  ) {
    let axes = null;
    if (x) axes = new THREE.Vector3(1, 0, 0);
    else if (y) axes = new THREE.Vector3(0, 1, 0);
    else if (z) axes = new THREE.Vector3(0, 0, 1);

    const qInitial = new THREE.Quaternion().setFromAxisAngle(axes, 0); //起点角度
    const angle = reverse ? -Math.PI / 2 : Math.PI / 2;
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
      4, //动画持续时间
      [rotationKeyFrame] //轨迹
    );
    clips.push(clip);

    // 通过创建动画混合器实例，实现要做动画的物体与动画关联起来
    const mixer = new THREE.AnimationMixer(object);
    mixers.push(mixer);
    // 通过动画混合器的clipAction方法，实现动画剪辑AnimationClip与动画混合器的关联
    const clipAction = mixer.clipAction(clip);
    clipAction.play();
  }

  const animate = () => {
    requestAnimationFrame(animate);
    //orbitControl.update();
    // 获取流失的时间delta
    const delta = clock.getDelta();
    // 更新mixer，delta 一个时间的概念
    mixers.map((mixer) => {
      mixer.update(delta);
    });

    flyControls.update();

    //renderer.render(scene, camera);
    composer.render();
    outlinePass.selectedObjects = [
      robotModels[0],
      machModels[1],
      machModels[3],
      machModels[15],
    ];

    outlinePassRed.selectedObjects = [
      machModels[20]
    ];
  };

  const createOutline = () => {
    //后期效果合成器
    composer = new EffectComposer(renderer,renderTarget);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    outlinePass = new OutlinePass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      scene,
      camera
    );
    outlinePass.edgeStrength = 2; // 轮廓强度
    outlinePass.edgeGlow = 5; // 轮廓发光强度
    outlinePass.edgeThickness = 2; // 轮廓厚度
    outlinePass.visibleEdgeColor.set(parseInt(0x00ff00)); // 呼吸显示的颜色
    outlinePass.pulsePeriod = 0.9; // 闪烁频率，设为0表示不闪烁
    composer.addPass(outlinePass);

    const smaaPass = new SMAAPass(
      window.innerWidth * renderer.getPixelRatio(),
      window.innerHeight * renderer.getPixelRatio()
    );
    composer.addPass(smaaPass);

    // let glitchPass = new GlitchPass();
    // composer.addPass(glitchPass);
  };


  
  const createOutlineRed = () => {
    outlinePassRed = new OutlinePass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      scene,
      camera
    );
    outlinePassRed.edgeStrength = 2; // 轮廓强度
    outlinePassRed.edgeGlow = 5; // 轮廓发光强度
    outlinePassRed.edgeThickness = 2; // 轮廓厚度
    outlinePassRed.visibleEdgeColor.set(parseInt(0xff0000)); // 呼吸显示的颜色
    outlinePassRed.pulsePeriod = 0.9; // 闪烁频率，设为0表示不闪烁
    composer.addPass(outlinePassRed);

    // let glitchPass = new GlitchPass();
    // composer.addPass(glitchPass);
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
    const intersects = raycaster.intersectObjects(
      [...robotModels, ...machModels],
      true
    );

    if (intersects.length === 0) {
      transformControl.detach();
      transformControl.visiable = false;
      return;
    }

    let selectObject = intersects[0].object;
    let modelSelect = null;

    while (selectObject) {
      if (robotModels.includes(selectObject)) {
        modelSelect = selectObject;
        break;
      }

      if (machModels.includes(selectObject)) {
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
    //transformControl.setMode("rotate");
    transformControl.attach(modelSelect);
  }

  useEffect(() => {
    createScene();
    //addGrid();
    createLight();
    createOutline();
    createOutlineRed();
    //window.addEventListener("mousedown", onMouseDown);
    (async () => {
      await loadRobot("base.glb");
      await loadRobot("1axes.glb");
      await loadRobot("2axes.glb");
      await loadRobot("3axes.glb");
      await loadRobot("4axes.glb");
      await loadRobot("5axes.glb");

      robotModels[0].position.x = -50;
      robotModels[0].position.y = 0;
      robotModels[0].position.z = -40;

      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 6; col++) {
          let mach = await loadMach("mach.glb");

          mach.scale.x = 0.5;
          mach.scale.y = 0.5;
          mach.scale.z = 0.5;

          mach.position.x = -50 + col * 20;
          mach.position.z = -50 + row * 20;

          createMachPosAnimation(mach.children[0].children[0], { x: 500 });
          createMachPosAnimation(mach.children[0].children[1], { x: -500 });
        }
      }

      createRobotPosAnimation(robotModels[0]);
      createRotAnimation(robotModels[1], { y: true });
      createRotAnimation(robotModels[2], { x: true });
      createRotAnimation(robotModels[3], { x: true, reverse: true });
      createRotAnimation(robotModels[4], { z: true, reverse: true });
      createRotAnimation(robotModels[5], { x: true, reverse: true });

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
      robotModels[0],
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

  return <div id="container"></div>;
};

export default Scene;
