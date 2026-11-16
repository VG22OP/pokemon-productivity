import { useRef, useState } from 'react'
import { Keyboard, Pressable, View } from 'react-native'
import { requestPasswordReset, resetPassword } from '../../store/account'
import { feedback } from '../../services/feedback'
import { useTheme } from '../../theme/ThemeContext'
import { AppText } from '../ui/AppText'
import { Button } from '../ui/Button'
import { Reveal } from '../ui/Reveal'
import { TextField } from '../ui/TextField'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CODE = /^\d{6}$/

// Forgot password, in two steps: the email gets a 6-digit code, then the code and a new password set it
// and sign in (store/account.js resetPassword). Each step enters on its own staggered reveal.
export function ResetPasswordForm({ initialEmail, onBack }) {
  const { c } = useTheme()
  const [step, setStep] = useState('email') // 'email' | 'code'
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [resent, setResent] = useState(false)
  const passwordRef = useRef(null)

  const fail = (next) => {
    feedback.locked()
    setErrors(next)
  }

  const send = async () => {
    if (!EMAIL.test(email.trim())) return fail({ email: 'Enter a valid email address.' })
    Keyboard.dismiss()
    setErrors({})
    setBusy(true)
    try {
      await requestPasswordReset(email)
      feedback.select()
      setStep('code')
    } catch (error) {
      fail({ email: error.message })
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setResent(false)
    try {
      await requestPasswordReset(email)
      setResent(true)
      setErrors({})
    } catch (error) {
      fail({ code: error.message })
    }
  }

  const save = async () => {
    const next = {}
    if (!CODE.test(code.trim())) next.code = 'Enter the 6-digit code from the email.'
    if (password.length < 8) next.password = 'Use at least 8 characters.'
    if (Object.keys(next).length) return fail(next)
    Keyboard.dismiss()
    setErrors({})
    setBusy(true)
    try {
      await resetPassword(email, code, password) // signs in on success: the app moves on by itself
      feedback.select()
    } catch (error) {
      const onPassword = error.code?.startsWith('PASSWORD_')
      fail(onPassword ? { password: error.message } : { code: error.message })
      setBusy(false)
    }
  }

  const link = (label, onPress) => (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
      <AppText role="label" style={{ color: c.ink, textDecorationLine: 'underline' }}>
        {label}
      </AppText>
    </Pressable>
  )

  if (step === 'email') {
    return (
      <Reveal key="email" style={{ flex: 1, gap: 18 }}>
        <View style={{ gap: 4 }}>
          <AppText role="title" fit>
            Forgot your password?
          </AppText>
          <AppText tone="ink2">We’ll email you a 6-digit code to set a new one.</AppText>
        </View>
        <Reveal index={1}>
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
            returnKeyType="send"
            onSubmitEditing={send}
          />
        </Reveal>
        <View style={{ flex: 1, minHeight: 4 }} />
        <Button size="large" title="Send code" loading={busy} onPress={send} feedback={null} />
        {link('Back to sign in', onBack)}
      </Reveal>
    )
  }

  return (
    <Reveal key="code" style={{ flex: 1, gap: 18 }}>
      <View style={{ gap: 4 }}>
        <AppText role="title" fit>
          Check your email
        </AppText>
        <AppText tone="ink2">{`We sent a code to ${email.trim()}. It can take a minute, and may land in spam.`}</AppText>
      </View>
      <Reveal index={1}>
        <TextField
          label="Code"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
          error={errors.code}
          hint={resent ? 'A new code is on its way.' : undefined}
          placeholder="123456"
          keyboardType="number-pad"
          maxLength={6}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
      </Reveal>
      <Reveal index={2}>
        <TextField
          ref={passwordRef}
          label="New password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          hint="At least 8 characters."
          secure
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={save}
        />
      </Reveal>
      <View style={{ flex: 1, minHeight: 4 }} />
      <Button size="large" title="Set new password" loading={busy} onPress={save} feedback={null} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 24 }}>
        {link('Send a new code', resend)}
        {link('Back to sign in', onBack)}
      </View>
    </Reveal>
  )
}
