import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';

export default function SplashScreen() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (user) {
        router.replace('/(main)/home');
      } else {
        router.replace('/(auth)/login');
      }
    }
  }, [user, isLoading]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0a0a0f', '#1a1a2e', '#0a0a0f']}
        style={styles.gradient}
      >
        <View style={styles.logoContainer}>
          <View style={styles.fiberIcon}>
            <View style={styles.fiberLine1} />
            <View style={styles.fiberLine2} />
            <View style={styles.fiberLine3} />
          </View>
          <Text style={styles.title}>Fiber Racce</Text>
          <Text style={styles.subtitle}>OFC Link Marking System</Text>
        </View>
        <ActivityIndicator size="large" color="#00ff88" style={styles.loader} />
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
  gradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
  },
  fiberIcon: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  fiberLine1: {
    position: 'absolute',
    width: 60,
    height: 4,
    backgroundColor: '#00ff88',
    borderRadius: 2,
    transform: [{ rotate: '-30deg' }],
  },
  fiberLine2: {
    position: 'absolute',
    width: 60,
    height: 4,
    backgroundColor: '#00ccff',
    borderRadius: 2,
  },
  fiberLine3: {
    position: 'absolute',
    width: 60,
    height: 4,
    backgroundColor: '#ff6600',
    borderRadius: 2,
    transform: [{ rotate: '30deg' }],
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#888',
  },
  loader: {
    marginTop: 40,
  },
});
