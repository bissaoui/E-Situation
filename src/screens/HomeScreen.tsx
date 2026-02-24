import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../theme/colors';

interface Props {
  username: string;
}

export default function HomeScreen({ username }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Home</Text>
      <Text style={styles.welcome}>Welcome, {username}</Text>
      <View style={styles.card}>
        <Text style={styles.cardText}>
          Use the menu to open Situations, Settings, or Logout.
        </Text>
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
    marginBottom: 8,
  },
  welcome: {
    fontSize: 20,
    color: Colors.onSurface,
    marginBottom: 16,
  },
  card: {
    backgroundColor: Colors.greenContainer,
    borderRadius: 12,
    padding: 16,
  },
  cardText: {
    fontSize: 15,
    color: Colors.onSurface,
    lineHeight: 22,
  },
});
