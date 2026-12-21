import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT_DISPLAY, TABULAR_NUMS, THEME, withAlpha } from '../../theme';
import { CatView, defaultCat } from '../../Cat';
import {
  signInWithUsername,
  signUpWithUsername,
  validateUsernameFormat,
} from '../utils/supabaseClient';

export function AuthScreen({
  hasLocalData = false,
  localWorkoutsCount = 0,
  localCat = null,
  onAuthSuccess,
}) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const catPreview = localCat?.equipped ? localCat : defaultCat();
  const isSignUp = mode === 'signup';

  const handleSubmit = async () => {
    setErrorMsg('');
    const cleanUser = username.trim();
    const uErr = validateUsernameFormat(cleanUser);
    if (uErr) {
      setErrorMsg(uErr);
      return;
    }
    if (!password || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (isSignUp && password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = isSignUp
        ? await signUpWithUsername({ username: cleanUser, password })
        : await signInWithUsername({ username: cleanUser, password });

      if (!res?.user) {
        throw new Error('Could not start session. Please try again.');
      }
      if (onAuthSuccess) {
        await onAuthSuccess(res.user, res.username || cleanUser, isSignUp);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={st.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={st.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={st.card}>
          {/* Brand + Kat Header */}
          <View style={st.brandRow}>
            <View style={st.brandMark}>
              <Ionicons name="flash" size={16} color={THEME.accent} />
            </View>
            <Text style={st.brandText}>KATTRACKER</Text>
            <View style={st.patchBadge}>
              <Text style={st.patchBadgeText}>2.0 CLOUD</Text>
            </View>
          </View>

          <View style={st.katHero}>
            <CatView size={108} equipped={catPreview.equipped} mood="happy" />
          </View>

          <Text style={st.title}>
            {isSignUp ? 'Create your lifter profile' : 'Welcome back'}
          </Text>
          <Text style={st.subtitle}>
            {isSignUp
              ? 'No email needed — just pick a unique username and password.'
              : 'Sign in with your username to sync workouts & connect with friends.'}
          </Text>

          {hasLocalData ? (
            <View style={st.localNotice}>
              <Ionicons name="shield-checkmark" size={16} color={THEME.success} />
              <Text style={st.localNoticeText}>
                Local progress detected
                {localWorkoutsCount > 0 ? ` (${localWorkoutsCount} workout${localWorkoutsCount === 1 ? '' : 's'})` : ''}
                {' '}— everything will migrate automatically with zero data loss.
              </Text>
            </View>
          ) : null}

          {/* Mode Toggle */}
          <View style={st.toggleRow}>
            <TouchableOpacity
              style={[st.toggleBtn, !isSignUp && st.toggleBtnActive]}
              onPress={() => {
                setMode('login');
                setErrorMsg('');
              }}
              activeOpacity={0.85}
            >
              <Text style={[st.toggleText, !isSignUp && st.toggleTextActive]}>Log In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[st.toggleBtn, isSignUp && st.toggleBtnActive]}
              onPress={() => {
                setMode('signup');
                setErrorMsg('');
              }}
              activeOpacity={0.85}
            >
              <Text style={[st.toggleText, isSignUp && st.toggleTextActive]}>Sign Up</Text>
            </TouchableOpacity>
          </View>

          {/* Username */}
          <Text style={st.label}>USERNAME</Text>
          <View style={st.inputWrap}>
            <Ionicons name="at" size={17} color={THEME.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              style={st.input}
              placeholder="e.g. max_lifts"
              placeholderTextColor={THEME.textDim}
              value={username}
              onChangeText={(t) => {
                setUsername(t);
                if (errorMsg) setErrorMsg('');
              }}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              returnKeyType="next"
            />
          </View>

          {/* Password */}
          <Text style={st.label}>PASSWORD</Text>
          <View style={st.inputWrap}>
            <Ionicons name="lock-closed-outline" size={16} color={THEME.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              style={st.input}
              placeholder="At least 6 characters"
              placeholderTextColor={THEME.textDim}
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                if (errorMsg) setErrorMsg('');
              }}
              secureTextEntry={!showPass}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType={isSignUp ? 'next' : 'done'}
              onSubmitEditing={!isSignUp ? handleSubmit : undefined}
            />
            <TouchableOpacity onPress={() => setShowPass((v) => !v)} style={{ padding: 4 }}>
              <Ionicons
                name={showPass ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={THEME.textMuted}
              />
            </TouchableOpacity>
          </View>

          {/* Confirm Password (Sign-Up only) */}
          {isSignUp ? (
            <>
              <Text style={st.label}>CONFIRM PASSWORD</Text>
              <View style={st.inputWrap}>
                <Ionicons name="checkmark-circle-outline" size={16} color={THEME.textMuted} style={{ marginRight: 8 }} />
                <TextInput
                  style={st.input}
                  placeholder="Re-enter password"
                  placeholderTextColor={THEME.textDim}
                  value={confirmPassword}
                  onChangeText={(t) => {
                    setConfirmPassword(t);
                    if (errorMsg) setErrorMsg('');
                  }}
                  secureTextEntry={!showPass}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                />
              </View>
            </>
          ) : null}

          {errorMsg ? (
            <View style={st.errorBox}>
              <Ionicons name="alert-circle-outline" size={15} color="#EF4444" style={{ marginRight: 6 }} />
              <Text style={st.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[st.submitBtn, busy && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={busy}
            activeOpacity={0.85}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={st.submitBtnText}>
                {isSignUp ? 'Create Account & Sync' : 'Log In'}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={st.footerHint}>
            {isSignUp
              ? 'Your workouts, PRs, Strength Ranks, Kat & Monster cards stay synced across all devices.'
              : 'Switching devices restores your entire training history & collection automatically.'}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#090A0F',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
    paddingVertical: 32,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#13161F',
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: withAlpha(THEME.accent, 0.14),
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.35),
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.8,
    fontFamily: FONT_DISPLAY,
  },
  patchBadge: {
    backgroundColor: withAlpha(THEME.accent, 0.14),
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: withAlpha(THEME.accent, 0.4),
  },
  patchBadgeText: {
    color: THEME.accent,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.7,
    ...TABULAR_NUMS,
  },
  katHero: {
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 4,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: -0.4,
    fontFamily: FONT_DISPLAY,
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 18,
  },
  localNotice: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(34, 197, 94, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  localNoticeText: {
    flex: 1,
    color: '#BBF7D0',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: '#1C202B',
    borderRadius: 12,
    padding: 4,
    marginTop: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: THEME.accent,
  },
  toggleText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '800',
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  label: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 8,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C202B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 0,
  },
  errorBox: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    flex: 1,
    color: '#FCA5A5',
    fontSize: 12.5,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: 16,
    backgroundColor: THEME.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  footerHint: {
    color: '#64748B',
    fontSize: 11.5,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 14,
  },
});
