import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Line, Html, MeshDistortMaterial } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { CLUSTERS, type ClusterNode, type ThemeConfig } from '../themes';

interface NeuralCore3DProps {
  theme: ThemeConfig;
  activeClusterId: string;
  onSelectCluster: (cluster: ClusterNode) => void;
  autoRotate: boolean;
  isSpeaking: boolean;
  energyPulse: number;
}

interface SatelliteNode {
  pos: THREE.Vector3;
  basePos: THREE.Vector3;
  size: number;
  clusterId: string;
  phase: number;
}

interface EdgeDef {
  a: THREE.Vector3;
  b: THREE.Vector3;
  clusterId: string;
  isMajor: boolean;
}

interface PulseParticle {
  edgeIndex: number;
  t: number;
  speed: number;
  dir: number;
}

function CoreGeometry({
  theme,
  isSpeaking,
  energyPulse,
}: {
  theme: ThemeConfig;
  isSpeaking: boolean;
  energyPulse: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const boost = isSpeaking ? 2.4 : 1 + energyPulse * 1.4;
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.45 * boost;
      groupRef.current.rotation.x += delta * 0.18 * boost;
      const pulse = 1 + Math.sin(t * (isSpeaking ? 11 : 2.8)) * (isSpeaking ? 0.12 : 0.04);
      groupRef.current.scale.setScalar(pulse);
    }
    if (ring1Ref.current) ring1Ref.current.rotation.z += delta * 0.65 * boost;
    if (ring2Ref.current) ring2Ref.current.rotation.x -= delta * 0.5 * boost;
    if (ring3Ref.current) ring3Ref.current.rotation.y += delta * 0.8 * boost;
  });

  const { primary, secondary } = theme.colors;

  if (theme.coreStyle === 'rings') {
    // J.A.R.V.I.S. holographic multi-ring reactor
    return (
      <group ref={groupRef}>
        <mesh>
          <sphereGeometry args={[0.36, 32, 32]} />
          <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
        <mesh ref={ring1Ref} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.72, 0.022, 16, 72]} />
          <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={1.6} toneMapped={false} />
        </mesh>
        <mesh ref={ring2Ref} rotation={[Math.PI / 3, Math.PI / 4, 0]}>
          <torusGeometry args={[0.96, 0.016, 16, 72]} />
          <meshStandardMaterial color={secondary} emissive={secondary} emissiveIntensity={1.5} toneMapped={false} />
        </mesh>
        <mesh ref={ring3Ref} rotation={[0, Math.PI / 3, Math.PI / 6]}>
          <torusGeometry args={[1.18, 0.012, 16, 72]} />
          <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={1.2} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  if (theme.coreStyle === 'lattice') {
    // Cyberpunk sharp dual-icosahedron netrunner core
    return (
      <group ref={groupRef}>
        <mesh>
          <icosahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={1.8} wireframe toneMapped={false} />
        </mesh>
        <mesh scale={1.38}>
          <dodecahedronGeometry args={[0.58, 0]} />
          <meshStandardMaterial color={secondary} emissive={secondary} emissiveIntensity={1.4} wireframe toneMapped={false} />
        </mesh>
        <mesh>
          <octahedronGeometry args={[0.25, 0]} />
          <meshStandardMaterial color={secondary} emissive={secondary} emissiveIntensity={2.4} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  if (theme.coreStyle === 'dotmatrix') {
    // Nothing OS minimalist dotted sphere + single red dot
    return (
      <group ref={groupRef}>
        <points>
          <icosahedronGeometry args={[0.85, 2]} />
          <pointsMaterial color={secondary} size={0.055} sizeAttenuation />
        </points>
        <mesh>
          <sphereGeometry args={[0.18, 24, 24]} />
          <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={2.5} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  if (theme.coreStyle === 'liquid') {
    // Spatial Glass smooth liquid-light orb
    return (
      <group ref={groupRef}>
        <mesh>
          <sphereGeometry args={[0.68, 64, 64]} />
          <MeshDistortMaterial
            color={primary}
            emissive={secondary}
            emissiveIntensity={0.9}
            roughness={0.12}
            metalness={0.35}
            distort={isSpeaking ? 0.45 : 0.25}
            speed={isSpeaking ? 4.5 : 1.8}
          />
        </mesh>
      </group>
    );
  }

  // Default: DedSec wireframe octahedron + tactical inner diamond
  return (
    <group ref={groupRef}>
      <mesh>
        <octahedronGeometry args={[0.78, 0]} />
        <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={1.9} wireframe toneMapped={false} />
      </mesh>
      <mesh scale={0.55}>
        <octahedronGeometry args={[0.65, 0]} />
        <meshStandardMaterial color={secondary} emissive={secondary} emissiveIntensity={1.4} wireframe toneMapped={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color={primary} emissive={primary} emissiveIntensity={2.6} toneMapped={false} />
      </mesh>
    </group>
  );
}

function NeuralNetworkScene({
  theme,
  activeClusterId,
  onSelectCluster,
  autoRotate,
  isSpeaking,
  energyPulse,
}: NeuralCore3DProps) {
  const { satellites, edges } = useMemo(() => {
    const sats: SatelliteNode[] = [];
    // Deterministic pseudo-random so graph stays stable across theme switches
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const count = 58;
    for (let i = 0; i < count; i++) {
      const hub = CLUSTERS[i % CLUSTERS.length];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const radius = hub.id === 'core' ? 1.45 + rand() * 2.1 : 0.55 + rand() * 1.15;
      const x = hub.position[0] * 0.78 + radius * Math.sin(phi) * Math.cos(theta);
      const y = hub.position[1] * 0.78 + radius * Math.sin(phi) * Math.sin(theta);
      const z = hub.position[2] * 0.78 + radius * Math.cos(phi);
      const vec = new THREE.Vector3(x, y, z);
      sats.push({
        pos: vec.clone(),
        basePos: vec,
        size: 0.045 + rand() * 0.055,
        clusterId: hub.id,
        phase: rand() * Math.PI * 2,
      });
    }

    const edgeList: EdgeDef[] = [];
    // Hub-to-core major lines
    const corePos = new THREE.Vector3(0, 0, 0);
    for (const c of CLUSTERS) {
      if (c.id !== 'core') {
        edgeList.push({
          a: corePos,
          b: new THREE.Vector3(...c.position),
          clusterId: c.id,
          isMajor: true,
        });
      }
    }
    // Satellite nearest-neighbor synaptic lines
    for (let i = 0; i < sats.length; i++) {
      const a = sats[i];
      const hub = CLUSTERS.find((c) => c.id === a.clusterId)!;
      edgeList.push({
        a: a.basePos,
        b: new THREE.Vector3(...hub.position),
        clusterId: a.clusterId,
        isMajor: false,
      });
      for (let j = i + 1; j < sats.length; j++) {
        if (a.basePos.distanceTo(sats[j].basePos) < 1.25) {
          edgeList.push({
            a: a.basePos,
            b: sats[j].basePos,
            clusterId: a.clusterId,
            isMajor: false,
          });
        }
      }
    }
    return { satellites: sats, edges: edgeList };
  }, []);

  // Traveling data impulses along synaptic lines
  const pulsesRef = useRef<PulseParticle[]>(
    Array.from({ length: 28 }, (_, i) => ({
      edgeIndex: i % Math.max(1, edges.length),
      t: (i * 0.13) % 1,
      speed: 0.25 + (i % 5) * 0.09,
      dir: i % 2 === 0 ? 1 : -1,
    }))
  );
  const pulseMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, delta) => {
    if (!pulseMeshRef.current || edges.length === 0) return;
    const speedMult = isSpeaking ? 2.6 : 1 + energyPulse * 1.8;
    const pulses = pulsesRef.current;

    for (let i = 0; i < pulses.length; i++) {
      const p = pulses[i];
      p.t += delta * p.speed * speedMult * p.dir;
      if (p.t > 1 || p.t < 0) {
        p.t = p.dir > 0 ? 0 : 1;
        p.edgeIndex = (p.edgeIndex + 7) % edges.length;
      }
      const edge = edges[p.edgeIndex];
      dummy.position.lerpVectors(edge.a, edge.b, p.t);
      const s = isSpeaking ? 1.3 : 1.0;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      pulseMeshRef.current.setMatrixAt(i, dummy.matrix);
    }
    pulseMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <color attach="background" args={[theme.colors.canvasBg]} />
      <ambientLight intensity={0.45} />
      <pointLight position={[5, 5, 5]} intensity={1.2} color={theme.colors.primary} />
      <pointLight position={[-5, -4, -5]} intensity={0.7} color={theme.colors.secondary} />

      {/* Central Theme-Specific 3D Core */}
      <CoreGeometry theme={theme} isSpeaking={isSpeaking} energyPulse={energyPulse} />

      {/* Major Clickable Subsystem Hubs */}
      {CLUSTERS.filter((c) => c.id !== 'core').map((cluster) => {
        const isActive = cluster.id === activeClusterId;
        const color = isActive ? theme.colors.primary : theme.colors.secondary;
        return (
          <group key={cluster.id} position={cluster.position}>
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onSelectCluster(cluster);
              }}
            >
              <sphereGeometry args={[isActive ? 0.2 : 0.15, 20, 20]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={isActive ? 2.2 : 0.9}
                toneMapped={false}
              />
            </mesh>
            <Html distanceFactor={8} position={[0, 0.3, 0]} center style={{ pointerEvents: 'none' }}>
              <div className={`hub-label ${isActive ? 'active' : ''}`}>
                {cluster.name.split(' // ')[0]}
              </div>
            </Html>
          </group>
        );
      })}

      {/* Satellite Neural Bubbles */}
      {satellites.map((sat, idx) => {
        const isClusterActive = sat.clusterId === activeClusterId;
        return (
          <mesh key={idx} position={sat.basePos}>
            <sphereGeometry args={[sat.size, 12, 12]} />
            <meshStandardMaterial
              color={isClusterActive ? theme.colors.primary : theme.colors.node}
              emissive={isClusterActive ? theme.colors.primary : theme.colors.node}
              emissiveIntensity={isClusterActive ? 1.4 : 0.35}
              transparent
              opacity={isClusterActive ? 0.95 : 0.65}
            />
          </mesh>
        );
      })}

      {/* Synaptic Edges */}
      {edges.map((edge, idx) => {
        const isActive = edge.clusterId === activeClusterId;
        return (
          <Line
            key={idx}
            points={[edge.a, edge.b]}
            color={isActive ? theme.colors.primary : theme.colors.edge}
            lineWidth={edge.isMajor ? 1.4 : 0.7}
            transparent
            opacity={isActive ? 0.7 : 0.28}
          />
        );
      })}

      {/* Traveling Data Impulses */}
      <instancedMesh ref={pulseMeshRef} args={[undefined, undefined, 28]}>
        <sphereGeometry args={[0.045, 10, 10]} />
        <meshStandardMaterial
          color={theme.colors.primary}
          emissive={theme.colors.primary}
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </instancedMesh>

      <OrbitControls
        enablePan={false}
        minDistance={3.2}
        maxDistance={10}
        autoRotate={autoRotate}
        autoRotateSpeed={isSpeaking ? 2.2 : 0.85}
      />

      <EffectComposer>
        <Bloom
          luminanceThreshold={0.45}
          mipmapBlur
          intensity={theme.colors.bloomIntensity}
        />
      </EffectComposer>
    </>
  );
}

export function NeuralCore3D(props: NeuralCore3DProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 1.2, 6.2], fov: 46 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%' }}
    >
      <NeuralNetworkScene {...props} />
    </Canvas>
  );
}
