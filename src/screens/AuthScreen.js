import { memo, useEffect, useRef, useState } from 'react'
import { Animated, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { signIn, signUp } from '../store/account'
import { feedback } from '../services/feedback'
import { getLine } from '../data/pokemon'
import { useTheme } from '../theme/ThemeContext'
import { motion } from '../theme/tokens'
import { useLayout } from '../hooks/useLayout'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { Logo } from '../components/ui/Logo'
import { TextField } from '../components/ui/TextField'
import { Sparkles } from '../components/ui/Sparkles'
import { PokemonSprite } from '../components/pokemon/PokemonSprite'
import { ResetPasswordForm } from '../components/auth/ResetPasswordForm'

const NIGHT = '#13161C'
const HILL = '#1D2128'
const PAPER = '#F5F6F7'
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const TRIO = [getLine('kanto', 0), getLine('kanto', 1), getLine('kanto', 2)] // Bulbasaur · Charmander · Squirtle

// One starter standing on the hill: enters on a staggered spring, tap for its cry and a hop.
const Starter = memo(function Starter({ id, index, fit }) {
  const enter = useRef(new Animated.Value(0)).current
  const hop = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 520, delay: 200 + index * 110, easing: motion.ease.spring, useNativeDriver: true }).start()
  }, [enter, index])
  const onPress = () => {
    feedback.cry(id)
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 150, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(hop, { toValue: 0, duration: 320, easing: motion.ease.spring, useNativeDriver: true }),
    ]).start()
  }
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Tap to hear its cry" hitSlop={8}>
      <Animated.View
        style={{
          opacity: enter,
          transform: [
            { translateY: Animated.add(enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }), hop.interpolate({ inputRange: [0, 1], outputRange: [0, -20] })) },
          ],
        }}
      >
        <PokemonSprite id={id} fit={fit} maxScale={2} centered="x" />
      </Animated.View>
    </Pressable>
  )
})

// Dark brand scene. Collapses to just the logo while the keyboard is open.
const Hero = memo(function Hero({ height, compact }) {
  const insets = useSafeAreaInsets()
  const { contentWidth: width } = useLayout() // the column's width on wide screens, not the window's
  // Height cannot run natively, so `show` drives only the height; `fade` carries the same motion for
  // opacity on the native thread, which keeps the JS thread free for the keyboard and typing.
  const show = useRef(new Animated.Value(1)).current
  const fade = useRef(new Animated.Value(1)).current
  useEffect(() => {
    const timing = { toValue: compact ? 0 : 1, duration: compact ? 180 : 260, easing: compact ? motion.ease.in : motion.ease.out }
    Animated.parallel([
      Animated.timing(show, { ...timing, useNativeDriver: false }),
      Animated.timing(fade, { ...timing, useNativeDriver: true }),
    ]).start()
  }, [compact, show, fade])

  const fullH = height
  const smallH = insets.top + 96
  const hill = width * 1.9

  return (
    <Animated.View style={{ height: show.interpolate({ inputRange: [0, 1], outputRange: [smallH, fullH] }), backgroundColor: NIGHT, overflow: 'hidden' }}>
      <View style={{ paddingTop: insets.top + 20, alignItems: 'center', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Logo size={34} />
          <AppText role="name" style={{ color: PAPER, fontSize: 24, lineHeight: 28 }}>
            PokeFocus
          </AppText>
        </View>
        <Animated.View style={{ opacity: fade }}>
          <AppText role="label" style={{ color: 'rgba(245,246,247,0.6)', textAlign: 'center', paddingHorizontal: 32 }}>
            Focus with your partner. Watch it grow. Grind to be the best.
          </AppText>
        </Animated.View>
      </View>

      <Animated.View pointerEvents={compact ? 'none' : 'auto'} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: fullH * 0.62, opacity: fade }}>
        <View style={{ position: 'absolute', left: (width - hill) / 2, top: fullH * 0.62 * 0.58, width: hill, height: hill, borderRadius: hill / 2, backgroundColor: HILL }} />
        <Sparkles mode="twinkle" count={7} radius={width * 0.42} color="rgba(245,246,247,0.55)" />
        {/* feet rest on the hilltop: the row's bottom edge sits at the crest */}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: fullH * 0.62 * 0.42 - 4, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 6 }}>
          {TRIO.map((l, i) => (
            <Starter key={l.key} id={l.ids[0]} index={i} fit={i === 1 ? 92 : 80} />
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  )
})

export function AuthScreen() {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const { c } = useTheme()
  const [creating, setCreating] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [keyboard, setKeyboard] = useState(false)
  const passwordRef = useRef(null)

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboard(true))
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboard(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  const switchMode = () => {
    feedback.tap()
    setCreating((v) => !v)
    setErrors({})
  }

  const toggleReset = (on) => () => {
    feedback.tap()
    setResetting(on)
    setErrors({})
  }

  // Validate on submit; server errors land under the field they concern.
  const submit = async () => {
    const next = {}
    if (!EMAIL.test(email.trim())) next.email = 'Enter a valid email address.'
    if (password.length < 8) next.password = 'Use at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length) {
      feedback.locked()
      return
    }
    Keyboard.dismiss()
    setBusy(true)
    try {
      await (creating ? signUp(email, password) : signIn(email, password))
      feedback.select()
    } catch (error) {
      feedback.locked()
      const onEmail = ['USER_ALREADY_EXISTS', 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'INVALID_EMAIL'].includes(error.code)
      setErrors(onEmail ? { email: error.message } : { password: error.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: NIGHT }}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Hero height={Math.round(height * 0.46)} compact={keyboard} />

        <ScrollView
          style={{ flex: 1, marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: c.bg }}
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 28, paddingBottom: insets.bottom + 16, gap: 18 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {resetting ? (
            <ResetPasswordForm initialEmail={email} onBack={toggleReset(false)} />
          ) : (
            <>
              <View style={{ gap: 4 }}>
                <AppText role="title" fit>
                  {creating ? 'Create your account' : 'Welcome back'}
                </AppText>
                <AppText tone="ink2">{creating ? 'Save your partner and join the weekly ranks.' : 'Sign in to keep training with your partner.'}</AppText>
              </View>

              <TextField
                label="Email"
                value={email}
                onChangeText={setEmail}
                error={errors.email}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <TextField
                ref={passwordRef}
                label="Password"
                value={password}
                onChangeText={setPassword}
                error={errors.password}
                hint={creating ? 'At least 8 characters.' : undefined}
                secure
                autoCapitalize="none"
                autoComplete={creating ? 'new-password' : 'current-password'}
                textContentType={creating ? 'newPassword' : 'password'}
                returnKeyType="go"
                onSubmitEditing={submit}
              />
              {!creating && (
                <Pressable onPress={toggleReset(true)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-end', marginTop: -8, paddingVertical: 4 }}>
                  <AppText role="label" style={{ color: c.ink, textDecorationLine: 'underline' }}>
                    Forgot password?
                  </AppText>
                </Pressable>
              )}

              <View style={{ flex: 1, minHeight: 4 }} />

              <Button size="large" title={creating ? 'Create account' : 'Sign in'} loading={busy} onPress={submit} feedback={null} />

              <Pressable onPress={switchMode} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
                <AppText role="label" tone="ink2">
                  {creating ? 'Already have an account? ' : 'New to PokeFocus? '}
                  <AppText role="label" style={{ color: c.ink, textDecorationLine: 'underline' }}>
                    {creating ? 'Sign in' : 'Create an account'}
                  </AppText>
                </AppText>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}
