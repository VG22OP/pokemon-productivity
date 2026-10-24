// Songs the app can play. A track is a static require() so Metro bundles it; null would mean
// "not added", and the feature then stays silent instead of breaking the build.
export const DAILY_GOAL_TRACK = require('../../assets/music/daily-goal.mp3')
