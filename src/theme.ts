// Design tokens — ported 1:1 from "Dot Recorder — APK Screen Designs.html"

export const colors = {
  pageBg: '#0A0C10',

  bg: '#111318',
  surface1: '#1C2030',
  surface2: '#242838',
  border: '#2E3348',
  borderHi: '#3D4460',

  text1: '#ECEEF4',
  text2: '#8B90A8',
  text3: '#555A72',

  cyan: '#00C8FF',
  cyanDim: 'rgba(0,200,255,0.14)',
  cyanGlow: 'rgba(0,200,255,0.35)',

  amber: '#FF8C42',
  amberDim: 'rgba(255,140,66,0.14)',
  amberGlow: 'rgba(255,140,66,0.4)',

  green: '#34D58A',
  greenDim: 'rgba(52,213,138,0.12)',

  redSoft: '#FF5A5A',
  redDim: 'rgba(255,90,90,0.12)',
} as const;

export const radius = {
  sm: 10,
  md: 12,
  lg: 14,
  xl: 15,
} as const;

export const font = {
  family: undefined, // system font; Inter is loaded in the web mock only
} as const;
