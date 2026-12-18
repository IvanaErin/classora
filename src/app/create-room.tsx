
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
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

const COLORS = {
  purple: "#6C4AB6",
  text: "#202124",
  gray: "#6B7280",
  border: "#E5E7EB",
  white: "#FFFFFF",
};

const API_URL =
  process.env.EXPO_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

export default function CreateRoomScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 800;

  const [noticeVisible, setNoticeVisible] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [className, setClassName] = useState("");
  const [subject, setSubject] = useState("");
  const [section, setSection] = useState("");
  const [level, setLevel] = useState("");
  const [description, setDescription] = useState("");

  const [errorVisible, setErrorVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const showError = (message: string) => {
    setErrorMessage(message);
    setErrorVisible(true);
  };

  const continueToForm = () => {
    if (!agreed) return;
    setNoticeVisible(false);
  };

  const handleCreateClass = async () => {
    if (isCreating) return;

    if (!className.trim()) {
      Alert.alert("Missing information", "Please enter the class name.");
      return;
    }

    if (!subject.trim()) {
      Alert.alert("Missing information", "Please enter the subject.");
      return;
    }

    if (!section.trim()) {
      Alert.alert("Missing information", "Please enter the section.");
      return;
    }

    if (!level.trim()) {
      Alert.alert("Missing information", "Please enter your level.");
      return;
    }

    setIsCreating(true);

    try {
      const token = await AsyncStorage.getItem("auth_token");

      if (!token) {
        showError("Please log in before creating a class.");
        return;
      }

      const response = await fetch(`${API_URL}/classrooms`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          class_name: className.trim(),
          subject: subject.trim(),
          section: section.trim(),
          level: level.trim(),
          description: description.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errors = data.errors as
          | Record<string, string[]>
          | undefined;

        const message = errors
          ? Object.values(errors).flat().join("\n")
          : data.message || "Unable to create the class.";

        showError(String(message));
        return;
      }

      const classroom = data.classroom;
      const classroomId = classroom?.id;
      const classCode = classroom?.class_code;

      if (classroomId == null || !classCode) {
        showError(
          "The server did not return the classroom ID or class code. Please check the saved classroom record."
        );
        return;
      }

      // Save the new room's details for use on the classroom screen.
      await AsyncStorage.setItem(
        "last_created_classroom",
        JSON.stringify({
          id: classroomId,
          class_name: classroom.class_name ?? className.trim(),
          class_code: classCode,
          subject: classroom.subject ?? subject.trim(),
          section: classroom.section ?? section.trim(),
          level: classroom.level ?? level.trim(),
          description: classroom.description ?? description.trim(),
        })
      );

      // Automatically open the newly created classroom.
      router.replace(`/classroom/${classroomId}` as any);
      
    } catch (error) {
      console.error("CREATE CLASS ERROR:", error);

      showError(
        "Unable to connect to the Classora server. Make sure Laravel is running and try again."
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleLogin = () => {
    setErrorVisible(false);
    router.replace("/login");
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.page, isDesktop && styles.desktopPage]}>
            {/* HEADER */}
            <View style={styles.header}>
              <TouchableOpacity
                onPress={() => router.back()}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Text style={styles.backButton}>‹</Text>
              </TouchableOpacity>

              <Text style={styles.headerTitle}>Create a Class</Text>

              <View style={styles.headerSpacer} />
            </View>

            {/* FORM CARD */}
            <View
              style={[
                styles.formCard,
                isDesktop && styles.desktopFormCard,
              ]}
            >
              <Text style={styles.formTitle}>Class Information</Text>

              <Text style={styles.formSubtitle}>
                Enter the details for your Classora classroom.
              </Text>

              <Text style={styles.label}>
                Class Name <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Enter class name"
                placeholderTextColor={COLORS.gray}
                value={className}
                onChangeText={setClassName}
                editable={!isCreating}
              />

              <Text style={styles.label}>
                Subject <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Enter subject"
                placeholderTextColor={COLORS.gray}
                value={subject}
                onChangeText={setSubject}
                editable={!isCreating}
              />

              <Text style={styles.label}>
                Section <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Enter section"
                placeholderTextColor={COLORS.gray}
                value={section}
                onChangeText={setSection}
                editable={!isCreating}
              />

              <Text style={styles.label}>
                Level <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 3rd Year"
                placeholderTextColor={COLORS.gray}
                value={level}
                onChangeText={setLevel}
                editable={!isCreating}
              />

              <Text style={styles.label}>
                Description <Text style={styles.optional}>(Optional)</Text>
              </Text>
              <TextInput
                style={[styles.input, styles.descriptionInput]}
                placeholder="Add a short description about this class"
                placeholderTextColor={COLORS.gray}
                value={description}
                onChangeText={setDescription}
                multiline
                textAlignVertical="top"
                editable={!isCreating}
              />

              <TouchableOpacity
                style={[
                  styles.createButton,
                  isCreating && styles.disabledButton,
                ]}
                onPress={handleCreateClass}
                activeOpacity={0.8}
                disabled={isCreating}
                accessibilityRole="button"
              >
                <Text style={styles.createButtonText}>
                  {isCreating ? "Creating Class..." : "Create Class"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* NOTICE MODAL */}
      <Modal
        visible={noticeVisible}
        transparent
        animationType="fade"
        onRequestClose={() => router.back()}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.noticeCard,
              !isDesktop && styles.mobileNoticeCard,
            ]}
          >
            <Text style={styles.noticeTitle}>
              Creating a class in Classora?
            </Text>

            <Text style={styles.noticeText}>
              Classora lets you create a virtual classroom where you can
              organize learning materials, connect with classmates, and use
              Classora AI for learning assistance.
            </Text>

            <Text style={styles.noticeText}>
              By creating a class, you agree that the information you provide
              will be used to set up and manage your Classora classroom.
            </Text>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => setAgreed((previous) => !previous)}
              activeOpacity={0.7}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreed }}
            >
              <View
                style={[
                  styles.checkbox,
                  agreed && styles.checkboxChecked,
                ]}
              >
                {agreed && <Text style={styles.checkmark}>✓</Text>}
              </View>

              <Text style={styles.checkboxText}>
                I've read and understand the above notice, and I want to
                create this Classora classroom.
              </Text>
            </TouchableOpacity>

            <View style={styles.noticeButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => router.back()}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.continueButton,
                  !agreed && styles.disabledButton,
                ]}
                onPress={continueToForm}
                disabled={!agreed}
                activeOpacity={0.8}
              >
                <Text style={styles.continueButtonText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ERROR MODAL ONLY — NO SUCCESS MODAL */}
      <Modal
        visible={errorVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setErrorVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.errorCard,
              !isDesktop && styles.mobileErrorCard,
            ]}
          >
            <Text style={styles.errorTitle}>Something went wrong</Text>

            <Text style={styles.errorDescription}>{errorMessage}</Text>

            <TouchableOpacity
              style={styles.errorButton}
              onPress={() => {
                if (
                  errorMessage ===
                  "Please log in before creating a class."
                ) {
                  handleLogin();
                } else {
                  setErrorVisible(false);
                }
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.errorButtonText}>
                {errorMessage ===
                "Please log in before creating a class."
                  ? "Go to Login"
                  : "OK"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  keyboard: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingVertical: 30,
    paddingHorizontal: 24,
  },
  page: {
    width: "100%",
  },
  desktopPage: {
    maxWidth: 720,
    alignSelf: "center",
  },
  header: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 24,
  },
  backButton: {
    fontSize: 36,
    lineHeight: 36,
    color: COLORS.text,
    fontWeight: "300",
    width: 40,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.text,
  },
  headerSpacer: {
    width: 40,
  },
  formCard: {
    width: "100%",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 28,
  },
  desktopFormCard: {
    padding: 36,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 6,
  },
  formSubtitle: {
    fontSize: 14,
    color: COLORS.gray,
    marginBottom: 28,
    lineHeight: 21,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
    marginBottom: 8,
  },
  required: {
    color: "#C0392B",
  },
  optional: {
    fontWeight: "400",
    color: COLORS.gray,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.white,
    marginBottom: 20,
  },
  descriptionInput: {
    height: 100,
    paddingTop: 14,
    paddingBottom: 14,
  },
  createButton: {
    height: 48,
    borderRadius: 8,
    backgroundColor: COLORS.purple,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  createButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
  },
  disabledButton: {
    backgroundColor: "#D8D2E5",
  },

  /* MODALS */
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.40)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  /* NOTICE */
  noticeCard: {
    width: 520,
    maxWidth: "100%",
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
  },
  mobileNoticeCard: {
    width: "100%",
    padding: 22,
  },
  noticeTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 18,
  },
  noticeText: {
    fontSize: 14,
    color: COLORS.gray,
    lineHeight: 22,
    marginBottom: 14,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 8,
    marginBottom: 24,
  },
  checkbox: {
    width: 21,
    height: 21,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 4,
    marginRight: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: COLORS.purple,
    borderColor: COLORS.purple,
  },
  checkmark: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  checkboxText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    lineHeight: 20,
  },
  noticeButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  cancelButton: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: {
    color: COLORS.gray,
    fontSize: 14,
    fontWeight: "600",
  },
  continueButton: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 8,
    backgroundColor: COLORS.purple,
    alignItems: "center",
    justifyContent: "center",
  },
  continueButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
  },

  /* ERROR */
  errorCard: {
    width: 420,
    maxWidth: "100%",
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 8,
  },
  mobileErrorCard: {
    width: "100%",
    padding: 24,
  },
  errorTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 16,
  },
  errorDescription: {
    color: COLORS.gray,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 22,
  },
  errorButton: {
    width: "100%",
    minHeight: 48,
    borderRadius: 9,
    backgroundColor: COLORS.purple,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  errorButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
});
