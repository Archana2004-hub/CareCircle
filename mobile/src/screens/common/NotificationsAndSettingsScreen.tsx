import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../../services/api';
import {
  ensureNotificationPermissions,
  triggerInstantLocalNotification,
} from '../../services/notifications';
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
      {items.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.body}>No notifications logged yet.</Text>
        </View>
      ) : (
        items.map((n) => (
          <View key={n._id} style={styles.card}>
            <Text style={styles.title}>{n.title}</Text>
            <Text style={styles.body}>{n.message}</Text>
            <Text style={styles.meta}>
              {n.channel.toUpperCase()} • {n.mode.toUpperCase()} • {n.deliveryStatus}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
};

export const ProfileSettingsScreen: React.FC = () => {
  const { user, logout } = useAuth();

  const handleTestNotification = async () => {
    const ok = await ensureNotificationPermissions();
    if (!ok) {
      Alert.alert('Permission Needed', 'Please enable notifications for CareCircle in Android Settings.');
      return;
    }
    await triggerInstantLocalNotification(
      'CareCircle Reminders Active',
      'Medicine & doctor appointment reminders will notify you on this device.'
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(user?.name || 'C').slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>{user?.name}</Text>
          <Text style={styles.body}>{user?.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{user?.role?.toUpperCase()} ACCOUNT</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Device Reminders</Text>
        <Text style={styles.body}>
          Medicine schedules and upcoming doctor appointments automatically trigger local notifications on this phone.
        </Text>
        <TouchableOpacity style={styles.actionBtn} onPress={handleTestNotification}>
          <Ionicons name="notifications-outline" size={18} color="#FFFFFF" />
          <Text style={styles.actionBtnText}>Test Phone Notification</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.disclaimerCard}>
        <Ionicons name="shield-checkmark-outline" size={18} color="#92400E" />
        <Text style={styles.disclaimerText}>
          CareCircle coordinates reminders and family assistance. It is not a medical service and does not replace emergency services.
        </Text>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  heading: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  link: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  roleBadgeText: { fontSize: 10, fontWeight: '800', color: COLORS.primary },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  body: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  meta: { fontSize: 11, fontWeight: '700', color: COLORS.primary, marginTop: 6 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 12,
  },
  actionBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  disclaimerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.warningSoft,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  disclaimerText: { flex: 1, fontSize: 12, color: '#92400E', lineHeight: 17 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 14,
    paddingVertical: 14,
  },
  logoutText: { color: COLORS.danger, fontWeight: '800', fontSize: 15 },
});
