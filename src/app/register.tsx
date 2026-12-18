import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import { COLORS } from "../constants/colors";

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { width } = useWindowDimensions();
  const isDesktop = width >= 800;

  const clearMessages = () => {
    setErrorMessage("");
    setSuccessMessage("");
  };

  // OAuth buttons are UI entry points.
  // Provider authentication must be configured on the Laravel server.
  const handleSocialRegister = (provider: "Google" | "Facebook") => {
    Alert.alert(
      `${provider} sign-up not connected yet`,
      `The ${provider} sign-up button is ready in the interface, but provider authentication still needs to be configured on the Classora server.`
    );
  };

  const handleRegister = async () => {
    if (isLoading) return;

    clearMessages();

    const trimmedFirstName = firstName.trim();
    const trimmedMiddleName = middleName.trim();
    const trimmedLastName = lastName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (
      !trimmedFirstName ||
      !trimmedLastName ||
      !trimmedEmail ||
      !password ||
      !confirmPassword
    ) {
      setErrorMessage("Please complete all required fields.");
      return;
    }

    const nameRegex = /^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*$/u;

    if (!nameRegex.test(trimmedFirstName)) {
      setErrorMessage("Please enter a valid first name.");
      return;
    }

    if (trimmedMiddleName && !nameRegex.test(trimmedMiddleName)) {
      setErrorMessage("Please enter a valid middle name.");
      return;
    }

    if (!nameRegex.test(trimmedLastName)) {
      setErrorMessage("Please enter a valid last name.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Your passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      console.log("SENDING REGISTRATION REQUEST...");
      console.log("REGISTRATION API:", `${API_BASE_URL}/register`);

      const response = await fetch(`${API_BASE_URL}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          first_name: trimmedFirstName,
          middle_name: trimmedMiddleName || null,
          last_name: trimmedLastName,
          email: trimmedEmail,
          password,
          password_confirmation: confirmPassword,
        }),
      });

      console.log("REGISTRATION STATUS:", response.status);

      const responseText = await response.text();

      let data: any;

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(
          "The server returned an invalid response. Please try again."
        );
      }

      if (!response.ok) {
        let message =
          data.message || "Unable to create your account. Please try again.";

        if (data.errors) {
          const firstError = Object.values(data.errors)[0];

          if (Array.isArray(firstError) && firstError.length > 0) {
            message = String(firstError[0]);
          } else if (firstError) {
            message = String(firstError);
          }
        }

        setErrorMessage(message);
        return;
      }

      if (!data.token || !data.user) {
        throw new Error(
          "The server response is incomplete. Please contact support."
        );
      }

      setSuccessMessage(
        "Account created successfully! Redirecting to login..."
      );

      setTimeout(() => {
        router.replace("/login");
      }, 1500);
    } catch (error) {
      console.error("REGISTRATION ERROR:", error);

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not connect to the Classora server."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const renderInput = (
    label: string,
    value: string,
    onChangeText: (value: string) => void,
    placeholder: string,
    options?: {
      secureTextEntry?: boolean;
      keyboardType?: "default" | "email-address";
      autoCapitalize?: "none" | "words";
    }
  ) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={(text) => {
          onChangeText(text);
          clearMessages();
        }}
        placeholder={placeholder}
        placeholderTextColor={COLORS.secondaryText}
        secureTextEntry={options?.secureTextEntry}
        keyboardType={options?.keyboardType ?? "default"}
        autoCapitalize={options?.autoCapitalize ?? "words"}
        autoCorrect={false}
        editable={!isLoading}
      />
    </>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.page,
              isDesktop ? styles.desktopPage : styles.mobilePage,
            ]}
          >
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

            <View
              style={[
                styles.registerSection,
                isDesktop ? styles.desktopRegister : styles.mobileRegister,
              ]}
            >
              <View style={styles.registerCard}>
                <Text style={styles.cardTitle}>Create your account</Text>
                <Text style={styles.cardSubtitle}>
                  Join your classmates and start learning together.
                </Text>

                {renderInput(
                  "First Name",
                  firstName,
                  setFirstName,
                  "Enter your first name"
                )}

                {renderInput(
                  "Middle Name (Optional)",
                  middleName,
                  setMiddleName,
                  "Enter your middle name"
                )}

                {renderInput(
                  "Last Name",
                  lastName,
                  setLastName,
                  "Enter your last name"
                )}

                {renderInput(
                  "Email",
                  email,
                  setEmail,
                  "Enter your school email address",
                  {
                    keyboardType: "email-address",
                    autoCapitalize: "none",
                  }
                )}

                {renderInput(
                  "Password",
                  password,
                  setPassword,
                  "Create a password",
                  {
                    secureTextEntry: true,
                    autoCapitalize: "none",
                  }
                )}

                {renderInput(
                  "Confirm Password",
                  confirmPassword,
                  setConfirmPassword,
                  "Re-enter your password",
                  {
                    secureTextEntry: true,
                    autoCapitalize: "none",
                  }
                )}

                {errorMessage ? (
                  <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>⚠ {errorMessage}</Text>
                  </View>
                ) : null}

                {successMessage ? (
                  <View style={styles.successContainer}>
                    <Text style={styles.successText}>✓ {successMessage}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[
                    styles.createButton,
                    isLoading && styles.disabledButton,
                  ]}
                  onPress={handleRegister}
                  activeOpacity={0.8}
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Text style={styles.createButtonText}>
                      Create Account
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.googleButton}
                  onPress={() => handleSocialRegister("Google")}
                  activeOpacity={0.8}
                  disabled={isLoading}
                >
                  <Text style={styles.googleMark}>G</Text>
                  <Text style={styles.socialButtonText}>
                    Continue with Google
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.facebookButton}
                  onPress={() => handleSocialRegister("Facebook")}
                  activeOpacity={0.8}
                  disabled={isLoading}
                >
                  <Text style={styles.facebookMark}>f</Text>
                  <Text style={styles.facebookButtonText}>
                    Continue with Facebook
                  </Text>
                </TouchableOpacity>

                <View style={styles.orContainer}>
                  <View style={styles.orLine} />
                  <Text style={styles.orText}>OR</Text>
                  <View style={styles.orLine} />
                </View>

                <TouchableOpacity
                  style={styles.loginButton}
                  onPress={() => router.replace("/login")}
                  activeOpacity={0.8}
                  disabled={isLoading}
                >
                  <Text style={styles.loginButtonText}>Log in</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.footer}>© 2026 Classora</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  keyboard: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  desktopPage: {
    flexDirection: "row",
    gap: 60,
    paddingHorizontal: 30,
    paddingVertical: 35,
  },
  mobilePage: {
    flexDirection: "column",
    paddingHorizontal: 24,
    paddingVertical: 30,
  },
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
  registerSection: {
    alignItems: "center",
    justifyContent: "center",
  },
  desktopRegister: {
    width: 390,
  },
  mobileRegister: {
    width: "100%",
  },
  registerCard: {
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
  errorContainer: {
    backgroundColor: "#FFF1F1",
    borderWidth: 1,
    borderColor: "#F5C6C6",
    borderRadius: 9,
    padding: 11,
    marginBottom: 12,
  },
  errorText: {
    color: "#D93025",
    fontSize: 12,
    lineHeight: 18,
  },
  successContainer: {
    backgroundColor: "#ECFDF3",
    borderWidth: 1,
    borderColor: "#B7E4C7",
    borderRadius: 9,
    padding: 11,
    marginBottom: 12,
  },
  successText: {
    color: "#16803C",
    fontSize: 12,
    lineHeight: 18,
  },
  createButton: {
    height: 48,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  disabledButton: {
    opacity: 0.65,
  },
  createButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  googleButton: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#DADCE0",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    marginBottom: 10,
  },
  googleMark: {
    color: "#4285F4",
    fontSize: 19,
    fontWeight: "800",
    marginRight: 12,
  },
  facebookButton: {
    height: 46,
    borderRadius: 10,
    backgroundColor: "#1877F2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  facebookMark: {
    color: "#FFFFFF",
    fontSize: 23,
    fontWeight: "800",
    marginRight: 12,
  },
  socialButtonText: {
    color: "#202124",
    fontSize: 14,
    fontWeight: "700",
  },
  facebookButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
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
  loginButton: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  loginButtonText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  footer: {
    fontSize: 12,
    color: COLORS.secondaryText,
    marginTop: 22,
  },
});
