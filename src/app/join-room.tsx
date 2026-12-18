import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "http://127.0.0.1:8000/api";

export default function JoinRoomScreen() {
  const [classCode, setClassCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  const { width } = useWindowDimensions();
  const isDesktop = width >= 800;

  const handleJoinClass = async () => {
    const code = classCode.trim().toUpperCase();

    if (!code) {
      Alert.alert("Missing information", "Please enter a class code.");
      return;
    }

    const codePattern = /^[A-Z0-9]{5,8}$/;

    if (!codePattern.test(code)) {
      Alert.alert(
        "Invalid class code",
        "Please enter a valid class code with 5–8 letters or numbers."
      );
      return;
    }

    try {
      setIsJoining(true);

      const token = await AsyncStorage.getItem("auth_token");

      if (!token) {
        Alert.alert(
          "Session expired",
          "Please log in again before joining a classroom."
        );
        router.replace("/login");
        return;
      }

      const response = await fetch(`${API_URL}/classrooms/join`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          class_code: code,
        }),
      });

      const data = await response.json();

      console.log("JOIN STATUS:", response.status);
      console.log("JOIN RESPONSE:", data);

      if (!response.ok) {
        throw new Error(data.message || "Unable to join classroom.");
      }

      const classroomId = data.classroom?.id;

      if (!classroomId) {
        throw new Error("The server did not return the classroom ID.");
      }

      // Navigate directly to the joined classroom.
      router.replace(`/classroom/${classroomId}` as any);

    } catch (error) {
      console.error("JOIN CLASS ERROR:", error);

      Alert.alert(
        "Unable to join classroom",
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            isDesktop && styles.desktopScrollContent,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Text style={styles.logoText}>C</Text>
              </View>

              <Text style={styles.title}>Join a Class</Text>

              <Text style={styles.subtitle}>
                Enter a valid Classora class code to join an existing
                classroom.
              </Text>
            </View>

            <View style={styles.form}>
              <Text style={styles.label}>Class Code</Text>

              <TextInput
                style={styles.input}
                placeholder="Enter your class code"
                placeholderTextColor="#9CA3AF"
                value={classCode}
                onChangeText={(text) => setClassCode(text.toUpperCase())}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={8}
                editable={!isJoining}
              />

              <Text style={styles.helperText}>
                Enter the code exactly as provided. Class codes contain
                5–8 letters or numbers.
              </Text>

              <TouchableOpacity
                style={[
                  styles.joinButton,
                  isJoining && styles.joinButtonDisabled,
                ]}
                onPress={handleJoinClass}
                activeOpacity={0.8}
                disabled={isJoining}
              >
                {isJoining ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.joinButtonText}>Join Class</Text>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoTitle}>About Class Codes</Text>

              <Text style={styles.infoText}>
                • Class codes are generated automatically when a class is created.
              </Text>

              <Text style={styles.infoText}>
                • Enter the class code exactly as provided.
              </Text>

              <Text style={styles.infoText}>
                • Class codes contain 5–8 letters and numbers.
              </Text>

              <Text style={styles.infoText}>
                • Spaces and special symbols are not allowed.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}
              disabled={isJoining}
            >
              <Text style={styles.backText}>Back to Dashboard</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.footer}>© 2026 Classora</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7FB",
  },
  keyboard: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  desktopScrollContent: {
    paddingVertical: 40,
  },
  card: {
    width: "100%",
    maxWidth: 480,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 32,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  header: {
    alignItems: "center",
    marginBottom: 28,
  },
  logoCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#6C4AB6",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  logoText: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "700",
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    color: "#202124",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 360,
  },
  form: {
    width: "100%",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    width: "100%",
    height: 48,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 9,
    paddingHorizontal: 14,
    fontSize: 15,
    color: "#202124",
    backgroundColor: "#FFFFFF",
  },
  helperText: {
    fontSize: 12,
    color: "#6B7280",
    lineHeight: 18,
    marginTop: 8,
    marginBottom: 22,
  },
  joinButton: {
    height: 48,
    borderRadius: 9,
    backgroundColor: "#6C4AB6",
    alignItems: "center",
    justifyContent: "center",
  },
  joinButtonDisabled: {
    opacity: 0.6,
  },
  joinButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  infoBox: {
    marginTop: 26,
    padding: 18,
    borderRadius: 10,
    backgroundColor: "#F5F3FA",
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 10,
  },
  infoText: {
    fontSize: 13,
    color: "#6B7280",
    lineHeight: 20,
    marginBottom: 5,
  },
  backButton: {
    alignItems: "center",
    marginTop: 22,
  },
  backText: {
    fontSize: 14,
    color: "#6C4AB6",
    fontWeight: "600",
  },
  footer: {
    fontSize: 10,
    color: "#9CA3AF",
    marginTop: 18,
  },
});
