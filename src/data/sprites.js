// Animated 3D-model sprites (X/Y and Sun/Moon style). Each GIF is tightly cropped, so the
// real pixel size is kept here: sprites render at one uniform scale (natural relative sizes)
// and are anchored by their feet rather than centred in a box. `c` is the visual centre of mass
// (fraction of the canvas, over all frames) used to centre a sprite inside a circle. Metro needs static require().
const sprites = {
  1: { src: require('../../assets/pokemon/anim/1.gif'), w: 45, h: 49, c: [0.522, 0.559] },
  2: { src: require('../../assets/pokemon/anim/2.gif'), w: 84, h: 66, c: [0.468, 0.538] },
  3: { src: require('../../assets/pokemon/anim/3.gif'), w: 106, h: 77, c: [0.502, 0.55] },
  4: { src: require('../../assets/pokemon/anim/4.gif'), w: 48, h: 57, c: [0.522, 0.528] },
  5: { src: require('../../assets/pokemon/anim/5.gif'), w: 60, h: 70, c: [0.521, 0.548] },
  6: { src: require('../../assets/pokemon/anim/6.gif'), w: 133, h: 140, c: [0.474, 0.51] },
  7: { src: require('../../assets/pokemon/anim/7.gif'), w: 53, h: 54, c: [0.501, 0.538] },
  8: { src: require('../../assets/pokemon/anim/8.gif'), w: 56, h: 73, c: [0.542, 0.547] },
  9: { src: require('../../assets/pokemon/anim/9.gif'), w: 88, h: 83, c: [0.549, 0.493] },
  25: { src: require('../../assets/pokemon/anim/25.gif'), w: 60, h: 60, c: [0.408, 0.545] },
  26: { src: require('../../assets/pokemon/anim/26.gif'), w: 69, h: 103, c: [0.463, 0.57] },
  92: { src: require('../../assets/pokemon/anim/92.gif'), w: 52, h: 61, c: [0.483, 0.554] },
  93: { src: require('../../assets/pokemon/anim/93.gif'), w: 85, h: 73, c: [0.557, 0.498] },
  94: { src: require('../../assets/pokemon/anim/94.gif'), w: 84, h: 78, c: [0.503, 0.529] },
  95: { src: require('../../assets/pokemon/anim/95.gif'), w: 90, h: 115, c: [0.517, 0.546] },
  152: { src: require('../../assets/pokemon/anim/152.gif'), w: 32, h: 63, c: [0.463, 0.529] },
  153: { src: require('../../assets/pokemon/anim/153.gif'), w: 49, h: 84, c: [0.523, 0.635] },
  154: { src: require('../../assets/pokemon/anim/154.gif'), w: 64, h: 93, c: [0.547, 0.568] },
  155: { src: require('../../assets/pokemon/anim/155.gif'), w: 38, h: 45, c: [0.459, 0.546] },
  156: { src: require('../../assets/pokemon/anim/156.gif'), w: 52, h: 42, c: [0.478, 0.502] },
  157: { src: require('../../assets/pokemon/anim/157.gif'), w: 99, h: 118, c: [0.473, 0.486] },
  158: { src: require('../../assets/pokemon/anim/158.gif'), w: 52, h: 58, c: [0.496, 0.548] },
  159: { src: require('../../assets/pokemon/anim/159.gif'), w: 52, h: 78, c: [0.503, 0.602] },
  160: { src: require('../../assets/pokemon/anim/160.gif'), w: 82, h: 98, c: [0.552, 0.59] },
  172: { src: require('../../assets/pokemon/anim/172.gif'), w: 51, h: 52, c: [0.516, 0.466] },
  208: { src: require('../../assets/pokemon/anim/208.gif'), w: 92, h: 105, c: [0.491, 0.439] },
  252: { src: require('../../assets/pokemon/anim/252.gif'), w: 47, h: 59, c: [0.411, 0.594] },
  253: { src: require('../../assets/pokemon/anim/253.gif'), w: 78, h: 79, c: [0.53, 0.538] },
  254: { src: require('../../assets/pokemon/anim/254.gif'), w: 100, h: 93, c: [0.481, 0.552] },
  255: { src: require('../../assets/pokemon/anim/255.gif'), w: 33, h: 61, c: [0.528, 0.515] },
  256: { src: require('../../assets/pokemon/anim/256.gif'), w: 61, h: 83, c: [0.522, 0.634] },
  257: { src: require('../../assets/pokemon/anim/257.gif'), w: 83, h: 96, c: [0.527, 0.512] },
  258: { src: require('../../assets/pokemon/anim/258.gif'), w: 47, h: 66, c: [0.536, 0.602] },
  259: { src: require('../../assets/pokemon/anim/259.gif'), w: 60, h: 77, c: [0.509, 0.617] },
  260: { src: require('../../assets/pokemon/anim/260.gif'), w: 94, h: 90, c: [0.491, 0.584] },
  650: { src: require('../../assets/pokemon/anim/650.gif'), w: 50, h: 64, c: [0.538, 0.515] },
  651: { src: require('../../assets/pokemon/anim/651.gif'), w: 73, h: 68, c: [0.523, 0.516] },
  652: { src: require('../../assets/pokemon/anim/652.gif'), w: 128, h: 106, c: [0.582, 0.502] },
  653: { src: require('../../assets/pokemon/anim/653.gif'), w: 51, h: 59, c: [0.511, 0.452] },
  654: { src: require('../../assets/pokemon/anim/654.gif'), w: 74, h: 86, c: [0.522, 0.457] },
  655: { src: require('../../assets/pokemon/anim/655.gif'), w: 95, h: 110, c: [0.518, 0.541] },
  656: { src: require('../../assets/pokemon/anim/656.gif'), w: 45, h: 52, c: [0.546, 0.528] },
  657: { src: require('../../assets/pokemon/anim/657.gif'), w: 73, h: 58, c: [0.405, 0.529] },
  10072: { src: require('../../assets/pokemon/anim/10072.gif'), w: 126, h: 123, dex: 208, c: [0.488, 0.536] }, // Mega Steelix
  658: { src: require('../../assets/pokemon/anim/658.gif'), w: 131, h: 76, c: [0.438, 0.546] },
}

export const sprite = (id) => sprites[id]

// Mega forms share their base species' National Dex number.
export const dexNumber = (id) => `No.${String(sprites[id]?.dex ?? id).padStart(3, '0')}`
