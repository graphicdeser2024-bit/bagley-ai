import { useEffect, useState } from 'react';

export interface DesktopSystemStats {
  osLabel: string;
  hostname: string;
  cpuModel: string;
  cpuCores: number;
  cpuLoadPct: number;
  ramUsedGb: number;
  ramTotalGb: number;
  ramLoadPct: number;
  uptimeSec: number;
}

export interface HardwareTelemetry {
  isDesktopApp: boolean;
  os: string;
  hostname: string | null;
  cpuModel: string | null;
  cpuLoadPct: number | null;
  cores: number | null;
  ramGb: number | null;
  ramUsedGb: number | null;
  ramLoadPct: number | null;
  gpu: string;
  batteryPct: number | null;
  batteryCharging: boolean | null;
  netType: string;
  netRtt: number | null;
  netDownlink: number | null;
  online: boolean;
  heapUsedMb: string | null;
  screen: string;
  dpr: string;
}

declare global {
  interface Window {
    bagleyDesktop?: {
      isDesktop: boolean;
      getSystemStats: () => Promise<DesktopSystemStats>;
      openExternal: (url: string) => Promise<void>;
    };
  }
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface NetworkInfoLike extends EventTarget {
  effectiveType?: string;
  rtt?: number;
  downlink?: number;
}

interface PerformanceMemoryLike {
  usedJSHeapSize: number;
  jsHeapSizeLimit: number;
}

function detectOS(): string {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/Mac OS X/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return navigator.platform || 'Web';
}

function detectGPU(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl && 'getExtension' in gl) {
      const webgl = gl as WebGLRenderingContext;
      const dbg = webgl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const renderer = webgl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        if (typeof renderer === 'string' && renderer.trim()) {
          return renderer.replace(/^ANGLE \((.*)\)$/, '$1');
        }
      }
    }
  } catch {
    // WebGL blocked or unavailable
  }
  return 'Скрыто браузером';
}

export function useHardwareTelemetry(): HardwareTelemetry {
  const isDesktopApp = Boolean(window.bagleyDesktop?.isDesktop);

  const [hw, setHw] = useState<HardwareTelemetry>(() => ({
    isDesktopApp,
    os: detectOS(),
    hostname: null,
    cpuModel: null,
    cpuLoadPct: null,
    cores: navigator.hardwareConcurrency || null,
    ramGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory || null,
    ramUsedGb: null,
    ramLoadPct: null,
    gpu: detectGPU(),
    batteryPct: null,
    batteryCharging: null,
    netType: navigator.onLine ? 'ONLINE' : 'OFFLINE',
    netRtt: null,
    netDownlink: null,
    online: navigator.onLine,
    heapUsedMb: null,
    screen: `${window.screen.width}×${window.screen.height}`,
    dpr: (window.devicePixelRatio || 1).toFixed(1),
  }));

  useEffect(() => {
    // 1. Native Windows 10/11 Electron OS-level telemetry (real CPU % & exact RAM GB)
    let desktopTimer: number | undefined;
    if (window.bagleyDesktop?.getSystemStats) {
      const pollDesktop = () => {
        window.bagleyDesktop!
          .getSystemStats()
          .then((stats) => {
            setHw((prev) => ({
              ...prev,
              isDesktopApp: true,
              os: stats.osLabel,
              hostname: stats.hostname,
              cpuModel: stats.cpuModel,
              cpuLoadPct: stats.cpuLoadPct,
              cores: stats.cpuCores,
              ramGb: stats.ramTotalGb,
              ramUsedGb: stats.ramUsedGb,
              ramLoadPct: stats.ramLoadPct,
            }));
          })
          .catch(() => {});
      };
      pollDesktop();
      desktopTimer = window.setInterval(pollDesktop, 1500);
    }

    // 2. Live JS Heap polling
    const updateHeap = () => {
      const perf = performance as Performance & { memory?: PerformanceMemoryLike };
      if (perf.memory) {
        const mb = (perf.memory.usedJSHeapSize / 1048576).toFixed(1);
        setHw((prev) => (prev.heapUsedMb === mb ? prev : { ...prev, heapUsedMb: mb }));
      }
    };
    updateHeap();
    const heapTimer = window.setInterval(updateHeap, 2000);

    // 3. Battery API
    let batteryObj: BatteryManagerLike | null = null;
    const onBatteryChange = () => {
      if (!batteryObj) return;
      setHw((prev) => ({
        ...prev,
        batteryPct: Math.round(batteryObj!.level * 100),
        batteryCharging: batteryObj!.charging,
      }));
    };

    const navWithBattery = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
      connection?: NetworkInfoLike;
    };

    if (navWithBattery.getBattery) {
      navWithBattery.getBattery().then((b) => {
        batteryObj = b;
        onBatteryChange();
        b.addEventListener('levelchange', onBatteryChange);
        b.addEventListener('chargingchange', onBatteryChange);
      }).catch(() => {});
    }

    // 4. Network API
    const conn = navWithBattery.connection;
    const updateNet = () => {
      setHw((prev) => ({
        ...prev,
        online: navigator.onLine,
        netType: !navigator.onLine ? 'OFFLINE' : (conn?.effectiveType?.toUpperCase() || 'ONLINE'),
        netRtt: typeof conn?.rtt === 'number' ? conn.rtt : null,
        netDownlink: typeof conn?.downlink === 'number' ? conn.downlink : null,
      }));
    };
    updateNet();
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);
    conn?.addEventListener?.('change', updateNet);

    return () => {
      if (desktopTimer) window.clearInterval(desktopTimer);
      window.clearInterval(heapTimer);
      window.removeEventListener('online', updateNet);
      window.removeEventListener('offline', updateNet);
      conn?.removeEventListener?.('change', updateNet);
      batteryObj?.removeEventListener('levelchange', onBatteryChange);
      batteryObj?.removeEventListener('chargingchange', onBatteryChange);
    };
  }, []);

  return hw;
}
