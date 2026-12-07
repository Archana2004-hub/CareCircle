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
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../theme';

export const SplashView: React.FC = () => (
  <View style={styles.splash}>
    <View style={styles.logoBox}>
      <Ionicons name="heart" size={38} color="#FFFFFF" />
    </View>
    <Text style={styles.splashTitle}>CareCircle</Text>
    <Text style={styles.splashSub}>Smart Elderly Care & Family Assistance</Text>
    <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
  </View>
);

export const WelcomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => (
  <ScrollView contentContainerStyle={styles.welcomeContainer}>
    <View style={styles.welcomeHero}>
      <View style={styles.logoBoxWhite}>
        <Ionicons name="heart" size={36} color={COLORS.primary} />
      </View>
      <Text style={styles.welcomeTitle}>CareCircle</Text>
      <Text style={styles.welcomeTagline}>Smart Elderly Care & Family Assistance</Text>
      <Text style={styles.welcomeBody}>
        Coordinate medicine reminders, doctor visits, daily wellness check-ins, and verified
        caregivers — even when elders use a basic Nokia button phone.
      </Text>
    </View>

    <View style={styles.infoCard}>
      <FeatureRow
        icon="call"
        bg={COLORS.primarySoft}
        tint={COLORS.primary}
        text="SMS & Voice reminders for basic phones (no app needed for elders)"
      />
      <FeatureRow
        icon="checkmark-done"
        bg={COLORS.accentSoft}
        tint={COLORS.accent}
        text="Separate family confirmation for daily medicine intake"
      />
      <FeatureRow
        icon="alert-circle"
        bg={COLORS.coralSoft}
        tint={COLORS.coral}
        text="Emergency SOS alerts with permission-based location sharing"
      />
    </View>

    <View style={styles.disclaimerBox}>
      <Ionicons name="information-circle" size={16} color="#92400E" />
      <Text style={styles.disclaimerText}>
        CareCircle is a care-coordination platform, not a medical or emergency service.
      </Text>
    </View>

    <TouchableOpacity
      style={styles.primaryBtn}
      onPress={() => navigation.navigate('Register')}
      activeOpacity={0.85}
    >
      <Text style={styles.primaryBtnText}>Create Account</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={styles.secondaryBtn}
      onPress={() => navigation.navigate('Login')}
      activeOpacity={0.85}
    >
      <Text style={styles.secondaryBtnText}>Sign In to Existing Account</Text>
    </TouchableOpacity>
  </ScrollView>
);

function FeatureRow({
  icon,
  bg,
  tint,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  tint: string;
  text: string;
}) {
  return (
    <View style={styles.featureRow}>
      <View style={[styles.featureIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

export const LoginScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleLogin = async () => {
    setErr(null);
    if (!email.trim().includes('@') || password.length < 6) {
      setErr('Please enter a valid email address and password (min 6 chars).');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (e: any) {
      setErr(e?.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.authContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.authCard}>
          <Text style={styles.authTitle}>Welcome Back</Text>
          <Text style={styles.authSub}>Sign in with your CareCircle email and password</Text>

          {err && <Text style={styles.errorBanner}>{err}</Text>}

          <Text style={styles.label}>Email Address *</Text>
          <View style={styles.inputRow}>
            <Ionicons name="mail-outline" size={18} color={COLORS.textMuted} />
            <TextInput
              style={styles.inputFlex}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="family@example.com"
            />
          </View>

          <Text style={styles.label}>Password *</Text>
          <View style={styles.inputRow}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} />
            <TextInput
              style={styles.inputFlex}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              placeholder="Minimum 6 characters"
            />
            <TouchableOpacity onPress={() => setShowPw((v) => !v)}>
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Sign In</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkBtn} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.linkText}>New to CareCircle? Create Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export const RegisterScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { register } = useAuth();
  const [role, setRole] = useState<'family' | 'caregiver'>('family');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleRegister = async () => {
    setErr(null);
    if (name.trim().length < 2) {
      setErr('Full name is required (at least 2 characters).');
      return;
    }
    if (!email.trim().includes('@')) {
      setErr('Please enter a valid email address.');
      return;
    }
    if (role === 'caregiver' && (!qualifications.trim() || !serviceArea.trim())) {
      setErr('Qualifications and service area are required for caregivers.');
      return;
    }
    if (password.length < 6) {
      setErr('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPw) {
      setErr('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        role,
        ...(role === 'caregiver'
          ? { qualifications: qualifications.trim(), serviceArea: serviceArea.trim() }
          : {}),
      });
    } catch (e: any) {
      setErr(e?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.authContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.authCard}>
          <Text style={styles.authTitle}>Create Account</Text>
          <Text style={styles.authSub}>Fields marked with * are required</Text>

          {err && <Text style={styles.errorBanner}>{err}</Text>}

          <Text style={styles.label}>Account Type *</Text>
          <View style={styles.roleRow}>
            {(['family', 'caregiver'] as const).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setRole(r)}
                style={[styles.rolePill, role === r && styles.rolePillActive]}
              >
                <Text style={[styles.rolePillText, role === r && { color: '#FFFFFF' }]}>
                  {r === 'family' ? 'Family Member' : 'Caregiver'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Full Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Priya Sharma" />

          <Text style={styles.label}>Email Address *</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="e.g. priya@example.com"
          />

          <Text style={styles.label}>Mobile Number</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+91 9876543210"
          />

          {role === 'caregiver' && (
            <>
              <Text style={styles.label}>Qualifications *</Text>
              <TextInput
                style={styles.input}
                value={qualifications}
                onChangeText={setQualifications}
                placeholder="e.g. B.Sc Nursing, Elder Care"
              />
              <Text style={styles.label}>Service Area / City *</Text>
              <TextInput
                style={styles.input}
                value={serviceArea}
                onChangeText={setServiceArea}
                placeholder="e.g. Chennai"
              />
            </>
          )}

          <Text style={styles.label}>Password (min 6 chars) *</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.inputFlex}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPw}
              placeholder="Minimum 6 characters"
            />
            <TouchableOpacity onPress={() => setShowPw((v) => !v)}>
              <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Confirm Password *</Text>
          <TextInput
            style={styles.input}
            value={confirmPw}
            onChangeText={setConfirmPw}
            secureTextEntry={!showPw}
            placeholder="Re-enter password"
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleRegister} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>Create Account</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={styles.linkBtn} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.linkText}>Already registered? Sign In</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  splash: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  splashTitle: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  splashSub: { fontSize: 14, color: COLORS.textMuted, marginTop: 4 },
  welcomeContainer: { flexGrow: 1, padding: 20, backgroundColor: COLORS.bg, justifyContent: 'center' },
  welcomeHero: {
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    padding: 22,
    marginBottom: 16,
    elevation: 4,
  },
  logoBoxWhite: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  welcomeTitle: { fontSize: 27, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.4 },
  welcomeTagline: { fontSize: 13, fontWeight: '700', color: '#BAE6FD', marginTop: 2 },
  welcomeBody: { fontSize: 14, color: '#E0F2FE', lineHeight: 20, marginTop: 10 },
  infoCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    marginBottom: 12,
  },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  featureText: { flex: 1, fontSize: 13, color: COLORS.textSecondary, lineHeight: 18, fontWeight: '500' },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warningSoft,
    borderRadius: 12,
    padding: 11,
    marginBottom: 16,
  },
  disclaimerText: { flex: 1, fontSize: 12, color: '#92400E', lineHeight: 16 },
  authContainer: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  authCard: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
  },
  authTitle: { fontSize: 23, fontWeight: '800', color: COLORS.text },
  authSub: { fontSize: 13, color: COLORS.textMuted, marginBottom: 16, marginTop: 2 },
  errorBanner: {
    backgroundColor: COLORS.dangerSoft,
    color: COLORS.danger,
    padding: 11,
    borderRadius: 10,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 12,
  },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  rolePill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.card,
    alignItems: 'center',
  },
  rolePillActive: { backgroundColor: COLORS.primary },
  rolePillText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 5 },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
    marginBottom: 12,
    color: COLORS.text,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    marginBottom: 12,
  },
  inputFlex: { flex: 1, paddingVertical: 11, fontSize: 14, color: COLORS.text },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
    elevation: 2,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  secondaryBtnText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
  linkBtn: { marginTop: 15, alignItems: 'center' },
  linkText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
});
