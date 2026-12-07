import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { apiRequest, getApiUrl, setApiUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../theme';

export const NotificationsScreen: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const res = await apiRequest<{ notifications: any[] }>('/notifications');
    setItems(res.notifications);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.rowBetween}>
        <Text style={styles.heading}>Notifications & Logs</Text>
        <TouchableOpacity
          onPress={async () => {
            await apiRequest('/notifications/read-all', { method: 'PATCH' });
            await load();
          }}
        >
          <Text style={styles.link}>Mark All Read</Text>
        </TouchableOpacity>
      </View>
      {items.map((n) => (
        <View key={n._id} style={styles.card}>
          <Text style={styles.title}>{n.title}</Text>
          <Text style={styles.body}>{n.message}</Text>
          <Text style={styles.meta}>
            {n.channel.toUpperCase()} • {n.mode.toUpperCase()} • {n.deliveryStatus}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
};

export const ProfileSettingsScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const [apiUrl, setApiUrlState] = useState('');

  useEffect(() => {
    getApiUrl().then(setApiUrlState);
  }, []);

  const saveUrl = async () => {
    await setApiUrl(apiUrl);
    Alert.alert('Saved', 'Backend API URL updated.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.card}>
        <Text style={styles.heading}>{user?.name}</Text>
        <Text style={styles.body}>{user?.email}</Text>
        <Text style={styles.meta}>Role: {user?.role?.toUpperCase()}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Backend API Server URL</Text>
        <TextInput
          style={styles.input}
          value={apiUrl}
          onChangeText={setApiUrlState}
          autoCapitalize="none"
          placeholder="https://your-carecircle-api.onrender.com"
        />
        <TouchableOpacity style={styles.saveBtn} onPress={saveUrl}>
          <Text style={styles.saveBtnText}>Save API URL</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  heading: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  link: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  body: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  meta: { fontSize: 11, fontWeight: '700', color: COLORS.primary, marginTop: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, marginVertical: 8 },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  logoutBtn: { backgroundColor: COLORS.dangerSoft, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  logoutText: { color: COLORS.danger, fontWeight: '800', fontSize: 15 },
});
