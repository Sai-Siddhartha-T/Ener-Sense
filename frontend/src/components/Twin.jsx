import { useMemo, useState, useRef, useLayoutEffect, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Line, Stars } from "@react-three/drei";
import { Color, Object3D, Vector3, CatmullRomCurve3 } from "three";
import { useReducedMotion } from "framer-motion";
import { Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { Boundary, gen, use, fmt, Select } from "./Common";

function blocks() {
  const list = [];
  function box(x, y, z, w, h, d, color) {
    list.push({ x, y, z, w, h, d, color });
  }
  let seed = 171;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  box(0, -0.24, 0, 13, 0.46, 10, "#162847");
  for (let i = -5; i <= 5; i++) {
    box(i * 1.1, 0.01, 0, 0.018, 0.015, 9.9, "#276f99");
    if (Math.abs(i) < 5) box(0, 0.01, i * 1.1, 12.9, 0.015, 0.019, "#28608d");
  }
  for (let i = -4; i <= 4; i++)
    for (let j = -3; j <= 3; j++) {
      if (i < -2 || (i > 2 && j > 0) || (j === 2 && i < 0)) continue;
      const x = i * 1.1 + 0.55,
        z = j * 1.1 + 0.55;
      const h = 0.25 + rand() ** 1.4 * (3.85 - 0.64 * Math.hypot(i, j)),
        w = 0.48 + rand() * 0.34;
      box(x, h / 2, z, w, h, w, "#214571");
      box(x, h + 0.05, z, w * 0.8, 0.12, w * 0.8, "#356598");
      if (h > 2) {
        box(x, h + 0.32, z, 0.03, 0.55, 0.03, "#77b8fa");
        box(x, h + 0.62, z, 0.065, 0.07, 0.065, "#fe895c");
        box(x - w / 2, h / 2, z + w / 2, 0.026, h, 0.026, "#32ced2");
      }
      for (let y = 0.11; y < h - 0.06; y += 0.145) {
        for (let a = -1; a < 2; a++) {
          const c =
            rand() < 0.55 ? "#10274b" : rand() > 0.16 ? "#65dcfe" : "#ffd688";
          box(x + a * w * 0.29, y, z + w / 2, w * 0.18, 0.052, 0.018, c);
          box(x + w / 2, y, z + a * w * 0.29, 0.018, 0.052, w * 0.18, c);
        }
      }
    }
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 6; i++) {
      const x = 3.66 + i * 0.41,
        z = 1.26 + j * 0.63;
      box(x, 0.19, z, 0.38, 0.08, 0.54, "#348af0");
      box(x, 0.23, z, 0.018, 0.012, 0.54, "#91d5ff");
      box(x, 0.095, z, 0.06, 0.19, 0.06, "#6282bf");
    }
  return list;
}
function City() {
  const ref = useRef(),
    boxes = useMemo(blocks, []);
  useLayoutEffect(() => {
    const obj = new Object3D();
    boxes.forEach(({ x, y, z, w, h, d, color }, i) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.updateMatrix();
      ref.current.setMatrixAt(i, obj.matrix);
      ref.current.setColorAt(i, new Color(color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, [boxes]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, boxes.length]}>
      <boxGeometry />
      <meshStandardMaterial roughness={0.7} />
    </instancedMesh>
  );
}
function Wind({ x, z, paused }) {
  const blades = useRef();
  useFrame((_, dt) => {
    if (!paused) blades.current.rotation.z += Math.min(dt, 0.05) * 0.82;
  });
  return (
    <group position={[x, 0, z]} rotation={[0, 0.55, 0]}>
      <mesh position={[0, 1.28, 0]}>
        <cylinderGeometry args={[0.038, 0.095, 2.6, 10]} />
        <meshStandardMaterial color="#c1d9ff" />
      </mesh>
      <group ref={blades} position={[0, 2.58, 0.12]}>
        {[0, 1, 2].map((k) => (
          <group rotation-z={(k * 2 * Math.PI) / 3} key={k}>
            <mesh position={[0, 0.57, 0]}>
              <coneGeometry args={[0.105, 1.08, 5]} />
              <meshStandardMaterial color="#c6ffff" />
            </mesh>
          </group>
        ))}
        <mesh>
          <sphereGeometry args={[0.12, 10, 10]} />
          <meshBasicMaterial color="#63f8d4" />
        </mesh>
      </group>
    </group>
  );
}
function Flow({ from, to, color, paused, weight = 1 }) {
  const curve = useMemo(
    () =>
      new CatmullRomCurve3([
        new Vector3(...from),
        new Vector3((from[0] + to[0]) / 2, 2.7, (from[2] + to[2]) / 2),
        new Vector3(...to),
      ]),
    [from, to],
  );
  const dots = useRef();
  useFrame(({ clock }) => {
    if (!paused)
      dots.current.children.forEach((m, i) =>
        curve.getPoint((clock.elapsedTime * 0.22 + i / 5) % 1, m.position),
      );
  });
  return (
    <>
      <Line
        points={curve.getPoints(32)}
        color={color}
        transparent
        opacity={0.68}
        lineWidth={weight * 1.4}
      />
      <group ref={dots}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={curve.getPoint(i / 5)}>
            <sphereGeometry args={[0.065, 8, 8]} />
            <meshBasicMaterial color={color} />
          </mesh>
        ))}
      </group>
    </>
  );
}
function World({ stations, selected, pick, paused, labels }) {
  const point = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    labels.current.forEach((el, i) => {
      if (!el) return;
      point.set(-2 + i * 3.4, 1.81, 4).project(camera);
      el.style.transform =
        "translate(-50%,-50%) translate(" +
        ((point.x + 1) * size.width) / 2 +
        "px," +
        ((1 - point.y) * size.height) / 2 +
        "px)";
    });
  });

  return (
    <>
      <ambientLight intensity={1.4} />
      <directionalLight position={[4, 9, 4]} intensity={2} color="#a6caff" />
      <Stars radius={42} depth={15} count={900} factor={2} speed={0} />
      <City />
      {[-2.9, -0.3, 2.4].map((z) => (
        <Wind key={z} x={-4.8} z={z} paused={paused} />
      ))}
      <Flow
        from={[-4.8, 1, -0.3]}
        to={[0, 1.7, 0]}
        color="#40f3c3"
        paused={paused}
      />
      <Flow
        from={[4.8, 0.4, 1.7]}
        to={[1, 1, 0]}
        color="#6dcdff"
        paused={paused}
      />
      {stations.map((r, i) => {
        const x = -2 + i * 3.4,
          z = 4;
        return (
          <group key={r.station_id}>
            <group
              position={[x, 0.45, z]}
              onClick={(e) => {
                e.stopPropagation();
                pick(r.station_id);
              }}
            >
              <mesh>
                <boxGeometry args={[1.65, 0.85, 1]} />
                <meshStandardMaterial
                  color={selected === r.station_id ? "#2386db" : "#285681"}
                />
              </mesh>
              {[-0.5, 0, 0.5].map((k) => (
                <mesh key={k} position={[k, 0.6, 0]}>
                  <cylinderGeometry args={[0.12, 0.2, 0.6, 12]} />
                  <meshStandardMaterial color="#8397b8" />
                </mesh>
              ))}
            </group>
            <Flow
              from={[x, 1.1, z]}
              to={[i * 2 - 1, 1.5, -1]}
              color={
                r.reliability == null
                  ? "#92a2b6"
                  : r.reliability < 0.8
                    ? "#ffc267"
                    : "#61ddff"
              }
              weight={
                0.65 +
                (1.6 * r[gen]) /
                  (stations.reduce((sum, s) => sum + s[gen], 0) || 1)
              }
              paused={paused}
            />
          </group>
        );
      })}
      <OrbitControls
        enablePan={false}
        minDistance={7}
        maxDistance={27}
        minPolarAngle={0.4}
        maxPolarAngle={1.45}
        target={[0, 0.85, 0]}
        enableDamping={!paused}
      />
    </>
  );
}
function available() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}
export default function Twin({ data, meta }) {
  const [city, choose] = useState(data.cities[0].city),
    [selected, pick] = useState(""),
    [three, mode] = useState(available),
    [full, expand] = useState(false),
    [reset, home] = useState(0);
  const reduced = useReducedMotion(),
    labels = useRef([]),
    scene = useRef(),
    [visible, setVisible] = useState(true);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(scene.current);
    return () => observer.disconnect();
  }, []);
  const stations = data.stations.filter((r) =>
    meta.stations.some((s) => s.city === city && s.station_id === r.station_id),
  );
  const current =
    stations.find((x) => x.station_id === selected) ||
    data.cities.find((c) => c.city === city);
  const flat = (
    <div className="flat">
      {stations.map((r, i) => (
        <button
          key={r.station_id}
          onClick={() => pick(r.station_id)}
          title={"Mean reliability " + fmt(r.reliability, 3)}
        >
          {r.station_id} · {fmt(r[gen])} MWh
        </button>
      ))}
      <div>↓</div>
      <b>
        {city} · {fmt(data.cities.find((r) => r.city === city)[use])} MWh used
      </b>
    </div>
  );
  return (
    <section className={"panel twin " + (full ? "expanded" : "")}>
      <div className="row">
        <h2>Smart city twin</h2>
        <div className="row">
          <select
            aria-label="Twin city"
            value={city}
            onChange={(e) => {
              choose(e.target.value);
              pick("");
            }}
          >
            {data.cities.map((c) => (
              <option key={c.city}>{c.city}</option>
            ))}
          </select>
          <button title="Switch dimensions" onClick={() => mode(!three)}>
            {three ? "2D" : "3D"}
          </button>
          <button
            title="Reset camera"
            onClick={() => {
              home(reset + 1);
              pick("");
            }}
          >
            <RotateCcw />
          </button>
          <button
            aria-label={full ? "Minimize twin" : "Expand twin"}
            onClick={() => expand(!full)}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      </div>
      <div className="scene" ref={scene}>
        {three ? (
          <Boundary fallback={flat}>
            <Canvas
              key={reset}
              frameloop={reduced || !visible ? "demand" : "always"}
              dpr={[1, 1.5]}
              camera={{ position: [9, 9, 15], fov: 36 }}
              gl={{ antialias: true }}
            >
              <World
                labels={labels}
                stations={stations}
                selected={selected}
                pick={pick}
                paused={reduced}
              />
            </Canvas>
            {stations.map((r, i) => (
              <button
                key={r.station_id}
                className="pin"
                ref={(el) => (labels.current[i] = el)}
                title={
                  fmt(r[gen]) +
                  " MWh generated · " +
                  fmt(r.reliability, 3) +
                  " reliability"
                }
                onClick={() => pick(r.station_id)}
              >
                {r.station_id}
              </button>
            ))}
          </Boundary>
        ) : (
          flat
        )}
      </div>
      <div className="row">
        <b>{selected || city}</b>
        <span>
          {fmt(current[gen])} generated · {fmt(current[use])} used (MWh)
        </span>
      </div>
      <p>
        Illustrative flows · Width by generation share · Amber below 80%
        reliability
      </p>
    </section>
  );
}
