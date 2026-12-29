export type ThemeId = 'dedsec' | 'jarvis' | 'cyberpunk' | 'nothing' | 'spatial';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  shortName: string;
  subtitle: string;
  coreStyle: 'octahedron' | 'rings' | 'lattice' | 'dotmatrix' | 'liquid';
  colors: {
    bg: string;
    canvasBg: string;
    primary: string;
    secondary: string;
    node: string;
    edge: string;
    bloomIntensity: number;
  };
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  dedsec: {
    id: 'dedsec',
    name: 'DedSec // Legion',
    shortName: 'DEDSEC',
    subtitle: 'Монохромный хакерский терминал + красный акцент',
    coreStyle: 'octahedron',
    colors: {
      bg: '#06070a',
      canvasBg: '#050608',
      primary: '#ff2a55',
      secondary: '#f4f4f5',
      node: '#d4d4d8',
      edge: '#52525b',
      bloomIntensity: 0.75,
    },
  },
  jarvis: {
    id: 'jarvis',
    name: 'J.A.R.V.I.S. // Mark',
    shortName: 'JARVIS',
    subtitle: 'Голографический реактор, орбитальные кольца',
    coreStyle: 'rings',
    colors: {
      bg: '#030812',
      canvasBg: '#020610',
      primary: '#38bdf8',
      secondary: '#f59e0b',
      node: '#7dd3fc',
      edge: '#0369a1',
      bloomIntensity: 1.15,
    },
  },
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Cyberpunk // Netrunner',
    shortName: 'CYBER',
    subtitle: 'Неоновый жёлтый/алый HUD со скошенными углами',
    coreStyle: 'lattice',
    colors: {
      bg: '#09080c',
      canvasBg: '#07060a',
      primary: '#fcee0a',
      secondary: '#ff003c',
      node: '#fde047',
      edge: '#7f1d1d',
      bloomIntensity: 1.0,
    },
  },
  nothing: {
    id: 'nothing',
    name: 'Nothing OS // Matrix',
    shortName: 'NOTHING',
    subtitle: 'Точечная матрица, чистый ч/б минимализм',
    coreStyle: 'dotmatrix',
    colors: {
      bg: '#0a0a0a',
      canvasBg: '#080808',
      primary: '#d71921',
      secondary: '#ffffff',
      node: '#e5e5e5',
      edge: '#404040',
      bloomIntensity: 0.45,
    },
  },
  spatial: {
    id: 'spatial',
    name: 'Spatial // Glass',
    shortName: 'SPATIAL',
    subtitle: 'Матовое стекло и живая 3D-сфера из света',
    coreStyle: 'liquid',
    colors: {
      bg: '#0b101b',
      canvasBg: '#090e18',
      primary: '#e2e8f0',
      secondary: '#60a5fa',
      node: '#cbd5e1',
      edge: '#334155',
      bloomIntensity: 0.85,
    },
  },
};

export interface ClusterNode {
  id: string;
  tag: string;
  name: string;
  desc: string;
  position: [number, number, number];
}

export const CLUSTERS: ClusterNode[] = [
  { id: 'core',   tag: 'NODE_00', name: 'CORE // BAGLEY',      desc: 'Центральное ядро личности и координации всех модулей.', position: [0, 0, 0] },
  { id: 'memory', tag: 'NODE_01', name: 'MEMORY // ПАМЯТЬ',    desc: 'Хранилище контекста диалогов и истории задач.',         position: [2.4, -0.8, 1.1] },
  { id: 'voice',  tag: 'NODE_02', name: 'VOICE // РЕЧЬ RU',    desc: 'Потоковое распознавание и синтез русской речи.',        position: [-2.3, -0.6, 1.3] },
  { id: 'site',   tag: 'NODE_03', name: 'BUILD // САЙТЫ',      desc: 'Генерация веб-сайтов, интерфейсов и кода.',             position: [2.0, 1.5, -1.2] },
  { id: 'anim',   tag: 'NODE_04', name: 'RENDER // 3D ВИДЕО',  desc: 'Создание 3D-анимаций и видеороликов.',                  position: [-2.0, 1.6, -1.1] },
  { id: 'search', tag: 'NODE_05', name: 'NET // ПОИСК DEDSEC', desc: 'Поиск данных, аналогов и документации в сети.',         position: [0, -2.1, -1.5] },
];
