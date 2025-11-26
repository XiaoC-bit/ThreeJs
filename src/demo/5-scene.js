import * as THREE from "three";
import { useEffect } from "react";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { OutlinePass } from "three/addons/postprocessing/OutlinePass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GlitchPass } from "three/addons/postprocessing/GlitchPass.js";

const Scene = () => {
  let scene = null;
  let camera = null;
  let cube = null;
  let sphere = null;
  let renderer = null;
  let controls = null;
  let composer = null;
  let outlinePass = null;
  let material = null;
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
    const material = new THREE.MeshBasicMaterial({ color: 0x000000 });
    cube = new THREE.Mesh(geometry, material);
    scene.add(cube);
  };

  const createSphere = () => {
    // 创建球体
    const geometry = new THREE.SphereGeometry(1, 20, 20); // 参数：半径、水平分段数、垂直分段数
    material = new THREE.MeshBasicMaterial({
      color: 0x000000,
    });
    sphere = new THREE.Mesh(geometry, material);
    sphere.position.x = 5;
    scene.add(sphere);
  };

  const createOutline = () => {
    //后期效果合成器
    composer = new EffectComposer(renderer);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    outlinePass = new OutlinePass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      scene,
      camera
    );
    outlinePass.edgeStrength = 10; // 轮廓强度
    outlinePass.edgeGlow = 5; // 轮廓发光强度
    outlinePass.edgeThickness = 2; // 轮廓厚度
    outlinePass.visibleEdgeColor.set(parseInt(0x00ff00)); // 呼吸显示的颜色
    outlinePass.pulsePeriod = 0.1; // 闪烁频率，设为0表示不闪烁
    composer.addPass(outlinePass);

    
    // let glitchPass = new GlitchPass();
    // composer.addPass(glitchPass);

  };

  const createLight = () => {
    // 灯光
    // 环境光
    const light = new THREE.AmbientLight(0xffffff, 500); // soft white light
    scene.add(light);
    //直线光源
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5); // 参数：光源颜色、光源强度
    directionalLight.position.set(3, 3, 3); // 设置光源位置
    directionalLight.castShadow = true; // 设置光照投射阴影
    scene.add(directionalLight);

    //点光源
    const pointlight = new THREE.PointLight(0xffffff, 100, 100);
    pointlight.power = 200;
    pointlight.position.set(3, 3, 3);
    pointlight.castShadow = true; // 设置光照投射阴影

    scene.add(pointlight);
  };

  const animate = () => {
    requestAnimationFrame(animate);

    composer.render();
    outlinePass.selectedObjects = [cube, sphere];

    //不要再用renderer
    //renderer.render(scene, camera);
  };

  useEffect(() => {
    createScene();
    createLight();
    createCube();
    createSphere();
    createOutline();
    animate();
  });

  return <div id="container"></div>;
};

export default Scene;
