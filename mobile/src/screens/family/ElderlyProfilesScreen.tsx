import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../../services/api';
import { COLORS } from '../../theme';

export const ElderlyProfilesScreen: React.FC = () => {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneType, setPhoneType] = useState<'basic' | 'smartphone'>('basic');
  const [address, setAddress] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [medicalNotes, setMedicalNotes] = useState('');
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  const load = async () => {
    const res = await apiRequest<{ profiles: any[] }>('/elderly');
    setProfiles(res.profiles);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert('Required', 'Elder name and phone number are required.');
      return;
    }
    if (medicalNotes.trim() && !consentGiven) {
      Alert.alert('Consent Required', 'Please enable consent before storing medical notes.');
      return;
    }
    try {
      await apiRequest('/elderly', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          age: age ? Number(age) : undefined,
          phone: phone.trim(),
          phoneType,
          address: address.trim(),
          consentGiven,
          medicalNotes: medicalNotes.trim(),
          reminderPreferences: { smsEnabled, voiceEnabled, appPushEnabled: true },
        }),
      });
      setModalOpen(false);
      setName('');
      setAge('');
      setPhone('');
      setAddress('');
      setMedicalNotes('');
      setConsentGiven(false);
      await load();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 90 }}>
        <View style={styles.headerRow}>
          <Text style={styles.heading}>Elderly Profiles</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => setModalOpen(true)}>
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add Elder</Text>
          </TouchableOpacity>
        </View>

        {profiles.map((p) => (
          <View key={p._id} style={styles.card}>
            <Text style={styles.name}>{p.name}</Text>
            <Text style={styles.sub}>
              {p.age ? `${p.age} yrs • ` : ''}
              {p.phone} • {p.phoneType === 'basic' ? 'Basic Button Phone' : 'Smartphone'}
            </Text>
            {p.address ? <Text style={styles.sub}>{p.address}</Text> : null}
            <Text style={styles.prefTag}>
              Reminders: {p.reminderPreferences?.smsEnabled ? 'SMS ' : ''}
              {p.reminderPreferences?.voiceEnabled ? 'Voice ' : ''}
              {p.reminderPreferences?.appPushEnabled ? 'App Push' : ''}
            </Text>
          </View>
        ))}
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.headerRow}>
              <Text style={styles.heading}>Add Elderly Profile</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={24} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Lakshmi Amma" />

              <Text style={styles.label}>Age</Text>
              <TextInput style={styles.input} value={age} onChangeText={setAge} keyboardType="numeric" placeholder="74" />

              <Text style={styles.label}>Mobile Number (for SMS/Voice) *</Text>
              <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+91 9876543210" />

              <Text style={styles.label}>Phone Type</Text>
              <View style={styles.chipRow}>
                <TouchableOpacity
                  style={[styles.chip, phoneType === 'basic' && styles.chipActive]}
                  onPress={() => setPhoneType('basic')}
                >
                  <Text style={[styles.chipText, phoneType === 'basic' && { color: '#FFFFFF' }]}>
                    Basic / Nokia Phone
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.chip, phoneType === 'smartphone' && styles.chipActive]}
                  onPress={() => setPhoneType('smartphone')}
                >
                  <Text style={[styles.chipText, phoneType === 'smartphone' && { color: '#FFFFFF' }]}>
                    Smartphone
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Home Address</Text>
              <TextInput style={styles.input} value={address} onChangeText={setAddress} placeholder="City / Street" />

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>SMS Reminders</Text>
                <Switch value={smsEnabled} onValueChange={setSmsEnabled} trackColor={{ true: COLORS.primary }} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Automated Voice Call Reminders</Text>
                <Switch value={voiceEnabled} onValueChange={setVoiceEnabled} trackColor={{ true: COLORS.primary }} />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Consent to store care & medical info</Text>
                <Switch value={consentGiven} onValueChange={setConsentGiven} trackColor={{ true: COLORS.primary }} />
              </View>

              <Text style={styles.label}>Optional Medical Notes (requires consent)</Text>
              <TextInput style={styles.input} value={medicalNotes} onChangeText={setMedicalNotes} placeholder="Conditions, allergies..." />

              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save Elderly Profile</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  heading: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 15, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  name: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textMuted, marginTop: 3 },
  prefTag: { fontSize: 12, fontWeight: '700', color: COLORS.primary, marginTop: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '90%' },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 4, marginTop: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, marginBottom: 6, color: COLORS.text },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  chip: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 6 },
  switchLabel: { fontSize: 13, color: COLORS.text, flex: 1 },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
