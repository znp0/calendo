'use client';

import { Canvas, useThree } from '@react-three/fiber';
import { gsap } from 'gsap';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Shape, Vector3 } from 'three';
import type { Group } from 'three';

import type { SceneShot } from '@/content/slides';

const shots: Record<
  SceneShot,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  room: { position: [7.8, 6.2, 8.4], target: [0, 1, 0] },
  close: { position: [6, 4.2, 6.6], target: [0, 1.1, -0.1] },
  calendar: { position: [0.15, 2.8, 7.8], target: [0, 2.1, -1.5] },
  wide: { position: [9, 7, 10], target: [0, 0.9, 0] },
  hidden: { position: [7.8, 6.2, 8.4], target: [0, 1, 0] },
};

function CameraRig({ shot, reduced }: { shot: SceneShot; reduced: boolean }) {
  const { camera, invalidate } = useThree();
  const target = useRef(new Vector3(...shots.room.target));

  useEffect(() => {
    if (shot === 'hidden') {
      return;
    }
    const next = shots[shot];
    const duration = reduced ? 0 : 1.05;
    const update = () => {
      camera.lookAt(target.current);
      invalidate();
    };
    invalidate();
    const timeline = gsap.timeline({ onUpdate: update });
    timeline.to(
      camera.position,
      {
        x: next.position[0],
        y: next.position[1],
        z: next.position[2],
        duration,
        ease: 'power3.inOut',
      },
      0,
    );
    timeline.to(
      target.current,
      {
        x: next.target[0],
        y: next.target[1],
        z: next.target[2],
        duration,
        ease: 'power3.inOut',
      },
      0,
    );
    return () => {
      timeline.kill();
    };
  }, [camera, invalidate, reduced, shot]);

  return null;
}

function Table() {
  const shape = useMemo(() => {
    const outline = new Shape();
    const width = 3.25;
    const depth = 1.35;
    const radius = 0.35;
    outline.moveTo(-width / 2 + radius, -depth / 2);
    outline.lineTo(width / 2 - radius, -depth / 2);
    outline.quadraticCurveTo(
      width / 2,
      -depth / 2,
      width / 2,
      -depth / 2 + radius,
    );
    outline.lineTo(width / 2, depth / 2 - radius);
    outline.quadraticCurveTo(
      width / 2,
      depth / 2,
      width / 2 - radius,
      depth / 2,
    );
    outline.lineTo(-width / 2 + radius, depth / 2);
    outline.quadraticCurveTo(
      -width / 2,
      depth / 2,
      -width / 2,
      depth / 2 - radius,
    );
    outline.lineTo(-width / 2, -depth / 2 + radius);
    outline.quadraticCurveTo(
      -width / 2,
      -depth / 2,
      -width / 2 + radius,
      -depth / 2,
    );
    return outline;
  }, []);

  return (
    <group position={[0, 0, 0.2]}>
      <mesh
        castShadow
        receiveShadow
        position={[0, 1.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <extrudeGeometry
          args={[
            shape,
            {
              depth: 0.12,
              bevelEnabled: true,
              bevelSize: 0.025,
              bevelThickness: 0.025,
              bevelSegments: 3,
              steps: 1,
            },
          ]}
        />
        <meshStandardMaterial color="#fafcff" roughness={0.4} />
      </mesh>
      {[-1.12, 1.12].map((x) => (
        <mesh key={x} castShadow position={[x, 0.52, 0]}>
          <boxGeometry args={[0.12, 1.04, 0.85]} />
          <meshStandardMaterial
            color="#7185a1"
            metalness={0.5}
            roughness={0.4}
          />
        </mesh>
      ))}
      <mesh position={[-0.75, 1.19, -0.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <boxGeometry args={[0.48, 0.32, 0.025]} />
        <meshStandardMaterial color="#165dde" />
      </mesh>
      <mesh position={[0.8, 1.26, 0.12]}>
        <cylinderGeometry args={[0.075, 0.065, 0.17, 24]} />
        <meshStandardMaterial color="#ed6a5a" />
      </mesh>
    </group>
  );
}

function Chair({ x, z, reverse }: { x: number; z: number; reverse: boolean }) {
  return (
    <group position={[x, 0, z]} rotation={[0, reverse ? Math.PI : 0, 0]}>
      <mesh castShadow position={[0, 0.63, 0]}>
        <boxGeometry args={[0.5, 0.12, 0.48]} />
        <meshStandardMaterial color="#ed6a5a" roughness={0.75} />
      </mesh>
      <mesh castShadow position={[0, 0.98, 0.21]} rotation={[-0.12, 0, 0]}>
        <boxGeometry args={[0.51, 0.65, 0.09]} />
        <meshStandardMaterial color="#ed6a5a" roughness={0.75} />
      </mesh>
      {[-0.18, 0.18].flatMap((legX) =>
        [-0.16, 0.16].map((legZ) => (
          <mesh key={`${legX}-${legZ}`} position={[legX, 0.3, legZ]}>
            <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
            <meshStandardMaterial color="#52647b" />
          </mesh>
        )),
      )}
    </group>
  );
}

function CalendarBoard({
  shot,
  reduced,
}: {
  shot: SceneShot;
  reduced: boolean;
}) {
  const blocks = useRef<Group>(null);
  const { invalidate } = useThree();
  useEffect(() => {
    if (!blocks.current || shot === 'hidden') {
      return;
    }
    const timeline = gsap.timeline({ onUpdate: invalidate });
    timeline.to(blocks.current.position, {
      x: shot === 'calendar' ? 0 : -0.08,
      duration: reduced ? 0 : 0.8,
      ease: 'power2.inOut',
    });
    return () => {
      timeline.kill();
    };
  }, [shot, reduced, invalidate]);

  return (
    <group position={[0, 2.1, -1.83]}>
      <mesh castShadow>
        <boxGeometry args={[4.65, 1.85, 0.14]} />
        <meshStandardMaterial color="#fafcff" />
      </mesh>
      <mesh position={[0, 0.68, 0.08]}>
        <planeGeometry args={[4.4, 0.32]} />
        <meshStandardMaterial color="#e8f0fa" />
      </mesh>
      {[-1.3, -0.43, 0.43, 1.3].map((x) => (
        <mesh key={x} position={[x, -0.12, 0.08]}>
          <planeGeometry args={[0.012, 1.2]} />
          <meshBasicMaterial color="#d3dfef" />
        </mesh>
      ))}
      {[-0.63, -0.22, 0.2].map((y) => (
        <mesh key={y} position={[0, y, 0.08]}>
          <planeGeometry args={[4.4, 0.012]} />
          <meshBasicMaterial color="#d3dfef" />
        </mesh>
      ))}
      <group ref={blocks}>
        {[
          { x: -1.72, y: 0.2, width: 0.73, height: 0.47, color: '#165dde' },
          { x: -0.86, y: -0.39, width: 0.73, height: 0.55, color: '#ed6a5a' },
          { x: 0.02, y: 0.03, width: 0.73, height: 0.66, color: '#165dde' },
          { x: 1.73, y: -0.34, width: 0.73, height: 0.45, color: '#a7c3f3' },
        ].map(({ x, y, width, height, color }) => (
          <mesh key={x} position={[x, y, 0.13]}>
            <boxGeometry args={[width, height, 0.06]} />
            <meshStandardMaterial color={color} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function MeetingRoom({ shot, reduced }: { shot: SceneShot; reduced: boolean }) {
  const { gl, invalidate } = useThree();
  const [lost, setLost] = useState(false);
  useEffect(() => {
    const canvas = gl.domElement;
    const onLost = (event: Event) => {
      event.preventDefault();
      setLost(true);
    };
    const onRestored = () => {
      setLost(false);
      invalidate();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [gl, invalidate]);
  if (lost) {
    throw new Error('WebGL context lost');
  }

  return (
    <>
      <CameraRig shot={shot} reduced={reduced} />
      <ambientLight intensity={1.6} />
      <hemisphereLight args={['#ffffff', '#adc2df', 1.2]} />
      <directionalLight
        castShadow
        position={[3, 8, 5]}
        intensity={3}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-normalBias={0.04}
      />
      <group>
        <mesh receiveShadow position={[0, -0.15, 0]}>
          <boxGeometry args={[6, 0.3, 4.6]} />
          <meshStandardMaterial color="#c5d6ed" roughness={0.75} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 1.6, -2.2]}>
          <boxGeometry args={[6, 3.4, 0.18]} />
          <meshStandardMaterial color="#165dde" roughness={0.85} />
        </mesh>
        <mesh castShadow position={[-2.92, 1.2, 0]}>
          <boxGeometry args={[0.15, 2.5, 4.4]} />
          <meshStandardMaterial
            color="#a7c3f3"
            transparent
            opacity={0.25}
            roughness={0.3}
            depthWrite={false}
          />
        </mesh>
        {[-2.92, -1.4, 0.1, 1.6].map((z) => (
          <mesh key={z} position={[-2.92, 1.25, Math.max(-2.05, z)]}>
            <boxGeometry args={[0.045, 2.5, 0.045]} />
            <meshStandardMaterial color="#a1b5cf" />
          </mesh>
        ))}
        <CalendarBoard shot={shot} reduced={reduced} />
        <Table />
        {[-1.05, 0, 1.05].flatMap((x) =>
          [false, true].map((reverse) => (
            <Chair
              key={`${x}-${reverse}`}
              x={x}
              z={reverse ? -0.85 : 1.28}
              reverse={reverse}
            />
          )),
        )}
        <group position={[2.32, 0, -1.3]}>
          <mesh castShadow position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.26, 0.18, 0.56, 20]} />
            <meshStandardMaterial color="#fafcff" />
          </mesh>
          {[0, 1, 2, 3, 4].map((index) => (
            <mesh
              key={index}
              position={[
                Math.sin(index * 2) * 0.12,
                0.9 + index * 0.055,
                Math.cos(index * 2) * 0.12,
              ]}
              rotation={[0.25 * Math.sin(index), index, 0.2]}
            >
              <sphereGeometry args={[0.27, 12, 12]} />
              <meshStandardMaterial color="#4f8b83" roughness={0.9} />
            </mesh>
          ))}
        </group>
      </group>
      <mesh
        receiveShadow
        position={[0, -0.33, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[200, 200]} />
        <shadowMaterial transparent opacity={0.12} />
      </mesh>
    </>
  );
}

export function RoomFallback() {
  return (
    <div
      className="room-fallback"
      role="img"
      aria-label="Minh họa phòng họp với bàn, ghế và bảng lịch"
    >
      <svg viewBox="0 0 600 480" aria-hidden="true">
        <path d="M70 210 330 70 555 200 290 355Z" fill="#d9e5f5" />
        <path
          d="M70 210V90L330 5v65Z"
          fill="#165dde"
          transform="translate(0 80)"
        />
        <path d="m140 185 135-44 5 89-140 45Z" fill="#fafcff" />
        <path
          d="m151 204 33-11v20l-33 11Zm45-15 32-10v32l-32 11Zm44-15 25-8v22l-25 8Z"
          fill="#165dde"
        />
        <path
          d="m190 254 150-80 125 71-150 82Z"
          fill="#fafcff"
          stroke="#bdcde3"
          strokeWidth="3"
        />
        <path d="M215 267v60m201-69v60" stroke="#8198b5" strokeWidth="12" />
        {[0, 1, 2].map((index) => (
          <path
            key={index}
            d={`m${180 + index * 55} ${292 + index * 30} 31-15 25 15v30l-30 18-26-15Z`}
            fill="#ed6a5a"
          />
        ))}
      </svg>
    </div>
  );
}

class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <RoomFallback /> : this.props.children;
  }
}

export default function RoomScene({
  shot,
  reduced,
  paused,
}: {
  shot: SceneShot;
  reduced: boolean;
  paused: boolean;
}) {
  return (
    <SceneBoundary>
      <Canvas
        aria-hidden="true"
        shadows
        dpr={[1, 1.5]}
        frameloop={paused ? 'never' : 'demand'}
        camera={{ position: [10.5, 7.5, 11], fov: 37, near: 0.1, far: 100 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        fallback={<RoomFallback />}
      >
        <MeetingRoom shot={shot} reduced={reduced} />
      </Canvas>
    </SceneBoundary>
  );
}
