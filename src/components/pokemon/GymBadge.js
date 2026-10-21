import Svg, { Circle, Path, Polygon } from 'react-native-svg'
import { useTheme } from '../../theme/ThemeContext'

// Simplified flat marks for the eight Kanto gym badges (24×24 grid).
const MARKS = {
  boulder: { color: '#8C949E', shape: (f) => <Polygon points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8" fill={f} />, shine: <Polygon points="9,6 15,6 18,9 18,12 6,12 6,9" fill="#FFFFFF" opacity={0.25} /> },
  cascade: { color: '#3E8EDE', shape: (f) => <Path d="M12 2C12 2 4 11 4 15.5C4 19.6 7.6 22 12 22C16.4 22 20 19.6 20 15.5C20 11 12 2 12 2Z" fill={f} />, shine: <Path d="M9 13C9 11 11 8 11 8" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} /> },
  thunder: { color: '#F2A93B', shape: (f) => <Polygon points="12,1 14.6,8.2 22,8.6 16.2,13.2 18.3,21 12,16.6 5.7,21 7.8,13.2 2,8.6 9.4,8.2" fill={f} />, shine: <Circle cx={12} cy={11.5} r={2.4} fill="#FFFFFF" opacity={0.35} /> },
  rainbow: {
    color: '#5CBF7A',
    shape: (f) => (
      <>
        {[0, 72, 144, 216, 288].map((a) => (
          <Circle key={a} cx={12 + 6 * Math.cos((a - 90) * (Math.PI / 180))} cy={12 + 6 * Math.sin((a - 90) * (Math.PI / 180))} r={4.6} fill={f} />
        ))}
      </>
    ),
    shine: <Circle cx={12} cy={12} r={3.4} fill="#FFFFFF" opacity={0.55} />,
  },
  soul: { color: '#E46FA0', shape: (f) => <Path d="M12 21C12 21 3 15 3 8.8C3 5.6 5.4 3.5 8.1 3.5C9.8 3.5 11.2 4.4 12 5.8C12.8 4.4 14.2 3.5 15.9 3.5C18.6 3.5 21 5.6 21 8.8C21 15 12 21 12 21Z" fill={f} />, shine: <Path d="M7 8C7 6.8 7.9 6 9 6" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} /> },
  marsh: { color: '#D9AE2E', shape: (f) => <Circle cx={12} cy={12} r={10} fill={f} />, shine: <Circle cx={12} cy={12} r={5} fill="none" stroke="#FFFFFF" strokeWidth={1.8} opacity={0.5} /> },
  volcano: { color: '#E2553E', shape: (f) => <Path d="M12 2C12 2 19 8.5 19 14.5C19 18.6 15.9 22 12 22C8.1 22 5 18.6 5 14.5C5 11 8 9 8 9C8 9 8.5 12 10.5 12.5C10.5 8 12 2 12 2Z" fill={f} />, shine: <Path d="M12 20C13.9 20 15.2 18.5 15.2 16.6C15.2 14.4 12 11.5 12 11.5C12 11.5 8.8 14.4 8.8 16.6C8.8 18.5 10.1 20 12 20Z" fill="#FFFFFF" opacity={0.3} /> },
  earth: { color: '#4F9E52', shape: (f) => <Path d="M20 3C20 3 7 3 4.5 11C3.2 15.2 5 18.5 5 18.5L3 21L4.5 22L6.5 19.5C6.5 19.5 10 21.5 14 19.5C21 16 20 3 20 3Z" fill={f} />, shine: <Path d="M6.5 19.5L15 9" stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" opacity={0.5} /> },
}

export function GymBadge({ badgeKey, earned, size = 40 }) {
  const { c } = useTheme()
  const m = MARKS[badgeKey]
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {m.shape(earned ? m.color : c.sunken)}
      {earned ? m.shine : null}
    </Svg>
  )
}
