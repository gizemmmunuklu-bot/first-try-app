import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { supabase } from '../services/supabaseClient';

const AUTH_BACKGROUND = require('../../assets/reklammatch-auth-bg.png');

export default function AuthScreen() {
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLogin = mode === 'login';

  const clearFields = () => {
    setFullName('');
    setPhone('');
    setPassword('');
  };

  const handleAuth = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      Alert.alert('Eksik bilgi', 'Email ve sifre zorunludur.');
      return;
    }

    const normalizedPhone = phone.replace(/[^0-9+]/g, '');

    if (!isLogin) {
      if (!fullName.trim()) {
        Alert.alert('Eksik bilgi', 'Kayit icin ad soyad zorunludur.');
        return;
      }
      if (!normalizedPhone.trim()) {
        Alert.alert('Eksik bilgi', 'Kayit icin telefon numarasi zorunludur.');
        return;
      }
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
          contact_name: fullName.trim(),
          phone_number: normalizedPhone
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
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.select({ ios: 'padding', android: 'height' })}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <ImageBackground source={AUTH_BACKGROUND} style={styles.background} resizeMode="cover">
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <View style={styles.formPanel}>
              <View style={styles.switchRow}>
                <Pressable
                  onPress={() => setMode('login')}
                  style={[styles.switchButton, isLogin && styles.switchButtonActive]}
                >
                  <Text style={[styles.switchText, isLogin && styles.switchTextActive]}>
                    Login
                  </Text>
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
                      value={fullName}
                      onChangeText={setFullName}
                      style={styles.input}
                      placeholder="Ad Soyad"
                      autoCapitalize="words"
                    />
                    <TextInput
                      value={phone}
                      onChangeText={setPhone}
                      style={styles.input}
                      placeholder="Telefon Numarasi"
                      keyboardType="phone-pad"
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
                    <ActivityIndicator color="#f8fdf7" />
                  ) : (
                    <Text style={styles.submitText}>{isLogin ? 'Giris Yap' : 'Kayit Ol'}</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </ImageBackground>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  background: {
    flex: 1
  },
  scroll: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 22,
    paddingBottom: 140
  },
  formPanel: {
    backgroundColor: 'rgba(248, 253, 247, 0.95)',
    borderWidth: 1,
    borderColor: '#d0dfd3',
    borderRadius: 16,
    padding: 12
  },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: '#e6f0e4',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12
  },
  switchButton: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10
  },
  switchButtonActive: {
    backgroundColor: '#1f3a2f'
  },
  switchText: {
    textAlign: 'center',
    color: '#6a8072',
    fontWeight: '600'
  },
  switchTextActive: {
    color: '#f8fdf7'
  },
  form: {
    gap: 10
  },
  input: {
    borderWidth: 1,
    borderColor: '#d0dfd3',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#f8fdf7'
  },
  submitButton: {
    marginTop: 8,
    backgroundColor: '#2fa866',
    borderRadius: 10,
    paddingVertical: 14
  },
  submitButtonDisabled: {
    opacity: 0.7
  },
  submitText: {
    color: '#f8fdf7',
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 16
  }
});
