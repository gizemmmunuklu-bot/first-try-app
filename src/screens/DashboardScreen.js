import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function DashboardScreen({ session, onSignOut }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Hos geldin</Text>
      <Text style={styles.subtitle}>Giris yapilan hesap: {session.user.email}</Text>
      <Text style={styles.body}>
        Bir sonraki adimda influencer listesi, filtreleme ve kampanya olusturma ekranlarini
        ekleyebiliriz.
      </Text>

      <Pressable style={styles.button} onPress={onSignOut}>
        <Text style={styles.buttonText}>Cikis Yap</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#17243a',
    marginBottom: 6
  },
  subtitle: {
    fontSize: 15,
    color: '#4d5d79',
    marginBottom: 14
  },
  body: {
    fontSize: 16,
    color: '#31425f',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30
  },
  button: {
    backgroundColor: '#17243a',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '600'
  }
});
