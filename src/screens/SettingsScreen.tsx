import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Colors } from '../theme/colors';
import { API_BASE_URL } from '../constants/api';

export default function SettingsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Settings</Text>
      <View style={styles.card}>
        <Text style={styles.cardLabel}>API Base URL</Text>
        <Text style={styles.cardValue}>{API_BASE_URL}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightBackground,
    padding: 20,
  },
  heading: {
    fontSize: 26,
    fontWeight: 'bold',
    color: Colors.onSurface,
    marginBottom: 16,
  },
  card: {
    backgroundColor: Colors.greenContainer,
    borderRadius: 12,
    padding: 16,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.greenPrimary,
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 14,
    color: Colors.onSurface,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
});
