import { useSyncExternalStore } from 'react'
import { subscribePetOut, getPetOut } from '../services/petPresence'

// { out, loaded }: whether the partner is out of its Poké Ball, roaming the screen (services/petPresence.js).
export const usePetOut = () => useSyncExternalStore(subscribePetOut, getPetOut, getPetOut)
