import { useSyncExternalStore } from 'react'
import { subscribePetScale, getPetScale } from '../services/petSize'

// How big the roaming pet is drawn: a multiple of its normal size (services/petSize.js).
export const usePetScale = () => useSyncExternalStore(subscribePetScale, getPetScale, getPetScale)
