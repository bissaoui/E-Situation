import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet, Dimensions } from 'react-native';
import { Colors } from '../theme/colors';

const { width } = Dimensions.get('window');

export default function SplashScreen() {
  const scale = useRef(new Animated.Value(0.97)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: 1.03,
          duration: 1800,
          useNativeDriver: false,
        }),
        Animated.timing(scale, {
          toValue: 0.97,
          duration: 1800,
          useNativeDriver: false,
        }),
      ])
    ).start();
  }, [scale]);

  return (
    <View style={styles.container}>
      <View style={styles.center}>
        <Animated.View style={[styles.logoContainer, { transform: [{ scale }] }]}>
          <View style={styles.logoPlaceholder}>
            <Text style={styles.logoLetter}>e</Text>
          </View>
        </Animated.View>
        <Text style={styles.title}>e-situation</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 16,
  },
  logoPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.greenPrimary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoLetter: {
    fontSize: 64,
    fontWeight: 'bold',
    color: Colors.white,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.greenPrimary,
    marginTop: 8,
  },
});
