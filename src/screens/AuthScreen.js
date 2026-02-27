import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { supabase } from '../services/supabaseClient';

export default function AuthScreen() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLogin = mode === 'login';

  const clearFields = () => {
    setPassword('');
    if (!isLogin) {
      setCompanyName('');
      setContactName('');
    }
  };

  const handleAuth = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      Alert.alert('Eksik bilgi', 'Email ve sifre zorunludur.');
      return;
    }

    if (!isLogin && !companyName.trim()) {
      Alert.alert('Eksik bilgi', 'Kayitta firma adi zorunludur.');
      return;
    }

    setIsSubmitting(true);

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password
      });

      setIsSubmitting(false);

      if (error) {
        Alert.alert('Giris basarisiz', error.message);
        return;
      }

      clearFields();
      return;
    }

    const { error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          company_name: companyName.trim(),
          contact_name: contactName.trim()
        }
      }
    });

    setIsSubmitting(false);

    if (error) {
      Alert.alert('Kayit basarisiz', error.message);
      return;
    }

    Alert.alert(
      'Kayit olustu',
      'Email dogrulama aciksa gelen link ile onay verip giris yapabilirsin.'
    );
    clearFields();
    setMode('login');
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Influencer Marketing Hub</Text>
      <Text style={styles.subtitle}>
        Firmalar icin influencer ulasma ve kampanya yonetim paneli.
      </Text>

      <View style={styles.switchRow}>
        <Pressable
          onPress={() => setMode('login')}
          style={[styles.switchButton, isLogin && styles.switchButtonActive]}
        >
          <Text style={[styles.switchText, isLogin && styles.switchTextActive]}>Login</Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('register')}
          style={[styles.switchButton, !isLogin && styles.switchButtonActive]}
        >
          <Text style={[styles.switchText, !isLogin && styles.switchTextActive]}>
            Register
          </Text>
        </Pressable>
      </View>

      <View style={styles.form}>
        {!isLogin ? (
          <>
            <TextInput
              value={companyName}
              onChangeText={setCompanyName}
              style={styles.input}
              placeholder="Firma adi"
              autoCapitalize="words"
            />
            <TextInput
              value={contactName}
              onChangeText={setContactName}
              style={styles.input}
              placeholder="Yetkili ad soyad (opsiyonel)"
              autoCapitalize="words"
            />
          </>
        ) : null}

        <TextInput
          value={email}
          onChangeText={setEmail}
          style={styles.input}
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          placeholder="Sifre"
          secureTextEntry
          autoCapitalize="none"
        />

        <Pressable
          onPress={handleAuth}
          style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.submitText}>{isLogin ? 'Giris Yap' : 'Kayit Ol'}</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#17243a',
    textAlign: 'center'
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 28,
    color: '#4d5d79',
    textAlign: 'center',
    fontSize: 15
  },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: '#e9edf5',
    borderRadius: 12,
    padding: 4,
    marginBottom: 18
  },
  switchButton: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10
  },
  switchButtonActive: {
    backgroundColor: '#17243a'
  },
  switchText: {
    textAlign: 'center',
    color: '#5f6f88',
    fontWeight: '600'
  },
  switchTextActive: {
    color: '#ffffff'
  },
  form: {
    gap: 10
  },
  input: {
    borderWidth: 1,
    borderColor: '#d3dce8',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#ffffff'
  },
  submitButton: {
    marginTop: 8,
    backgroundColor: '#0f62fe',
    borderRadius: 10,
    paddingVertical: 14
  },
  submitButtonDisabled: {
    opacity: 0.7
  },
  submitText: {
    color: '#ffffff',
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 16
  }
});
