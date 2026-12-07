import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../../services/api';
import { COLORS } from '../../theme';

export const EmergencySOSScreen: React.FC = () => {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [elderlyId, setElderlyId] = useState('');
  const [contacts, setContacts] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [sendingSos, setSendingSos] = useState(false);

  useEffect(() => {
    apiRequest<{ profiles: any[] }>('/elderly').then((res) => {
      setProfiles(res.profiles);
      if (res.profiles.length > 0) setElderlyId(res.profiles[0]._id);
    });
  }, []);

  const load = async (id: string) => {
    if (!id) return;
    const [cRes, aRes] = await Promise.all([
      apiRequest<{ contacts: any[] }>(`/emergency/contacts/${id}`),
      apiRequest<{ alerts: any[] }>('/emergency/alerts'),
    ]);
    setContacts(cRes.contacts);
    setAlerts(aRes.alerts);
  };

  useEffect(() => {
    load(elderlyId).catch(() => {});
  }, [elderlyId]);

  const handleAddContact = async () => {
    if (!name.trim() || !relationship.trim() || !phone.trim()) {
      Alert.alert('Required', 'Name, relationship, and phone number are required.');
      return;
    }
    await apiRequest('/emergency/contacts', {
      method: 'POST',
      body: JSON.stringify({ elderlyId, name: name.trim(), relationship: relationship.trim(), phone: phone.trim() }),
    });
    setName('');
    setRelationship('');
    setPhone('');
    await load(elderlyId);
  };

  const triggerSos = async () => {
    if (!elderlyId) {
      Alert.alert('Select Elder', 'Add or select an elderly profile first.');
      return;
    }
    setSendingSos(true);
    try {
      let locationPayload: any = { permissionGranted: false };
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({}).catch(() => null);
        if (pos) {
          locationPayload = {
            permissionGranted: true,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
        }
      }

      const res = await apiRequest<{ disclaimer: string }>('/emergency/sos', {
        method: 'POST',
        body: JSON.stringify({ elderlyId, triggerMethod: 'sos_button', location: locationPayload }),
      });
      Alert.alert('SOS Alert Sent', res.disclaimer);
      await load(elderlyId);
    } catch (e: any) {
      Alert.alert('SOS Error', e.message);
    } finally {
      setSendingSos(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.disclaimerBox}>
        <Text style={styles.disclaimerText}>
          CareCircle notifies registered family contacts and does NOT replace local emergency services (108 / 112 / 911).
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {profiles.map((p) => (
          <TouchableOpacity
            key={p._id}
            onPress={() => setElderlyId(p._id)}
            style={[styles.chip, elderlyId === p._id && styles.chipActive]}
          >
            <Text style={[styles.chipText, elderlyId === p._id && { color: '#FFFFFF' }]}>{p.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity style={styles.sosBtn} onPress={triggerSos} disabled={sendingSos}>
        {sendingSos ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="alert-circle" size={32} color="#FFFFFF" />
            <Text style={styles.sosTitle}>SEND EMERGENCY SOS</Text>
            <Text style={styles.sosSub}>Notifies registered emergency contacts</Text>
          </>
        )}
      </TouchableOpacity>

      {contacts[0] && (
        <TouchableOpacity
          style={styles.callBtn}
          onPress={() => Linking.openURL(`tel:${contacts[0].phone}`)}
        >
          <Ionicons name="call" size={18} color="#FFFFFF" />
          <Text style={styles.callBtnText}>Direct Call Primary Contact ({contacts[0].name})</Text>
        </TouchableOpacity>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Add Emergency Contact</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Contact Name *" />
        <TextInput style={styles.input} value={relationship} onChangeText={setRelationship} placeholder="Relationship (Son, Daughter, Neighbor) *" />
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Phone Number *" />
        <TouchableOpacity style={styles.saveBtn} onPress={handleAddContact}>
          <Text style={styles.saveBtnText}>Save Contact</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Registered Contacts ({contacts.length})</Text>
      {contacts.map((c) => (
        <View key={c._id} style={styles.card}>
          <Text style={styles.cardTitle}>{c.name} ({c.relationship})</Text>
          <Text style={styles.sub}>{c.phone}</Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Recent Alert History</Text>
      {alerts.map((a) => (
        <View key={a._id} style={styles.card}>
          <Text style={styles.cardTitle}>{a.status.toUpperCase()}</Text>
          <Text style={styles.sub}>{a.message}</Text>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  disclaimerBox: { backgroundColor: COLORS.warningSoft, borderRadius: 12, padding: 12, marginBottom: 12 },
  disclaimerText: { fontSize: 12, color: '#92400E', lineHeight: 17 },
  chip: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, marginRight: 8 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  sosBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: 22,
    paddingVertical: 24,
    alignItems: 'center',
    marginBottom: 10,
    elevation: 5,
  },
  sosTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '800', marginTop: 6, letterSpacing: 0.3 },
  sosSub: { color: '#FEE2E2', fontSize: 12, marginTop: 2 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    marginBottom: 14,
  },
  callBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginVertical: 8 },
  sub: { fontSize: 12, color: COLORS.textMuted },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, marginBottom: 8 },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
});
