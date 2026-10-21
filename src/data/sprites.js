// Official artwork (475×475, centred on a square canvas). Metro needs static require() paths.
const art = {
  1: require('../../assets/pokemon/art/1.png'),
  2: require('../../assets/pokemon/art/2.png'),
  3: require('../../assets/pokemon/art/3.png'),
  4: require('../../assets/pokemon/art/4.png'),
  5: require('../../assets/pokemon/art/5.png'),
  6: require('../../assets/pokemon/art/6.png'),
  7: require('../../assets/pokemon/art/7.png'),
  8: require('../../assets/pokemon/art/8.png'),
  9: require('../../assets/pokemon/art/9.png'),
  152: require('../../assets/pokemon/art/152.png'),
  153: require('../../assets/pokemon/art/153.png'),
  154: require('../../assets/pokemon/art/154.png'),
  155: require('../../assets/pokemon/art/155.png'),
  156: require('../../assets/pokemon/art/156.png'),
  157: require('../../assets/pokemon/art/157.png'),
  158: require('../../assets/pokemon/art/158.png'),
  159: require('../../assets/pokemon/art/159.png'),
  160: require('../../assets/pokemon/art/160.png'),
  252: require('../../assets/pokemon/art/252.png'),
  253: require('../../assets/pokemon/art/253.png'),
  254: require('../../assets/pokemon/art/254.png'),
  255: require('../../assets/pokemon/art/255.png'),
  256: require('../../assets/pokemon/art/256.png'),
  257: require('../../assets/pokemon/art/257.png'),
  258: require('../../assets/pokemon/art/258.png'),
  259: require('../../assets/pokemon/art/259.png'),
  260: require('../../assets/pokemon/art/260.png'),
}

export const spriteSource = (id) => art[id]

export const dexNumber = (id) => `No.${String(id).padStart(3, '0')}`
