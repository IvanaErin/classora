import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import { COLORS } from "../constants/colors";

// Local development uses localhost.
// Vercel will use the Railway URL through EXPO_PUBLIC_API_URL.
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { width } = useWindowDimensions();
  const isDesktop = width >= 800;

  // =========================
  // LOGIN
  // =========================

  const handleLogin = async () => {
    if (isLoading) return;

    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage("Please enter your email and password.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    try {
      setIsLoading(true);

      const response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      console.log("LOGIN STATUS:", response.status);
      console.log("LOGIN RESPONSE:", data);

      if (!response.ok) {
        if (response.status === 401) {
          setErrorMessage("Wrong email or password. Please try again.");
        } else {
          setErrorMessage(
            data.message || "Unable to log in. Please try again."
          );
        }
        return;
      }

      // Supports both { token, user } and { data: { token, user } }.
      const authData = data.data ?? data;
      const token = authData.token;
      const user = authData.user;

      if (!token || !user) {
        setErrorMessage(
          "Login response is incomplete. Please contact support."
        );
        return;
      }

      await AsyncStorage.setItem("auth_token", String(token));
      await AsyncStorage.setItem("user", JSON.stringify(user));

      // Find classrooms this account has already joined or created.
      try {
        const classroomsResponse = await fetch(
          `${API_BASE_URL}/classrooms`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const classroomsData = await classroomsResponse.json();

        console.log("CLASSROOMS STATUS:", classroomsResponse.status);
        console.log("CLASSROOMS RESPONSE:", classroomsData);

        if (classroomsResponse.ok) {
          const classrooms =
            classroomsData.data?.data ??
            classroomsData.data?.classrooms ??
            classroomsData.classrooms ??
            classroomsData.data ??
            [];

          if (Array.isArray(classrooms) && classrooms.length > 0) {
            const firstClassroom = classrooms[0];

            const classroomId =
              firstClassroom.id ??
              firstClassroom.classroom_id ??
              firstClassroom.classroom?.id;

            if (classroomId !== undefined && classroomId !== null) {
              router.replace(`/classroom/${classroomId}`);
              return;
            }
          }
        } else {
          console.warn("Classroom lookup failed:", classroomsData);
        }
      } catch (classroomError) {
        console.error("CLASSROOM LOOKUP ERROR:", classroomError);
      }

      // No classroom found (or the lookup was unavailable).
      router.replace("/dashboard");
    } catch (error) {
      console.error("LOGIN ERROR:", error);

      setErrorMessage(
        "Unable to connect to the Classora server. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  // =========================
  // CLEAR ERROR WHEN TYPING
  // =========================

  const handleEmailChange = (text: string) => {
    setEmail(text);
    setErrorMessage("");
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    setErrorMessage("");
  };

  // =========================
  // UI
  // =========================

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View
          style={[
            styles.page,
            isDesktop ? styles.desktopPage : styles.mobilePage,
          ]}
        >
          {/* LEFT SIDE */}

          <View
            style={[
              styles.brandSection,
              isDesktop ? styles.desktopBrand : styles.mobileBrand,
            ]}
          >
            <View style={styles.brandContent}>
              <View style={styles.logoCircle}>
                <Text style={styles.logoText}>C</Text>
              </View>

              <Text style={styles.brandName}>Classora</Text>

              <Text style={styles.brandSubtitle}>
                Learn together. Study smarter.
              </Text>

              <View style={styles.imageContainer}>
                <Image
                  source={require("../../assets/images/img.png")}
                  style={styles.classoraImage}
                  resizeMode="contain"
                />
              </View>
            </View>
          </View>

          {/* RIGHT SIDE */}

          <View
            style={[
              styles.loginSection,
              isDesktop ? styles.desktopLogin : styles.mobileLogin,
            ]}
          >
            <View style={styles.loginCard}>
              <Text style={styles.cardTitle}>Welcome back</Text>

              <Text style={styles.cardSubtitle}>
                Log in to continue to your classes.
              </Text>

              {/* EMAIL */}

              <Text style={styles.label}>Email</Text>

              <TextInput
                style={[
                  styles.input,
                  errorMessage && styles.inputError,
                ]}
                placeholder="Enter your email"
                placeholderTextColor={COLORS.secondaryText}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={handleEmailChange}
                editable={!isLoading}
              />

              {/* PASSWORD */}

              <Text style={styles.label}>Password</Text>

              <TextInput
                style={[
                  styles.input,
                  errorMessage && styles.inputError,
                ]}
                placeholder="Enter your password"
                placeholderTextColor={COLORS.secondaryText}
                secureTextEntry
                value={password}
                onChangeText={handlePasswordChange}
                editable={!isLoading}
                onSubmitEditing={handleLogin}
                returnKeyType="go"
              />

              {/* ERROR MESSAGE */}

              {errorMessage ? (
                <View style={styles.errorContainer}>
                  <Text style={styles.errorIcon}>!</Text>

                  <Text style={styles.errorMessage}>
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* FORGOT PASSWORD */}

              <TouchableOpacity
                style={styles.forgotButton}
                disabled={isLoading}
                onPress={() =>
                  Alert.alert(
                    "Forgot Password",
                    "Password recovery will be connected to the backend later."
                  )
                }
              >
                <Text style={styles.forgotText}>
                  Forgot password?
                </Text>
              </TouchableOpacity>

              {/* LOGIN BUTTON */}

              <TouchableOpacity
                style={[
                  styles.loginButton,
                  isLoading && styles.loginButtonDisabled,
                ]}
                onPress={handleLogin}
                activeOpacity={0.8}
                disabled={isLoading}
              >
                {isLoading ? (
                  <View style={styles.loadingContent}>
                    <ActivityIndicator
                      color={COLORS.white}
                      size="small"
                    />

                    <Text style={styles.loginButtonText}>
                      Logging in...
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.loginButtonText}>
                    Log In
                  </Text>
                )}
              </TouchableOpacity>

              {/* OR */}

              <View style={styles.orContainer}>
                <View style={styles.orLine} />

                <Text style={styles.orText}>OR</Text>

                <View style={styles.orLine} />
              </View>

              {/* CREATE ACCOUNT */}

              <TouchableOpacity
                style={styles.createButton}
                onPress={() => router.push("/register")}
                activeOpacity={0.8}
                disabled={isLoading}
              >
                <Text style={styles.createButtonText}>
                  Create new account
                </Text>
              </TouchableOpacity>
            </View>

            {/* FOOTER */}

            <Text style={styles.footer}>© 2026 Classora</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// =========================
// STYLES
// =========================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  keyboard: {
    flex: 1,
  },

  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  // DESKTOP

  desktopPage: {
    flexDirection: "row",
    gap: 60,
  },

  // MOBILE

  mobilePage: {
    flexDirection: "column",
    paddingHorizontal: 24,
    paddingVertical: 30,
  },

  // LEFT SIDE

  brandSection: {
    alignItems: "center",
    justifyContent: "center",
  },

  desktopBrand: {
    width: 460,
  },

  mobileBrand: {
    width: "100%",
    marginBottom: 25,
  },

  brandContent: {
    width: "100%",
    alignItems: "center",
  },

  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  logoText: {
    color: COLORS.white,
    fontSize: 32,
    fontWeight: "800",
  },

  brandName: {
    fontSize: 32,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
  },

  brandSubtitle: {
    fontSize: 15,
    color: COLORS.secondaryText,
    textAlign: "center",
    marginTop: 6,
  },

  imageContainer: {
    width: "100%",
    height: 260,
    marginTop: 30,
    alignItems: "center",
    justifyContent: "center",
  },

  classoraImage: {
    width: "100%",
    height: "100%",
  },

  // RIGHT SIDE

  loginSection: {
    alignItems: "center",
    justifyContent: "center",
  },

  desktopLogin: {
    width: 390,
  },

  mobileLogin: {
    width: "100%",
  },

  // LOGIN CARD

  loginCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E8E5EF",
    borderRadius: 18,
    padding: 26,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.08,
    shadowRadius: 15,

    elevation: 4,
  },

  cardTitle: {
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
  },

  cardSubtitle: {
    fontSize: 13,
    color: COLORS.secondaryText,
    textAlign: "center",
    marginTop: 7,
    marginBottom: 25,
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 7,
  },

  input: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 16,
  },

  inputError: {
    borderColor: "#E53935",
  },

  // ERROR MESSAGE

  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF1F0",
    borderWidth: 1,
    borderColor: "#FFD6D2",
    borderRadius: 9,
    padding: 11,
    marginTop: -5,
    marginBottom: 16,
  },

  errorIcon: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: "#E53935",
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
    overflow: "hidden",
    marginRight: 9,
  },

  errorMessage: {
    flex: 1,
    color: "#D32F2F",
    fontSize: 12,
    fontWeight: "600",
  },

  // FORGOT PASSWORD

  forgotButton: {
    alignSelf: "flex-end",
    marginTop: -5,
    marginBottom: 20,
  },

  forgotText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "600",
  },

  // LOGIN BUTTON

  loginButton: {
    height: 48,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  loginButtonDisabled: {
    opacity: 0.7,
  },

  loginButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },

  loadingContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  // OR

  orContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
  },

  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E8E5EF",
  },

  orText: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginHorizontal: 10,
    fontWeight: "600",
  },

  // CREATE ACCOUNT

  createButton: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  createButtonText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "800",
  },

  // FOOTER

  footer: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginTop: 22,
  },
});
