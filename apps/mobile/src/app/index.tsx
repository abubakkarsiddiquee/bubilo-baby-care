
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.brand}>Bubilo</Text>

        <Text style={styles.subtitle}>
          Baby care, organized around your family.
        </Text>

        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>
            No baby profiles yet
          </Text>

          <Text style={styles.emptyDescription}>
            Your baby profiles and daily care activities
            will appear here.
          </Text>
        </View>

        <Text style={styles.footer}>
          Every little moment matters.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  brand: {
    fontSize: 28,
    fontWeight: '700',
    color: '#172554',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748B',
    marginTop: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 8,
  },
  emptyDescription: {
    fontSize: 14,
    lineHeight: 22,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 280,
  },
  footer: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    paddingBottom: 20,
  },
});
