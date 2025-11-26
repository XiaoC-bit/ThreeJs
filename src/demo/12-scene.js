import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { useEffect, useRef, useState } from "react";
import * as CANNON from "cannon-es";
import { threeToCannon, ShapeType } from "three-to-cannon";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Select } from "antd";

const Scene = () => {
  const [axis, setAxis] = useState(0);
  const [modelNum, setModelNum] = useState(3);
  const robotBody = useRef([]);

  let scene = null;
  let camera = null;
  //let cube = null;
  let sphere = null;
  let renderer = null;
  let controls = null;
  const models = useRef([]);

  let world = null;
  //let cubeBody = null;
  const sphereBody = useRef(null);

  let defaultMaterial = null;
  let robotMaterial = null;

  // 根据几何体创建Cannon.js碰撞形状
  function createCannonShape(geometry) {
    let cannonShape;

    // 判断几何体类型并创建对应的Cannon.js碰撞形状
    if (geometry instanceof THREE.BufferGeometry) {
      // 从BufferGeometry创建Cannon.js三角形网格形状
      const vertices = geometry.attributes.position.array;
      const indices = geometry.index ? geometry.index.array : null;
      cannonShape = new CANNON.Trimesh(vertices, indices);
    } else {
      console.warn(
        "Unsupported geometry type for conversion to Cannon.js shape:",
        geometry.constructor.name
      );
      return null;
    }

    return cannonShape;
  }

  const createRobotCannon = () => {
    let offsets = [];
    for (let i = 0; i < modelNum; i++) {
      offsets.push({
        x: 0,
        y: 0,
        z: 0,
      });
    }
    offsets[0] = {
      x: 0.03,
      y: 0.4,
      z: -0.35,
    };
    offsets[1] = {
      x: -0.25,
      y: 1.6,
      z: 0,
    };
    offsets[2] = {
      x: 0,
      y: 3,
      z: 0,
    };
    for (let i = 0; i < 3; i++) {
      let tmpModal = models.current[i].children[0];
      const result = threeToCannon(tmpModal);
      // const result = threeToCannon(models.current[i], {type: ShapeType.MESH});
      let mass = 0.01;
      mass = Math.pow(10, modelNum - i);
      mass = 0;
      const { shape, offset, orientation } = result;

      let body = new CANNON.Body({
        mass: mass,
        position: new CANNON.Vec3(
          tmpModal.position.x + offsets[i].x,
          tmpModal.position.y + offsets[i].y,
          tmpModal.position.z + offsets[i].z
        ),
      });

      // 增加阻尼
      body.linearDamping = 0.9; // 增加线性阻尼
      body.angularDamping = 0.9; // 增加角度阻尼

      robotBody.current.push(body);
      body.material = robotMaterial;
      // Add the shape to a CANNON.Body.
      body.addShape(shape, offset, orientation);
      world.addBody(body);
    }
    // for (let i = 0; i < modelNum - 1; i++) {
    //   const pivot = new CANNON.Vec3(1, 0, 0); // 设置约束的中心点
    //   // 创建LockConstraint
    //   const lockConstraint = new CANNON.LockConstraint(
    //     robotBody.current[i],
    //     robotBody.current[i + 1],
    //     {
    //       maxForce: 1e6,
    //     }
    //   );
    //   // lockConstraint.maxForce = 1e6;
    //   world.addConstraint(lockConstraint);
    // }
    return;
    // 创建关节约束
    const pivot = new CANNON.Vec3(0, -2, 0); // 关节的中心点
    const hingeConstraint = new CANNON.HingeConstraint(
      robotBody.current[0],
      robotBody.current[1],
      {
        pivotA: pivot,
        pivotB: new CANNON.Vec3(0, 1.5, 0), // 相对于小臂的pivot位置
        axisA: new CANNON.Vec3(1, 0, 0),
        axisB: new CANNON.Vec3(1, 0, 0),
      }
    );
    world.addConstraint(hingeConstraint);
  };

  function createDebugModel(cannonBody) {
    const debugModel = new THREE.Group(); // 创建一个 Three.js Group，用于容纳所有形状的 Debug 模型

    // 遍历刚体的所有形状
    cannonBody.shapes.forEach((shape, index) => {
      let geometry, material;

      if (shape instanceof CANNON.Sphere) {
        // 创建球体几何体
        geometry = new THREE.SphereGeometry(shape.radius, 32, 32);
      } else if (shape instanceof CANNON.Box) {
        // 创建立方体几何体
        const halfExtents = new THREE.Vector3().copy(shape.halfExtents);
        geometry = new THREE.BoxGeometry(
          halfExtents.x * 2,
          halfExtents.y * 2,
          halfExtents.z * 2
        );
      } else if (shape instanceof CANNON.Trimesh) {
        // 创建三角网格几何体
        const vertices = shape.vertices;
        const indices = shape.indices;
        geometry = new THREE.BufferGeometry();
        geometry.setAttribute(
          "position",
          new THREE.BufferAttribute(new Float32Array(vertices), 3)
        );
        geometry.setIndex(indices);
      } else {
        // 其他形状，暂时未处理
        console.warn(
          "Unsupported shape type for debugging:",
          shape.constructor.name
        );
        return;
      }

      // 创建材质
      material = new THREE.MeshBasicMaterial({
        color: 0xff0000,
        wireframe: true,
      });

      // 创建 Three.js 模型
      const debugSubModel = new THREE.Mesh(geometry, material);

      // 将子模型添加到父级 Group 中
      debugModel.add(debugSubModel);
    });

    // 设置 Debug 模型的位置和旋转与物理世界模型保持一致
    debugModel.position.copy(cannonBody.position);
    debugModel.quaternion.copy(cannonBody.quaternion);
    return debugModel;
  }

  function getRandomColor() {
    var r = Math.random(); // 随机生成 0 到 1 之间的数值
    var g = Math.random();
    var b = Math.random();
    return new THREE.Color(r, g, b);
  }

  const createScene = () => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );

    world = new CANNON.World();
    world.gravity.set(0, -9.8, 0);

    defaultMaterial = new CANNON.Material("default");
    robotMaterial = new CANNON.Material("robot");
    const contactMaterial = new CANNON.ContactMaterial(
      defaultMaterial,
      robotMaterial,
      {
        friction: 0, // 摩擦力
        restitution: 0.3, // 补偿（反弹力） 1为弹至原始位置
      }
    );
    world.addContactMaterial(contactMaterial);

    {
      const contactMaterial = new CANNON.ContactMaterial(
        defaultMaterial,
        robotMaterial,
        {
          friction: 0, // 摩擦力
          restitution: 0, // 补偿（反弹力） 1为弹至原始位置
        }
      );
      world.addContactMaterial(contactMaterial);
    }

    renderer = new THREE.WebGLRenderer();
    renderer.setSize(window.innerWidth, window.innerHeight);

    document.body.querySelector("#container").appendChild(renderer.domElement);

    camera.position.x = 5;
    camera.position.y = 5;
    camera.position.z = 5;

    controls = new OrbitControls(camera, renderer.domElement);
    // controls.listenToKeyEvents(window); // optional
    // controls.keys = {
    //   LEFT: "ArrowLeft", //left arrow
    //   UP: "ArrowUp", // up arrow
    //   RIGHT: "ArrowRight", // right arrow
    //   BOTTOM: "ArrowDown", // down arrow
    // };

    //添加坐标轴
    const axesHelper = new THREE.AxesHelper(15);
    scene.add(axesHelper);
  };

  const createCube = () => {
    // const geometry = new THREE.BoxGeometry(2, 2, 2);
    // const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    // cube = new THREE.Mesh(geometry, material);
    // scene.add(cube);
    // const cubeShape = new CANNON.Box(new CANNON.Vec3(1, 1, 1));
    // cubeBody = new CANNON.Body({ mass: 1, shape: cubeShape });
    // cubeBody.position.set(0, 3, 3);
    // cubeBody.material = defaultMaterial;
    // world.addBody(cubeBody);
  };

  const createSphere = () => {
    // 创建球体
    const geometry = new THREE.SphereGeometry(1, 20, 20); // 参数：半径、水平分段数、垂直分段数
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    sphere = new THREE.Mesh(geometry, material);
    sphere.visible = false;
    scene.add(sphere);

    const sphereShape = new CANNON.Sphere(1);
    sphereBody.current = new CANNON.Body({ mass: 1, shape: sphereShape });
    sphereBody.current.position.set(5, 1, 0);
    sphereBody.current.material = defaultMaterial;
    world.addBody(sphereBody.current);

    //碰撞检测
    sphereBody.current.addEventListener("collide", function (e) {
      for (let i = 0; i < modelNum; i++) {
        if (e.body === robotBody[i]) {
          sphere.material.color.set(getRandomColor());
          //约束
          // const constraint = new CANNON.LockConstraint(sphereBody, cubeBody);
          // world.addConstraint(constraint);
        }
      }
    });
  };

  const createPlane = () => {
    // // 创建平面
    const planeGeometry = new THREE.PlaneGeometry(100, 100); // 参数：宽度、高度
    // 创建标准材质
    const materialplane = new THREE.MeshBasicMaterial({
      color: 0x666666,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(planeGeometry, materialplane); // 根据几何体和材质创建平面
    plane.position.set(0, 0, 0); // 设置平面位置
    plane.rotation.x = -Math.PI / 2; // 设置平面旋转
    // 接收阴影
    plane.receiveShadow = true;
    scene.add(plane);

    let floorBody = new CANNON.Body();
    floorBody.mass = 0; //质量  质量为0时表示该物体是一个固定的物体即不可破坏
    floorBody.addShape(new CANNON.Plane()); //设置刚体的形状为CANNON.Plane 地面形状
    floorBody.material = defaultMaterial; //设置材质
    // 由于平面初始化是是竖立着的，所以需要将其旋转至跟现实中的地板一样 横着
    // 在cannon.js中，我们只能使用四元数(Quaternion)来旋转，可以通过setFromAxisAngle(…)方法，第一个参数是旋转轴，第二个参数是角度
    floorBody.quaternion.setFromAxisAngle(
      new CANNON.Vec3(-1, 0, 0),
      Math.PI * 0.5
    );
    world.addBody(floorBody);
  };

  const animate = () => {
    requestAnimationFrame(animate);

    world.step(1 / 60);

    // const bodys = [sphereBody, cubeBody];
    // bodys.forEach((body) => {
    //   //加速度归零
    //   if (body.velocity.length() < 0.01) {
    //     body.velocity.set(0, 0, 0);
    //     body.angularVelocity.set(0, 0, 0);
    //   }
    // });

    sphere.position.copy(sphereBody.current.position);
    sphere.quaternion.copy(sphereBody.current.quaternion);

    if (0) {
      if (robotBody.current.length === modelNum) {
        for (let i = 0; i < modelNum; i++) {
          // 平滑地更新位置和旋转
          // models.current[i].position.lerp(robotBody.current[i].position, 0.1);
          // models.current[i].quaternion.slerp(
          //   robotBody.current[i].quaternion,
          //   0.1
          // );

          // 获取模型的世界坐标系下的位置
          const worldPosition = new THREE.Vector3();
          models.current[i].getWorldPosition(worldPosition);

          // 获取模型的世界坐标系下的旋转角度（以四元数表示）
          const worldQuaternion = new THREE.Quaternion();
          models.current[i].getWorldQuaternion(worldQuaternion);

          models.current[i].position.copy(robotBody.current[i].position);
          models.current[i].quaternion.copy(robotBody.current[i].quaternion);
        }
      }
    }

    renderer.render(scene, camera);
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
          let model = gltf.scene.children[0];
          // wait until the model can be added to the scene without blocking due to shader compilation
          await renderer.compileAsync(model, camera, scene);

          let baseObj = new THREE.Object3D();
          baseObj.position.x = 0;
          baseObj.position.y = 0;
          baseObj.position.z = 0;
          if (models.current.length === 0) {
            baseObj.add(model);
            scene.add(baseObj);
          } else {
            baseObj.add(model);
            let parentModel = models.current[models.current.length - 1];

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
          models.current.push(baseObj);
          resolve();
        },
        undefined,
        reject
      );
    });
  };

  const onkeydown = (event) => {
    let body = robotBody.current[axis];
    let x, y, z;
    x = y = z = 0;
    switch (axis) {
      case 0: {
        y = 1;
        break;
      }
      case 1: {
        y = 1;
        break;
      }
      case 2: {
        x = 1;
        break;
      }
      case 3: {
        x = 1;
        break;
      }
      case 4: {
        z = 1;
        break;
      }
      case 5: {
        x = 1;
        break;
      }
      default: {
        break;
      }
    }
    console.log(event.keyCode);

    // if (event.keyCode === 40) {
    //   robotBody.current[axis].position.z += 0.2;
    //   robotBody.current[axis].velocity.set(0, 0, 0);
    //   robotBody.current[axis].angularVelocity.set(0, 0, 0);
    // } else if (event.keyCode === 38) {
    //   robotBody.current[axis].position.z -= 0.2;
    //   robotBody.current[axis].velocity.set(0, 0, 0);
    //   robotBody.current[axis].angularVelocity.set(0, 0, 0);
    // } else if (event.keyCode === 37) {
    //   robotBody.current[axis].position.x -= 0.2;
    //   robotBody.current[axis].velocity.set(0, 0, 0);
    //   robotBody.current[axis].angularVelocity.set(0, 0, 0);
    // } else if (event.keyCode === 39) {
    //   robotBody.current[axis].position.x += 0.2;
    //   robotBody.current[axis].velocity.set(0, 0, 0);
    //   robotBody.current[axis].angularVelocity.set(0, 0, 0);
    // }

    if (event.keyCode === 40) {
      //下
      sphereBody.current.position.z += 0.2;
      sphereBody.current.velocity.set(0, 0, 0);
      sphereBody.current.angularVelocity.set(0, 0, 0);
      return;
    } else if (event.keyCode === 38) {
      //上
      sphereBody.current.position.z -= 0.2;
      sphereBody.current.velocity.set(0, 0, 0);
      sphereBody.current.angularVelocity.set(0, 0, 0);
      return;
    } else if (event.keyCode === 37) {
      //左
      sphereBody.current.position.x -= 0.2;
      sphereBody.current.velocity.set(0, 0, 0);
      sphereBody.current.angularVelocity.set(0, 0, 0);
      return;
    } else if (event.keyCode === 39) {
      //右
      sphereBody.current.position.x += 0.2;
      sphereBody.current.velocity.set(0, 0, 0);
      sphereBody.current.angularVelocity.set(0, 0, 0);
      return;
    }

    if (event.keyCode === 65) {
      const rotationSpeed = (Math.PI / 180) * 15; // 45度/秒
      const tempQuat = new THREE.Quaternion();
      tempQuat.setFromAxisAngle(new THREE.Vector3(x, y, z), rotationSpeed);
      models.current[axis].quaternion.multiply(tempQuat);

      if (0) {
        const angle = Math.PI / 18; // 旋转角度，例如45度
        const quaternion = new CANNON.Quaternion();
        quaternion.setFromAxisAngle(new CANNON.Vec3(x, y, z), angle);
        // 将新的旋转应用到物体
        robotBody.current[axis].quaternion =
          robotBody.current[axis].quaternion.mult(quaternion);

        models.current[axis].quaternion.copy(
          robotBody.current[axis].quaternion
        );
      }
    } else if (event.keyCode === 68) {
      const rotationSpeed = (Math.PI / 180) * 45; // 45度/秒
      const tempQuat = new THREE.Quaternion();
      tempQuat.setFromAxisAngle(new THREE.Vector3(x, y, z), -rotationSpeed);
      models.current[axis].quaternion.multiply(tempQuat);

      if (0) {
        // 创建一个新的四元数表示绕Y轴旋转的四元数
        const angle = -Math.PI / 18; // 旋转角度，例如45度
        const quaternion = new CANNON.Quaternion();
        quaternion.setFromAxisAngle(new CANNON.Vec3(x, y, z), angle);
        // 将新的旋转应用到物体
        robotBody.current[axis].quaternion =
          robotBody.current[axis].quaternion.mult(quaternion);

        models.current[axis].quaternion.copy(
          robotBody.current[axis].quaternion
        );
      }
    }

    if (robotBody.current.length === modelNum) {
      for (let i = 0; i < modelNum; i++) {
        if (i === axis) continue;

        const worldPosition = new THREE.Vector3();
        models.current[i].getWorldPosition(worldPosition);

        // 获取模型的世界坐标系下的旋转角度（以四元数表示）
        const worldQuaternion = new THREE.Quaternion();
        models.current[i].getWorldQuaternion(worldQuaternion);

        console.log("world", worldPosition);
        console.log("local x ", models.current[i].position);
        console.log(
          "local",
          models.current[i].parent.worldToLocal(worldPosition)
        );
        //continue;
        //let x = models.current[i].parent.worldToLocal(worldPosition);
        //baseObj.position.copy(parentModel.worldToLocal(model.position));

        robotBody.current[i].position.copy(worldPosition);
        robotBody.current[i].quaternion.copy(worldQuaternion);
        // models[i].position.copy(robotBody.current[i].position);
        // models[i].quaternion.copy(robotBody.current[i].quaternion);
      }
    }

    body.velocity.set(0, 0, 0);
    body.angularVelocity.set(0, 0, 0);
  };
  const divRef = useRef(null);
  useEffect(() => {
    createScene();
    createPlane();
    //createCube();
    createSphere();
    createLight();
    (async () => {
      let count = 0;
      if (count++ < modelNum) {
        await loadGLTF("base.glb");
      }
      if (count++ < modelNum) {
        await loadGLTF("1axes.glb");
      }
      if (count++ < modelNum) {
        await loadGLTF("2axes.glb");
      }
      if (count++ < modelNum) {
        await loadGLTF("3axes.glb");
      }
      if (count++ < modelNum) {
        await loadGLTF("4axes.glb");
      }
      if (count++ < modelNum) {
        await loadGLTF("5axes.glb");
      }
      createRobotCannon();

      // models.current[0].visible = false;
      for (let i = 0; i < world.bodies.length; i++) {
        const cannonBody = world.bodies[i];
        //cannonBody.position.y += 10;
        console.log(cannonBody);
        // 创建一个与 Cannon.js 刚体相对应的 Three.js 模型
        const debugModel = createDebugModel(cannonBody);
        scene.add(debugModel);

        if (i > modelNum) {
          //  break;
        }
      }
    })();

    animate();

    return () => {};
  }, []);

  useEffect(() => {
    if (divRef.current) {
      divRef.current.focus();
    }
  }, []);
  return (
    <div
      tabIndex={0}
      ref={divRef}
      style={{
        width: "100%",
        height: "100%",
        border: "1px solid black",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onKeyDown={onkeydown}
    >
      {" "}
      <div id="container">
        <Select
          style={{ width: 200 }}
          value={axis}
          onChange={(v) => {
            console.log(v);
            setAxis(v);
          }}
          options={[
            { label: "1", value: 0 },
            { label: "2", value: 1 },
            { label: "3", value: 2 },
            { label: "4", value: 3 },
            { label: "5", value: 4 },
            { label: "6", value: 5 },
          ]}
        ></Select>
      </div>
    </div>
  );
};

export default Scene;
