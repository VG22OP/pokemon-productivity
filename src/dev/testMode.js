// DEVELOPMENT / TESTING ONLY. Nothing here does anything in a production build: every export is
// gated on __DEV__, so a release behaves exactly like the real game.
//
// Test mode is an explicit switch (Settings > Testing). While it is on:
//  - cloud save pushes are paused, so test progress can never reach the account
// Turning it on first copies the real synced fields to TEST_BACKUP_KEY; turning it off puts them back
// (see testActions.js). Evolution thresholds and the Mega rules are never touched.
//
// This file only holds the flag and the two overrides, so game.js and cloudSave.js can read it
// without importing the store (testActions.js imports the store, which would be a cycle).
import { create } from 'zustand'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { XP_TASK, MAX_ACTIVE_TASKS } from '../data/pokemon'

export const TEST_BACKUP_KEY = 'pokefocus:dev-test-backup'
export const TEST_TASK_XP = 100

export const useTestMode = create(() => ({ active: false }))

// The backup's existence is the source of truth, so test mode survives an app restart.
async function load() {
  try {
    useTestMode.setState({ active: !!(await AsyncStorage.getItem(TEST_BACKUP_KEY)) })
  } catch (error) {
    console.warn('PokeFocus: could not read the test-mode backup', error)
  }
}

// Resolves once the flag is known; cloud pushes wait for it so a restart can't slip one through.
export const testModeReady = __DEV__ ? load() : Promise.resolve()

export const isTestMode = () => __DEV__ && useTestMode.getState().active
export const useIsTestMode = () => __DEV__ && useTestMode((s) => s.active)

// Tasks always follow the real rules (5 new a day, 10 EXP each), test mode or not.
export const taskXp = () => XP_TASK
export const taskLimit = () => MAX_ACTIVE_TASKS
