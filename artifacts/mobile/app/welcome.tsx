import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AntDesign } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

// ─── Prescription snippets ────────────────────────────────────────────────────

const SNIPPETS = [
  'Tab. Furosemide\n40mg · Oral · OD',
  'Tab. Metformin\n500mg · PO · BD',
  'Tab. Atenolol\n50mg · Oral · OD',
  'Inj. Morphine\n10mg · SC · 4hrly PRN',
  'Inh. Salbutamol\n2.5mg · Neb · PRN',
  'Cap. Omeprazole\n20mg · PO · BD',
  'Tab. Warfarin\n5mg · Oral · OD',
  'Tab. Amlodipine\n5mg · PO · OD',
  'Tab. Prednisolone\n40mg · PO · OD',
  'Inj. Vancomycin\n1g · IV · BD',
];

type FloatingItemDef = {
  text: string;
  top: string;
  left?: string;
  right?: string;
  rotate: string;
  delay: number;
};

const FLOATING_ITEMS: FloatingItemDef[] = [
  { text: SNIPPETS[0], top: '4%',  left:  '-12%', rotate: '-13deg', delay: 0 },
  { text: SNIPPETS[1], top: '11%', right: '-14%', rotate: '16deg',  delay: 900 },
  { text: SNIPPETS[2], top: '28%', left:  '-8%',  rotate: '-7deg',  delay: 1800 },
  { text: SNIPPETS[3], top: '41%', right: '-10%', rotate: '12deg',  delay: 400 },
  { text: SNIPPETS[4], top: '57%', left:  '-18%', rotate: '-17deg', delay: 1300 },
  { text: SNIPPETS[5], top: '66%', right: '-4%',  rotate: '9deg',   delay: 2200 },
  { text: SNIPPETS[6], top: '76%', left:  '2%',   rotate: '-4deg',  delay: 600 },
  { text: SNIPPETS[7], top: '85%', right: '-16%', rotate: '14deg',  delay: 1700 },
  { text: SNIPPETS[8], top: '21%', left:  '6%',   rotate: '5deg',   delay: 2600 },
  { text: SNIPPETS[9], top: '50%', right: '3%',   rotate: '-9deg',  delay: 1100 },
];

// ─── Floating prescription component ─────────────────────────────────────────

function FloatingText({ item }: { item: FloatingItemDef }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const [display, setDisplay] = useState('');
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let timeout: ReturnType<typeof setTimeout>;
    let interval: ReturnType<typeof setInterval>;
    let currentAnim: Animated.CompositeAnimation | null = null;

    const cycle = () => {
      if (!mountedRef.current) return;
      setDisplay('');
      currentAnim = Animated.timing(opacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: false,
      });
      currentAnim.start(({ finished }) => {
        if (!mountedRef.current || !finished) return;
        currentAnim = null;
        let i = 0;
        interval = setInterval(() => {
          if (!mountedRef.current) {
            clearInterval(interval);
            return;
          }
          i += 1;
          setDisplay(item.text.slice(0, i));
          if (i >= item.text.length) {
            clearInterval(interval);
            timeout = setTimeout(() => {
              if (!mountedRef.current) return;
              currentAnim = Animated.timing(opacity, {
                toValue: 0,
                duration: 700,
                useNativeDriver: false,
              });
              currentAnim.start(({ finished: f }) => {
                if (!mountedRef.current || !f) return;
                currentAnim = null;
                timeout = setTimeout(cycle, 400 + Math.random() * 1200);
              });
            }, 2000 + Math.random() * 1000);
          }
        }, 55);
      });
    };

    timeout = setTimeout(cycle, item.delay);

    return () => {
      mountedRef.current = false;
      clearTimeout(timeout);
      clearInterval(interval);
      if (currentAnim) currentAnim.stop();
      opacity.stopAnimation();
    };
  }, []);

  const posStyle: ViewStyle = {
    position: 'absolute',
    top: item.top as `${number}%`,
    transform: [{ rotate: item.rotate }],
    ...(item.left !== undefined ? { left: item.left as `${number}%` } : {}),
    ...(item.right !== undefined ? { right: item.right as `${number}%` } : {}),
  };

  return (
    <Animated.View style={[posStyle, { opacity }]}>
      <Text style={styles.floatText}>{display}</Text>
    </Animated.View>
  );
}

// ─── Welcome screen ───────────────────────────────────────────────────────────

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { isLoaded, isSignedIn, signIn } = useAuth();
  const [loading, setLoading] = useState(false);

  // Symmetric guard: if already signed in, go directly to tabs
  if (isLoaded && isSignedIn) {
    return <Redirect href="/(tabs)" />;
  }

  const handleGoogleSignIn = async () => {
    if (loading) return;
    setLoading(true);
    try {
      // Simulate sign-in handshake; swap this for real Google OAuth when needed
      await new Promise<void>((r) => setTimeout(r, 900));
      await signIn({ name: 'Medical Student', email: 'student@med.edu' });
      router.replace('/(tabs)');
    } finally {
      setLoading(false);
    }
  };

  const topInset = Platform.OS === 'web' ? 0 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <View style={styles.root}>
      {/* Floating prescription background — style-based pointerEvents (no deprecated prop) */}
      <View style={[StyleSheet.absoluteFill, styles.floatContainer]}>
        {FLOATING_ITEMS.map((item, i) => (
          <FloatingText key={i} item={item} />
        ))}
      </View>

      {/* Semi-opaque overlay to keep center content readable */}
      <View style={[StyleSheet.absoluteFill, styles.overlay]} />

      {/* Center content */}
      <View
        style={[
          styles.center,
          { paddingTop: topInset + 40, paddingBottom: bottomInset + 40 },
        ]}
      >
        {/* Logo mark */}
        <View style={styles.logoMark}>
          <Text style={styles.logoRx}>Rx</Text>
        </View>

        <View style={styles.headingBlock}>
          <Text style={styles.appName}>CORPUS MEDICUS</Text>
          <Text style={styles.headline}>Welcome back,{'\n'}Doctor.</Text>
          <Text style={styles.tagline}>
            Prescription practice built for{'\n'}active recall.
          </Text>
        </View>

        {/* Google Sign-In button */}
        <Pressable
          style={({ pressed }) => [
            styles.googleBtn,
            { opacity: pressed || loading ? 0.75 : 1 },
          ]}
          onPress={handleGoogleSignIn}
          disabled={loading}
        >
          <AntDesign name="google" size={18} color="#EA4335" />
          <Text style={styles.googleBtnText}>
            {loading ? 'Signing in…' : 'Continue with Google'}
          </Text>
        </Pressable>

        <Text style={styles.legal}>
          By continuing you agree to our Terms of Use and Privacy Policy.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0c0c0c',
  },
  floatContainer: {
    // Use style-based pointerEvents (avoids deprecated props.pointerEvents warning)
    pointerEvents: 'none',
  },
  overlay: {
    backgroundColor: 'rgba(12, 12, 12, 0.72)',
    pointerEvents: 'none',
  },
  floatText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    color: 'rgba(240, 237, 232, 0.9)',
    lineHeight: 20,
    letterSpacing: 0.2,
  },
  center: {
    flex: 1,
    paddingHorizontal: 32,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 24,
  },
  logoMark: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: '#8b5cf6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  logoRx: {
    fontFamily: 'Inter_700Bold',
    fontSize: 28,
    color: '#ffffff',
    letterSpacing: -1,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 8,
  },
  appName: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    letterSpacing: 2.5,
    color: '#737373',
  },
  headline: {
    fontFamily: 'Inter_700Bold',
    fontSize: 36,
    color: '#f0ede8',
    textAlign: 'center',
    letterSpacing: -1,
    lineHeight: 44,
  },
  tagline: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    color: '#737373',
    textAlign: 'center',
    lineHeight: 20,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 28,
    alignSelf: 'stretch',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  googleBtnText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    color: '#111111',
    letterSpacing: 0.2,
  },
  legal: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    color: '#4a4a4a',
    textAlign: 'center',
    lineHeight: 16,
  },
});
