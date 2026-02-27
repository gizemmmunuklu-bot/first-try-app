import { StyleSheet, Text, View } from 'react-native';

export default function HomeScreen() {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.title}>Expo Base Hazir</Text>
      <Text style={styles.subtitle}>
        Uygulama fikrini paylastiginda bu yapiyi ozellestirecegiz.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
    color: '#17243a'
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#4d5d79',
    lineHeight: 22
  }
});
