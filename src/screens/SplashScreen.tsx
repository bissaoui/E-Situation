import React, { useEffect, useRef } from 'react';
import { View, Image, Animated, StyleSheet, Platform } from 'react-native';
import { Colors } from '../theme/colors';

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
          <Image source={require('../../assets/logo_a.png')} style={styles.logoImage} resizeMode="contain" />
        </Animated.View>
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
    marginBottom: 8,
  },
  logoImage: {
    width: Platform.OS === 'web' ? 340 : 260,
    height: Platform.OS === 'web' ? 140 : 105,
  },
});
