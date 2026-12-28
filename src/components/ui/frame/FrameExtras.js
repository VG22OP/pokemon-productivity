import { G, Path, Polygon } from 'react-native-svg'

const CORNERS = [0, 90, 180, 270] // drawn for the top-left corner and turned round the centre

const turned = (key, children) =>
  CORNERS.map((deg) => (
    <G key={`${key}${deg}`} rotation={deg} origin="50, 50">
      {children}
    </G>
  ))

// Drawn under the frame, so only what reaches past the tile shows and the frame itself is left as it was.
// Silver: corner tips · Gold: corner caps · Purple: side wings and a pendant · Shiny: halo, points and a crown.
export function ExtrasBehind({ t, layers, fill }) {
  const has = (layer) => layers.includes(layer)
  const edge = { fill: t.ornament, stroke: t.rim, strokeWidth: 0.7 }
  return (
    <G>
      {has('halo') && <Path d="M-3.5 -3.5H103.5V103.5H-3.5Z" fill="none" stroke={fill} strokeWidth={2.4} opacity={0.8} />}
      {has('points') && turned('point', <Polygon points="-9.5,-9.5 9,0 3,3 0,9" fill={fill} stroke={t.rim} strokeWidth={0.7} />)}
      {has('wings') && (
        <G>
          <Path d="M2 16 L-7 9 L-3.5 20 L-7 24 L-2.5 30 L-5.5 36 L2 42 Z" {...edge} />
          <Path d="M98 16 L107 9 L103.5 20 L107 24 L102.5 30 L105.5 36 L98 42 Z" {...edge} />
        </G>
      )}
      {has('pendant') && <Polygon points="40,97 60,97 50,107" fill={fill} stroke={t.rim} strokeWidth={0.8} />}
      {has('crown') && <Path d="M32 4 L29 -9 L40 -3 L50 -10 L60 -3 L71 -9 L68 4 Z" fill={fill} stroke={t.rim} strokeWidth={0.8} />}
      {has('tips') && turned('tip', <Path d="M-3 -3 H11 L0 0 L0 11 L-3 11 Z" fill={fill} stroke={t.rim} strokeWidth={0.7} />)}
      {has('caps') && turned('cap', <Path d="M-4 -4 H22 L17 0 H0 V17 L-4 22 Z" fill={fill} stroke={t.rim} strokeWidth={0.8} />)}
    </G>
  )
}

// The one extra laid on top: a gem at the head of the frame on pictures too small for the crest plaque.
export function ExtrasFront({ t, layers, plaque }) {
  return layers.includes('topGem') && !plaque ? <Polygon points="50,-3 58,5 50,13 42,5" fill={t.gem} stroke={t.rim} strokeWidth={1} /> : null
}
