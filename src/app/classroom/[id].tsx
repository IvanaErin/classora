import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "http://127.0.0.1:8000/api";

type Classroom = {
  id: number;
  class_name: string;
  subject: string;
  section: string;
  level: string;
  description?: string | null;
  class_code: string;
  user_id: number;
  creator_name?: string | null;
  creator?: { name?: string | null } | null;
};

type User = {
  id?: number;
  name?: string;
  email?: string;
};

type Material = {
  id: number;
  classroom_id?: number;
  uploaded_by?: number;
  original_name: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
  download_url?: string | null;
  file_url?: string | null;
  created_at?: string;
};

type ChatMessage = {
  id: string;
  senderId: number;
  text: string;
  createdAt: string;
};

type AppNotification = {
  id: string;
  type?: string;
  data: {
    event_type?: string;
    title?: string;
    message?: string;
    // Laravel notification payloads may use snake_case or camelCase.
    classroom_id?: number | string | null;
    classroomId?: number | string | null;
    related_id?: number | string | null;
    announcement_id?: number | string | null;
    activity_id?: number | string | null;
    material_id?: number | string | null;
    file_id?: number | string | null;
    created_at?: string;
    [key: string]: unknown;
  };
  read_at?: string | null;
  created_at?: string;
};

type Conversation = {
  user: User;
  latest_message?: {
    body?: string;
    sender_id?: number;
    created_at?: string;
  };
  unread_count: number;
};

type GroupConversation = {
  id: number;
  name: string;
  members?: User[];
  latest_message?: { body?: string; sender_id?: number; created_at?: string };
  unread_count?: number;
};

type Panel =
  | "home"
  | "classroom"
  | "grading"
  | "notifications"
  | "messages"
  | "materials"
  | "people"
  | "settings";

type DashboardActivity = {
  id: number;
  title: string;
  description?: string;
  due_date?: string;
  status?: "upcoming" | "completed";
  created_at?: string;
  // Returned by the activities API after student submissions are implemented.
  attachment_original_name?: string | null;
  attachment_download_url?: string | null;
  attachment_url?: string | null;
  attachment_size?: number | null;
  submitted_count?: number;
  my_submission?: ActivitySubmission | null;
};

type ActivitySubmission = {
  id: number;
  classroom_activity_id: number;
  user_id: number;
  original_name: string;
  download_url?: string;
  submitted_at: string;
  grade?: number | string | null;
  feedback?: string | null;
  graded_at?: string | null;
  status?: string | null;
  student?: { id?: number; name?: string; email?: string };
};

type ClassroomAnnouncement = {
  id: number;
  title: string;
  body: string;
  created_at?: string;
  user?: { id: number; name?: string };
};

const cardColors = [
  "#397DB4",
  "#398F78",
  "#7760A8",
  "#B36D86",
  "#526D83",
  "#A87945",
];

export default function ClassroomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [announcements, setAnnouncements] = useState<ClassroomAnnouncement[]>([]);
  const [activities, setActivities] = useState<DashboardActivity[]>([]);
  const [contentLoading, setContentLoading] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const [showAllAnnouncements, setShowAllAnnouncements] = useState(false);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<ClassroomAnnouncement | null>(null);
  const [activityModalVisible, setActivityModalVisible] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementBody, setAnnouncementBody] = useState("");
  const [activityTitle, setActivityTitle] = useState("");
  const [activityDescription, setActivityDescription] = useState("");
  const [activityDueDate, setActivityDueDate] = useState("");
  const [activityAttachment, setActivityAttachment] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<DashboardActivity | null>(null);
  const [removeExistingAttachment, setRemoveExistingAttachment] = useState(false);
  const [submissionFile, setSubmissionFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [mySubmission, setMySubmission] = useState<ActivitySubmission | null>(null);
  const [submissionSaving, setSubmissionSaving] = useState(false);
  const [gradingClassroomId, setGradingClassroomId] = useState<number | null>(null);
  const [gradingActivity, setGradingActivity] = useState<DashboardActivity | null>(null);
  const [gradingSubmissions, setGradingSubmissions] = useState<ActivitySubmission[]>([]);
  const [gradingLoading, setGradingLoading] = useState(false);
  const [selectedGradingSubmission, setSelectedGradingSubmission] = useState<ActivitySubmission | null>(null);
  const [gradeValue, setGradeValue] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [gradeSaving, setGradeSaving] = useState(false);

  const [loading, setLoading] = useState(true);
  const [sidebarLoading, setSidebarLoading] = useState(false);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const [selectedSubjectId, setSelectedSubjectId] = useState(Number(id));
  const [activePanel, setActivePanel] = useState<Panel>("home");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [materialsExpanded, setMaterialsExpanded] = useState(false);
  const [settingsExpanded, setSettingsExpanded] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [selectedMenuId, setSelectedMenuId] = useState<number | null>(null);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [roomMenuClassroom, setRoomMenuClassroom] = useState<Classroom | null>(null);
  const [editRoomVisible, setEditRoomVisible] = useState(false);
  const [roomEditSaving, setRoomEditSaving] = useState(false);
  const [editRoomName, setEditRoomName] = useState("");
  const [editRoomSubject, setEditRoomSubject] = useState("");
  const [editRoomSection, setEditRoomSection] = useState("");
  const [editRoomLevel, setEditRoomLevel] = useState("");
  const [editRoomDescription, setEditRoomDescription] = useState("");
  const [hiddenRoomIds, setHiddenRoomIds] = useState<number[]>([]);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(true);
  const [postCommentsEnabled, setPostCommentsEnabled] = useState(true);
  const [mentionNotificationsEnabled, setMentionNotificationsEnabled] = useState(true);

  const [chatRecipient, setChatRecipient] = useState<User | null>(null);
  const [selectedGroupConversation, setSelectedGroupConversation] = useState<GroupConversation | null>(null);
  const [groupConversations, setGroupConversations] = useState<GroupConversation[]>([]);
  const [groupContacts, setGroupContacts] = useState<User[]>([]);
  const [selectedGroupContactIds, setSelectedGroupContactIds] = useState<number[]>([]);
  const [newGroupName, setNewGroupName] = useState("");
  const [groupCreateModalVisible, setGroupCreateModalVisible] = useState(false);
  const [groupMessages, setGroupMessages] = useState<Record<number, ChatMessage[]>>({});
  const [messageDraft, setMessageDraft] = useState("");
  const [chatMessages, setChatMessages] = useState<
    Record<number, ChatMessage[]>
  >({});
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [selectedNotification, setSelectedNotification] = useState<AppNotification | null>(null);
  const [notificationDetail, setNotificationDetail] = useState<any>(null);
  const [notificationDetailLoading, setNotificationDetailLoading] = useState(false);
  const [incomingCall, setIncomingCall] = useState<any>(null);
  const [incomingCallBusy, setIncomingCallBusy] = useState(false);
  const [outgoingCall, setOutgoingCall] = useState<any>(null);
  const outgoingCallCancelled = useRef(false);
  const handledIncomingCallIds = useRef<Set<string>>(new Set());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [unreadPeopleCount, setUnreadPeopleCount] = useState(0);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);

  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(
    null
  );
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [aiModalMode, setAiModalMode] = useState<
    "questions" | "quiz" | null
  >(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiItems, setAiItems] = useState<any[]>([]);
  const [aiQuizAnswers, setAiQuizAnswers] = useState<Record<number, string>>({});
  const [aiQuizSubmitted, setAiQuizSubmitted] = useState(false);

  // Calendar state
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(new Date());

  const selectedSubject = useMemo(
    () =>
      classrooms.find((item) => item.id === selectedSubjectId) || classroom,
    [classrooms, selectedSubjectId, classroom]
  );

  const isInstructor =
    !!selectedSubject &&
    !!user?.id &&
    Number(selectedSubject.user_id) === Number(user.id);

  useEffect(() => {
    if (!user?.id) return;
    AsyncStorage.getItem(`classora_hidden_rooms_${user.id}`).then((saved) => {
      if (saved) {
        try { setHiddenRoomIds(JSON.parse(saved)); } catch { setHiddenRoomIds([]); }
      }
    }).catch(() => undefined);
  }, [user?.id]);

  const activeChatMessages = selectedGroupConversation
    ? groupMessages[selectedGroupConversation.id] || []
    : chatRecipient?.id
      ? chatMessages[chatRecipient.id] || []
      : [];

  // A student sees graded activities under Completed Activities only.
  // Instructors continue to see every activity they posted.
  const isActivityGraded = (activity: DashboardActivity) => {
    const submission = activity.my_submission;
    return !!submission && (
      (submission.grade !== undefined && submission.grade !== null && String(submission.grade).trim() !== "") ||
      !!submission.graded_at ||
      submission.status === "graded"
    );
  };
  const completedActivities = isInstructor
    ? []
    : activities.filter(isActivityGraded);
  const postedActivities = isInstructor
    ? activities
    : activities.filter((activity) => !isActivityGraded(activity));
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const upcomingDeadlines = activities
    .filter((item) => item.due_date && new Date(item.due_date).getTime() >= startOfToday.getTime())
    .sort((a, b) => new Date(a.due_date || "").getTime() - new Date(b.due_date || "").getTime());
  const studentMembers = members.filter(
    (member) => Number(member.id) !== Number(selectedSubject?.user_id)
  );
  const totalStudents = studentMembers.length;

  useEffect(() => {
    setSelectedSubjectId(Number(id));
    setActivePanel("home");
    loadClassroom();
    loadClassrooms();
  }, [id]);

  // Keep inbox badges and notifications fresh while the classroom is open.
  useEffect(() => {
    if (!user?.id) return;
    const refreshInbox = () => {
      loadNotifications();
      loadConversations();
    };
    refreshInbox();
    const timer = setInterval(refreshInbox, 5000);
    return () => clearInterval(timer);
  }, [user?.id]);

  // Incoming calls use an in-app modal (not Alert.alert, which does not
  // reliably render action buttons on Expo Web). Poll while Classora is open.
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const checkIncomingCalls = async () => {
      if (!active || incomingCall) return;
      try {
        const headers = await getHeaders();
        const response = await fetch(`${API_URL}/calls/incoming`, { headers });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !active) return;
        const nextCall = (data.calls || []).find((call: any) => {
          const callId = String(call.call_id || "");
          return callId && !handledIncomingCallIds.current.has(callId);
        });
        if (nextCall) {
          handledIncomingCallIds.current.add(String(nextCall.call_id));
          setIncomingCall(nextCall);
        }
      } catch (error) {
        console.error("Incoming call check failed:", error);
      }
    };
    void checkIncomingCalls();
    const timer = setInterval(() => void checkIncomingCalls(), 2500);
    return () => { active = false; clearInterval(timer); };
  }, [user?.id, incomingCall]);

  // Load the selected classroom's members and documents.
  // The ID dependency prevents unrelated state changes from
  // repeatedly triggering the requests.
  useEffect(() => {
    if (!selectedSubjectId) return;

    loadMembers(selectedSubjectId);
    loadMaterials(selectedSubjectId);
    loadClassroomPosts(selectedSubjectId);
  }, [selectedSubjectId]);

  async function getHeaders() {
    const token = await AsyncStorage.getItem("auth_token");

    if (!token) {
      throw new Error("Your session has expired. Please log in again.");
    }

    return {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };
  }

  async function loadNotifications() {
    setNotificationsLoading(true);
    setNotificationError("");
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/notifications`, { headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || `Unable to load notifications (HTTP ${response.status}).`);
      }

      // Support both a plain array and Laravel's paginated response shape.
      const payload = data.notifications ?? data.data ?? [];
      const notificationData: AppNotification[] = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data) ? payload.data : [];
      setNotifications(notificationData);
      setNotificationCount(Number(
        data.unread_count ?? notificationData.filter((item) => !item.read_at).length
      ));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to load notifications.";
      setNotificationError(message);
      console.error("Notification loading error:", err);
    } finally {
      setNotificationsLoading(false);
    }
  }

  async function loadConversations() {
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/conversations`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load messages.");
      setConversations(data.conversations || []);
      setUnreadPeopleCount(Number(data.unread_people_count || 0));
      await loadGroupConversations();
    } catch (err) {
      console.error("Conversation loading error:", err);
    }
  }

  async function loadGroupConversations() {
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/groups`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load group chats.");
      setGroupConversations(data.groups || []);
    } catch (err) {
      console.error("Group conversation loading error:", err);
    }
  }

  async function openCreateGroupChat() {
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/contacts`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load classroom members.");
      setGroupContacts(data.contacts || []);
      setSelectedGroupContactIds([]);
      setNewGroupName("");
      setGroupCreateModalVisible(true);
    } catch (err) {
      Alert.alert("Unable to create group", err instanceof Error ? err.message : "Please try again.");
    }
  }

  function toggleGroupContact(contactId: number) {
    setSelectedGroupContactIds((previous) =>
      previous.includes(contactId)
        ? previous.filter((id) => id !== contactId)
        : [...previous, contactId]
    );
  }

  async function createGroupChat() {
    const name = newGroupName.trim();
    if (!name) {
      Alert.alert("Group name required", "Enter a name for your group chat.");
      return;
    }
    if (selectedGroupContactIds.length < 1) {
      Alert.alert("Add members", "Select at least one person for the group chat.");
      return;
    }
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/groups`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ name, user_ids: selectedGroupContactIds }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to create group chat.");
      setGroupCreateModalVisible(false);
      await loadGroupConversations();
      if (data.group) await openGroupConversation(data.group);
    } catch (err) {
      Alert.alert("Group chat not created", err instanceof Error ? err.message : "Please try again.");
    }
  }

  async function openGroupConversation(group: GroupConversation) {
    setChatRecipient(null);
    setSelectedGroupConversation(group);
    setMessageDraft("");
    setMessagesLoading(true);
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/groups/${group.id}`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load group chat.");
      const mappedMessages: ChatMessage[] = (data.messages || []).map((item: any) => ({
        id: String(item.id),
        senderId: Number(item.sender_id),
        text: item.body || "",
        createdAt: item.created_at
          ? new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "",
      }));
      setGroupMessages((previous) => ({ ...previous, [group.id]: mappedMessages }));
      await loadGroupConversations();
    } catch (err) {
      Alert.alert("Group chat error", err instanceof Error ? err.message : "Unable to load group chat.");
    } finally {
      setMessagesLoading(false);
    }
  }

  async function sendGroupMessage() {
    const groupId = selectedGroupConversation?.id;
    const messageText = messageDraft.trim();
    if (!groupId || !messageText || sendingMessage) return;
    setSendingMessage(true);
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/groups/${groupId}/messages`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ body: messageText }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Your group message could not be sent.");
      setMessageDraft("");
      await openGroupConversation(selectedGroupConversation as GroupConversation);
      await loadGroupConversations();
    } catch (err) {
      Alert.alert("Message not sent", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setSendingMessage(false);
    }
  }

  async function refreshActiveGroupConversation(groupId: number) {
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/groups/${groupId}`, { headers });
      const data = await response.json();
      if (!response.ok) return;
      const mappedMessages: ChatMessage[] = (data.messages || []).map((item: any) => ({
        id: String(item.id),
        senderId: Number(item.sender_id),
        text: item.body || "",
        createdAt: item.created_at
          ? new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "",
      }));
      setGroupMessages((previous) => ({ ...previous, [groupId]: mappedMessages }));
    } catch (err) {
      console.error("Active group chat refresh error:", err);
    }
  }

  async function openConversation(member: User) {
    if (!member.id || member.id === user?.id) return;
    setSelectedGroupConversation(null);
    setChatRecipient(member);
    setMessageDraft("");
    setMessagesLoading(true);
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/${member.id}`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load this conversation.");
      const mappedMessages: ChatMessage[] = (data.messages || []).map((item: any) => ({
        id: String(item.id),
        senderId: Number(item.sender_id),
        text: item.body || "",
        createdAt: item.created_at
          ? new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "",
      }));
      setChatMessages((previous) => ({ ...previous, [member.id as number]: mappedMessages }));
      await Promise.all([loadConversations(), loadNotifications()]);
    } catch (err) {
      Alert.alert("Message error", err instanceof Error ? err.message : "Unable to load conversation.");
    } finally {
      setMessagesLoading(false);
    }
  }

  async function refreshActiveConversation(userId: number) {
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages/${userId}`, { headers });
      const data = await response.json();
      if (!response.ok) return;
      const mappedMessages: ChatMessage[] = (data.messages || []).map((item: any) => ({
        id: String(item.id),
        senderId: Number(item.sender_id),
        text: item.body || "",
        createdAt: item.created_at
          ? new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "",
      }));
      setChatMessages((previous) => ({ ...previous, [userId]: mappedMessages }));
    } catch (err) {
      console.error("Active conversation refresh error:", err);
    }
  }

  useEffect(() => {
    if (!chatRecipient?.id) return;
    const refresh = () => void refreshActiveConversation(chatRecipient.id as number);
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [chatRecipient?.id]);

  useEffect(() => {
    if (!selectedGroupConversation?.id) return;
    const refresh = () => void refreshActiveGroupConversation(selectedGroupConversation.id);
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [selectedGroupConversation?.id]);

  async function openNotificationDetails(notification: AppNotification) {
    const notificationData = notification.data || ({} as AppNotification["data"]);
    const eventType = String(notificationData.event_type || notification.type || "").toLowerCase();
    if (eventType === "call_invitation" || notification.type === "call_invitation") {
      const callId = String(notificationData.call_id || "");
      if (!callId) {
        Alert.alert("Call unavailable", "This call notification is missing its call ID. Ask the caller to send a new invitation.");
        return;
      }
      handledIncomingCallIds.current.add(callId);
      setIncomingCall({
        call_id: callId,
        caller_id: notificationData.caller_id,
        caller_name: String(notificationData.caller_name || "Someone"),
        call_type: String(notificationData.call_type || "audio"),
        room_id: String(notificationData.room_id || ""),
        status: String(notificationData.status || "ringing"),
      });
      return;
    }
    setSelectedNotification(notification);
    setNotificationDetail(null);
    setNotificationDetailLoading(true);

    if (!notification.read_at) {
      try {
        const headers = await getHeaders();
        const readResponse = await fetch(`${API_URL}/notifications/${notification.id}/read`, {
          method: "PATCH",
          headers,
        });
        if (readResponse.ok) {
          setNotifications((previous) => previous.map((item) =>
            item.id === notification.id ? { ...item, read_at: new Date().toISOString() } : item
          ));
          setNotificationCount((count) => Math.max(0, count - 1));
        }
      } catch (err) {
        console.error("Unable to mark notification read:", err);
      }
    }

    try {
      const headers = await getHeaders();
      const notificationData = notification.data || ({} as AppNotification["data"]);
      const classroomId = Number(notificationData.classroom_id || notificationData.classroomId);
      const relatedId = Number(
        notificationData.related_id ||
        notificationData.announcement_id ||
        notificationData.activity_id ||
        notificationData.material_id ||
        notificationData.file_id
      );
      const eventType = String(notificationData.event_type || notification.type || "").toLowerCase();
      let detail: any = null;

      const extractRows = (payload: any, key: string) => {
        const value = payload?.[key] ?? payload?.data ?? [];
        if (Array.isArray(value)) return value;
        if (Array.isArray(value?.data)) return value.data;
        return [];
      };

      if (classroomId && eventType.includes("announcement") && relatedId) {
        const response = await fetch(`${API_URL}/classrooms/${classroomId}/announcements`, { headers });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || `Unable to load announcement (HTTP ${response.status}).`);
        detail = extractRows(payload, "announcements").find((row: any) => Number(row.id) === relatedId) ?? null;
      } else if (classroomId && (eventType.includes("activity") || eventType.includes("grade")) && relatedId) {
        const response = await fetch(`${API_URL}/classrooms/${classroomId}/activities`, { headers });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || `Unable to load activity (HTTP ${response.status}).`);
        detail = extractRows(payload, "activities").find((row: any) => Number(row.id) === relatedId) ?? null;
      } else if (classroomId && (eventType.includes("material") || eventType.includes("file")) && relatedId) {
        const response = await fetch(`${API_URL}/classrooms/${classroomId}/materials`, { headers });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || `Unable to load file (HTTP ${response.status}).`);
        detail = extractRows(payload, "materials").find((row: any) => Number(row.id) === relatedId) ?? null;
      }

      // Keep the notification's own context visible even if the original record
      // is no longer available or the event has no related record ID.
      setNotificationDetail(detail || {
        title: notificationData.title || "Classroom update",
        body: notificationData.message || "The original details are no longer available.",
        description: notificationData.message || "",
      });
    } catch (err) {
      console.error("Unable to load notification details:", err);
      setNotificationDetail(null);
    } finally {
      setNotificationDetailLoading(false);
    }
  }

  async function markAllNotificationsRead() {
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/notifications/read-all`, {
        method: "PATCH",
        headers,
      });
      if (!response.ok) throw new Error("Unable to mark notifications as read.");
      setNotifications((previous) => previous.map((item) => ({ ...item, read_at: new Date().toISOString() })));
      setNotificationCount(0);
    } catch (err) {
      Alert.alert("Notifications", err instanceof Error ? err.message : "Unable to update notifications.");
    }
  }

  async function loadClassroom() {
    try {
      setLoading(true);
      setError("");

      const savedUser = await AsyncStorage.getItem("user");

      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }

      const headers = await getHeaders();

      const response = await fetch(`${API_URL}/classrooms/${id}`, {
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load this classroom.");
      }

      setClassroom(data.classroom);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load classroom."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadClassrooms() {
    try {
      setSidebarLoading(true);

      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/classrooms`, { headers });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load classes.");
      }

      setClassrooms(data.classrooms || []);
    } catch (err) {
      console.error("Class loading error:", err);
    } finally {
      setSidebarLoading(false);
    }
  }

  async function loadMembers(classroomId: number) {
    try {
      const headers = await getHeaders();

      const response = await fetch(
        `${API_URL}/classrooms/${classroomId}/members`,
        { headers }
      );

      const data = await response.json();

      setMembers(response.ok ? data.members || [] : []);
    } catch (err) {
      console.error("Member loading error:", err);
      setMembers([]);
    }
  }

  async function loadMaterials(classroomId: number) {
    try {
      setMaterialsLoading(true);
      setMaterials([]);

      const headers = await getHeaders();

      const response = await fetch(
        `${API_URL}/classrooms/${classroomId}/materials`,
        { headers }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load materials.");
      }
      console.log(
        "MATERIALS FROM API:",
        data.materials?.map((item: any) => ({
        id: item.id,
        name: item.original_name,
        file_path: item.file_path,
     }))
  );
      setMaterials(data.materials || []);
    } catch (err) {
      console.error("Material loading error:", err);
      setMaterials([]);
    } finally {
      setMaterialsLoading(false);
    }
  }

  async function loadClassroomPosts(classroomId: number) {
    setContentLoading(true);
    try {
      const headers = await getHeaders();
      // Load each feed independently: an announcements error must not hide activities.
      const [announcementResult, activityResult] = await Promise.allSettled([
        fetch(`${API_URL}/classrooms/${classroomId}/announcements`, { headers }),
        fetch(`${API_URL}/classrooms/${classroomId}/activities`, { headers }),
      ]);

      if (announcementResult.status === "fulfilled") {
        const response = announcementResult.value;
        const data = await response.json();
        if (response.ok) setAnnouncements(data.announcements || []);
        else {
          console.error("Announcements API error:", data.message || response.status);
          setAnnouncements([]);
        }
      } else {
        console.error("Announcements request failed:", announcementResult.reason);
        setAnnouncements([]);
      }

      if (activityResult.status === "fulfilled") {
        const response = activityResult.value;
        const data = await response.json();
        if (response.ok) {
          const activityList: DashboardActivity[] = data.activities || [];
          // The activities endpoint may not include the signed-in student's
          // submission. Fetch it per activity so the grade appears after refresh.
          const activitiesWithSubmissions = await Promise.all(
            activityList.map(async (activity) => {
              try {
                const submissionResponse = await fetch(
                  `${API_URL}/classrooms/${classroomId}/activities/${activity.id}/my-submission`,
                  { headers }
                );
                if (!submissionResponse.ok) return { ...activity, my_submission: null };
                const submissionData = await submissionResponse.json();
                const rawSubmission = submissionData.submission || null;
                if (!rawSubmission) return { ...activity, my_submission: null };
                const normalizedSubmission: ActivitySubmission = {
                  ...rawSubmission,
                  classroom_activity_id: rawSubmission.classroom_activity_id ?? rawSubmission.activity_id ?? activity.id,
                  original_name: rawSubmission.original_name ?? rawSubmission.file_original_name ?? "Submitted file",
                };
                return { ...activity, my_submission: normalizedSubmission };
              } catch (submissionError) {
                console.error(`Unable to load submission for activity ${activity.id}:`, submissionError);
                return { ...activity, my_submission: null };
              }
            })
          );
          setActivities(activitiesWithSubmissions);
        } else {
          console.error("Activities API error:", data.message || response.status);
          setActivities([]);
        }
      } else {
        console.error("Activities request failed:", activityResult.reason);
        setActivities([]);
      }
    } catch (err) {
      console.error("Classroom posts loading error:", err);
      setAnnouncements([]);
      setActivities([]);
    } finally {
      setContentLoading(false);
    }
  }

  async function createAnnouncement() {
    if (!selectedSubject || !announcementTitle.trim() || !announcementBody.trim()) {
      Alert.alert("Missing information", "Enter an announcement title and message.");
      return;
    }
    if (!isInstructor) return;
    try {
      setSavingPost(true);
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/classrooms/${selectedSubject.id}/announcements`, {
        method: "POST", headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ title: announcementTitle.trim(), body: announcementBody.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to publish announcement.");
      setAnnouncementTitle(""); setAnnouncementBody(""); setAnnouncementModalVisible(false);
      await loadClassroomPosts(selectedSubject.id);
      Alert.alert("Published", "Your announcement is now visible to classroom members.");
    } catch (err) {
      Alert.alert("Unable to publish", err instanceof Error ? err.message : "Please try again.");
    } finally { setSavingPost(false); }
  }

  async function pickActivityAttachment() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-powerpoint",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "text/plain",
          "image/*",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      if (file.size && file.size > 20 * 1024 * 1024) {
        Alert.alert("File too large", "Please choose a file smaller than 20 MB.");
        return;
      }
      setActivityAttachment(file);
    } catch (err) {
      Alert.alert("Unable to select file", err instanceof Error ? err.message : "Please try again.");
    }
  }

  async function openProtectedFile(downloadUrl: string, fileName: string) {
    if (!downloadUrl) throw new Error("The server did not provide a file download link.");
    const absoluteUrl = /^https?:\/\//i.test(downloadUrl)
      ? downloadUrl
      : `${API_URL.replace(/\/api\/?$/, "")}${downloadUrl.startsWith("/") ? downloadUrl : `/${downloadUrl}`}`;

    if (Platform.OS === "web") {
      // Open a tab synchronously from the click handler so popup blockers do not
      // discard it while the authenticated file request is in progress.
      const previewWindow = window.open("about:blank", "_blank");
      try {
        const headers = await getHeaders();
        const response = await fetch(absoluteUrl, { headers });
        if (!response.ok) throw new Error(`File request failed (HTTP ${response.status}).`);
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        if (previewWindow) {
          previewWindow.location.href = objectUrl;
          window.setTimeout(() => URL.revokeObjectURL(objectUrl), 120000);
        } else {
          const link = document.createElement("a");
          link.href = objectUrl;
          link.download = fileName || "download";
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(objectUrl), 120000);
        }
      } catch (error) {
        previewWindow?.close();
        throw error;
      }
      return;
    }

    await Linking.openURL(absoluteUrl);
  }

  async function openMaterialFile(material: Material) {
    const downloadUrl = material.download_url || material.file_url ||
      `${API_URL}/classrooms/${material.classroom_id || selectedSubjectId}/materials/${material.id}/download`;
    try {
      await openProtectedFile(downloadUrl, material.original_name);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      if (Platform.OS === "web") window.alert(`Unable to open ${material.original_name}: ${message}`);
      else Alert.alert("Unable to open file", message);
    }
  }

  async function openActivityAttachment(activity: DashboardActivity) {
    const downloadUrl = activity.attachment_download_url || activity.attachment_url;
    if (!downloadUrl) {
      if (Platform.OS === "web") window.alert("The server did not return a download link for this activity file.");
      else Alert.alert("File unavailable", "The server did not return a download link for this activity file.");
      return;
    }
    try {
      await openProtectedFile(downloadUrl, activity.attachment_original_name || "activity-attachment");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Please try again or contact your instructor.";
      if (Platform.OS === "web") window.alert(`Unable to open file: ${message}`);
      else Alert.alert("Unable to open file", message);
    }
  }

  // Reuse the activity's selected attachment in the classroom Materials library.
  // The existing Laravel /materials endpoint stores it as a normal class material.
  async function saveActivityAttachmentToMaterials(
    classroomId: number,
    asset: DocumentPicker.DocumentPickerAsset
  ): Promise<boolean> {
    try {
      const formData = new FormData();
      const browserFile = (asset as DocumentPicker.DocumentPickerAsset & { file?: File }).file;

      if (Platform.OS === "web") {
        let fileToUpload: Blob;
        if (browserFile) {
          fileToUpload = browserFile;
        } else {
          const fileResponse = await fetch(asset.uri);
          if (!fileResponse.ok) throw new Error("Unable to read the selected file.");
          fileToUpload = await fileResponse.blob();
        }
        formData.append("file", fileToUpload, asset.name);
      } else {
        formData.append("file", {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType || "application/octet-stream",
        } as any);
      }

      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/classrooms/${classroomId}/materials`, {
        method: "POST",
        headers,
        body: formData,
      });
      const responseText = await response.text();
      let data: any = {};
      try { data = responseText ? JSON.parse(responseText) : {}; } catch { /* handled below */ }
      if (!response.ok) {
        throw new Error(data.message || `Materials upload failed (HTTP ${response.status}).`);
      }
      return true;
    } catch (error) {
      console.error("Could not copy activity attachment to Class Materials:", error);
      return false;
    }
  }

  async function createActivity() {
    if (!selectedSubject || !activityTitle.trim() || !activityDescription.trim()) {
      if (Platform.OS === "web") {
        window.alert("Enter an activity title and instructions.");
      } else {
        Alert.alert("Missing information", "Enter an activity title and instructions.");
      }
      return;
    }
    // Keep the existing instructor-only permission check, but show feedback
    // instead of silently returning if the classroom ownership check fails.
    if (!isInstructor) {
      if (Platform.OS === "web") {
        window.alert("Only the instructor who created this classroom can publish activities.");
      } else {
        Alert.alert("Permission denied", "Only the instructor who created this classroom can publish activities.");
      }
      return;
    }
    if (activityDueDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(activityDueDate.trim())) {
      if (Platform.OS === "web") {
        window.alert("Use YYYY-MM-DD format for the due date, for example 2026-12-20.");
      } else {
        Alert.alert("Invalid due date", "Use YYYY-MM-DD format, for example 2026-12-20.");
      }
      return;
    }
    try {
      setSavingPost(true);
      const headers = await getHeaders();
      const formData = new FormData();
      formData.append("title", activityTitle.trim());
      formData.append("description", activityDescription.trim());
      formData.append("due_date", activityDueDate.trim());
      if (activityAttachment) {
        // Expo DocumentPicker returns a real File object on web, but a URI
        // descriptor on native platforms. FormData must receive the real
        // browser File when running in the web app.
        const browserFile = (activityAttachment as DocumentPicker.DocumentPickerAsset & { file?: File }).file;
        if (Platform.OS === "web" && browserFile) {
          formData.append("attachment", browserFile, activityAttachment.name);
        } else {
          formData.append("attachment", {
            uri: activityAttachment.uri,
            name: activityAttachment.name,
            type: activityAttachment.mimeType || "application/octet-stream",
          } as any);
        }
      }
      // Do not set Content-Type manually: fetch adds the multipart boundary.
      const response = await fetch(`${API_URL}/classrooms/${selectedSubject.id}/activities`, {
        method: "POST",
        headers,
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to publish activity.");

      // Every file attached to a newly published activity is also saved in
      // this classroom's Class Materials library for student study tools.
      const attachmentSavedToMaterials = activityAttachment
        ? await saveActivityAttachmentToMaterials(selectedSubject.id, activityAttachment)
        : true;

      setActivityTitle("");
      setActivityDescription("");
      setActivityDueDate("");
      setActivityAttachment(null);
      setActivityModalVisible(false);
      await Promise.all([
        loadClassroomPosts(selectedSubject.id),
        loadMaterials(selectedSubject.id),
      ]);
      const successMessage = activityAttachment
        ? attachmentSavedToMaterials
          ? "Your activity was published, and its attached file was also saved in Class Materials for students to study."
          : "Your activity was published, but its file could not be copied to Class Materials. Please upload it there separately."
        : "Students in this classroom can now view the activity and deadline.";
      if (Platform.OS === "web") {
        window.alert(`Activity published. ${successMessage}`);
      } else {
        Alert.alert("Activity published", successMessage);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Please try again.";
      if (Platform.OS === "web") {
        window.alert(`Unable to publish activity: ${errorMessage}`);
      } else {
        Alert.alert("Unable to publish", errorMessage);
      }
    } finally {
      setSavingPost(false);
    }
  }

  async function openActivity(activity: DashboardActivity) {
    setSelectedActivity(activity);
    setSubmissionFile(null);
    setMySubmission(null);
    if (isInstructor || !selectedSubject) return;
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/classrooms/${selectedSubject.id}/activities/${activity.id}/my-submission`, { headers });
      const data = await response.json();
      if (response.ok) setMySubmission(data.submission || null);
      else if (response.status !== 404) console.error(data.message || "Unable to load submission.");
    } catch (error) { console.error("Submission loading error:", error); }
  }

  async function pickSubmissionFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "text/plain", "image/*"],
        copyToCacheDirectory: true, multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      if (file.size && file.size > 20 * 1024 * 1024) { Alert.alert("File too large", "Please choose a file smaller than 20 MB."); return; }
      setSubmissionFile(file);
    } catch (error) { Alert.alert("Unable to select file", error instanceof Error ? error.message : "Please try again."); }
  }

  async function submitActivityWork() {
    if (!selectedSubject || !selectedActivity || !submissionFile) { Alert.alert("Choose a file", "Select your completed work before submitting."); return; }
    try {
      setSubmissionSaving(true);
      const headers = await getHeaders();
      const form = new FormData();
      const browserFile = (submissionFile as DocumentPicker.DocumentPickerAsset & { file?: File }).file;
      if (Platform.OS === "web" && browserFile) form.append("file", browserFile, submissionFile.name);
      else form.append("file", { uri: submissionFile.uri, name: submissionFile.name, type: submissionFile.mimeType || "application/octet-stream" } as any);
      const response = await fetch(`${API_URL}/classrooms/${selectedSubject.id}/activities/${selectedActivity.id}/submit`, { method: "POST", headers, body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to submit this activity.");
      setMySubmission(data.submission || null);
      setSubmissionFile(null);
      await loadClassroomPosts(selectedSubject.id);
      Alert.alert("Submitted", "Your activity has been turned in successfully.");
    } catch (error) { Alert.alert("Submission failed", error instanceof Error ? error.message : "Please try again."); }
    finally { setSubmissionSaving(false); }
  }

  function beginEditActivity(activity: DashboardActivity) {
    if (!isInstructor) return;
    setActivityTitle(activity.title || "");
    setActivityDescription(activity.description || "");
    setActivityDueDate(activity.due_date ? activity.due_date.slice(0, 10) : "");
    setActivityAttachment(null);
    setRemoveExistingAttachment(false);
    setSelectedActivity(activity);
    setActivityModalVisible(true);
  }

  async function updateActivity() {
    if (!selectedSubject || !selectedActivity || !isInstructor) return;
    if (!activityTitle.trim() || !activityDescription.trim()) {
      Alert.alert("Missing information", "Enter an activity title and instructions.");
      return;
    }
    if (activityDueDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(activityDueDate.trim())) {
      Alert.alert("Invalid due date", "Use YYYY-MM-DD format.");
      return;
    }
    try {
      setSavingPost(true);
      const headers = await getHeaders();
      const formData = new FormData();
      formData.append("title", activityTitle.trim());
      formData.append("description", activityDescription.trim());
      formData.append("due_date", activityDueDate.trim());
      if (removeExistingAttachment) formData.append("remove_attachment", "1");
      if (activityAttachment) {
        // Expo DocumentPicker returns a real File object on web, but a URI
        // descriptor on native platforms. FormData must receive the real
        // browser File when running in the web app.
        const browserFile = (activityAttachment as DocumentPicker.DocumentPickerAsset & { file?: File }).file;
        if (Platform.OS === "web" && browserFile) {
          formData.append("attachment", browserFile, activityAttachment.name);
        } else {
          formData.append("attachment", {
            uri: activityAttachment.uri,
            name: activityAttachment.name,
            type: activityAttachment.mimeType || "application/octet-stream",
          } as any);
        }
      }
      const response = await fetch(`${API_URL}/classrooms/${selectedSubject.id}/activities/${selectedActivity.id}`, {
        method: "POST",
        headers,
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update activity.");
      setActivityModalVisible(false);
      setSelectedActivity(null);
      setActivityAttachment(null);
      setRemoveExistingAttachment(false);
      await loadClassroomPosts(selectedSubject.id);
      Alert.alert("Updated", "The classroom activity has been updated.");
    } catch (err) {
      Alert.alert("Unable to update", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setSavingPost(false);
    }
  }

  function deleteActivity(activity: DashboardActivity) {
    if (!selectedSubject || !isInstructor) return;
    Alert.alert("Delete activity", `Delete “${activity.title}”? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try {
          const headers = await getHeaders();
          const response = await fetch(`${API_URL}/classrooms/${selectedSubject.id}/activities/${activity.id}`, {
            method: "DELETE", headers,
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || "Unable to delete activity.");
          setSelectedActivity(null);
          await loadClassroomPosts(selectedSubject.id);
          Alert.alert("Deleted", "The activity has been deleted.");
        } catch (err) {
          Alert.alert("Unable to delete", err instanceof Error ? err.message : "Please try again.");
        }
      } },
    ]);
  }

  async function uploadMaterial() {
    if (!selectedSubject) return;

    if (!isInstructor) {
      Alert.alert(
        "Students cannot upload",
        "Only the instructor who created this classroom can upload class materials."
      );
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-powerpoint",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "text/plain",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) return;

      const file = result.assets[0];
      const formData = new FormData();

      const browserFile = (file as DocumentPicker.DocumentPickerAsset & { file?: File }).file;
      if (Platform.OS === "web" && browserFile) {
        formData.append("file", browserFile, file.name);
      } else if (Platform.OS === "web") {
        const fileResponse = await fetch(file.uri);
        if (!fileResponse.ok) throw new Error("Unable to read the selected file.");
        formData.append("file", await fileResponse.blob(), file.name);
      } else {
        formData.append("file", {
          uri: file.uri,
          name: file.name,
          type: file.mimeType || "application/octet-stream",
        } as any);
      }

      setUploading(true);

      const headers = await getHeaders();

      const response = await fetch(
        `${API_URL}/classrooms/${selectedSubject.id}/materials`,
        {
          method: "POST",
          headers,
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to upload this file.");
      }

      Alert.alert(
        "Upload successful",
        `${file.name} was added to ${selectedSubject.class_name}.`
      );

      await loadMaterials(selectedSubject.id);
    } catch (err) {
      Alert.alert(
        "Upload failed",
        err instanceof Error ? err.message : "Unable to upload this file."
      );
    } finally {
      setUploading(false);
    }
  }

  async function loadGradingSubmissions(classroomId: number, activity: DashboardActivity) {
    try {
      setGradingLoading(true);
      setGradingSubmissions([]);
      setSelectedGradingSubmission(null);
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/classrooms/${classroomId}/activities/${activity.id}/submissions`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load student submissions.");
      setGradingSubmissions(data.submissions || []);
      setGradingActivity(activity);
    } catch (error) {
      Alert.alert("Unable to load submissions", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setGradingLoading(false);
    }
  }

  async function saveStudentGrade() {
    if (!gradingClassroomId || !gradingActivity || !selectedGradingSubmission) return;
    const numericGrade = Number(gradeValue);
    if (gradeValue.trim() === "" || !Number.isFinite(numericGrade) || numericGrade < 0 || numericGrade > 100) {
      Alert.alert("Invalid grade", "Enter a percentage from 0 to 100.");
      return;
    }
    try {
      setGradeSaving(true);
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/classrooms/${gradingClassroomId}/activities/${gradingActivity.id}/submissions/${selectedGradingSubmission.id}/grade`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ grade: numericGrade, feedback: gradeFeedback.trim() || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save this grade.");
      const updated = data.submission || { ...selectedGradingSubmission, grade: numericGrade, feedback: gradeFeedback.trim(), status: "graded", graded_at: new Date().toISOString() };
      setGradingSubmissions((current) => current.map((item) => item.id === updated.id ? updated : item));

      // Close the review form after a successful save. The updated grade
      // remains visible beside the student's submission in the list.
      setSelectedGradingSubmission(null);
      setGradeValue("");
      setGradeFeedback("");

      // Refresh the activity feed so the student's graded/completed state
      // and grade are based on the saved server response.
      await loadClassroomPosts(gradingClassroomId);
      Alert.alert("Grade saved", "The student can now see this grade and feedback.");
    } catch (error) {
      Alert.alert("Unable to save grade", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setGradeSaving(false);
    }
  }

  async function openGradingSubmissionFile(submission: ActivitySubmission) {
    if (!submission.download_url) {
      if (Platform.OS === "web") window.alert("The server did not return a download link.");
      else Alert.alert("File unavailable", "The server did not return a download link.");
      return;
    }
    try {
      await openProtectedFile(submission.download_url, submission.original_name || "student-submission");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      if (Platform.OS === "web") window.alert(`Unable to open file: ${message}`);
      else Alert.alert("Unable to open file", message);
    }
  }

  function selectSubject(item: Classroom, panel: Panel = "materials") {
    setClassroom(item);
    setSelectedSubjectId(item.id);
    setActivePanel(panel);
    setSelectedMenuId(null);
  }

  // A classroom card always opens the classroom dashboard.
  // Grading is a separate section and is only opened from the Grading sidebar item.
  function openSubjectCard(item: Classroom) {
    setGradingClassroomId(null);
    setGradingActivity(null);
    setSelectedGradingSubmission(null);
    selectSubject(item, "classroom");
    setActivePanel("classroom");
    setCalendarDate(new Date());
  }

  async function copyClassCode(item: Classroom) {
    try {
      await Clipboard.setStringAsync(item.class_code);
      setSelectedMenuId(null);
      Alert.alert("Copied!", "Class code copied successfully.");
    } catch {
      Alert.alert("Error", "Unable to copy class code.");
    }
  }

  async function shareClassroom(item: Classroom) {
    try {
      await Share.share({
        message:
          `Join my Classora classroom!\n\n` +
          `Class: ${item.class_name}\n` +
          `Class code: ${item.class_code}\n\n` +
          `Open Classora and enter the class code to join.`,
      });
    } catch {
      Alert.alert("Error", "Unable to share classroom.");
    }
  }

  function openRoomMenu(item: Classroom) {
    setRoomMenuClassroom(item);
  }

  function openEditRoom(item: Classroom) {
    setRoomMenuClassroom(item);
    setEditRoomName(item.class_name || "");
    setEditRoomSubject(item.subject || "");
    setEditRoomSection(item.section || "");
    setEditRoomLevel(item.level || "");
    setEditRoomDescription(item.description || "");
    setEditRoomVisible(true);
  }

  async function saveRoomEdits() {
    if (!roomMenuClassroom) return;
    if (!editRoomName.trim()) {
      Alert.alert("Classroom name required", "Enter a name for this classroom.");
      return;
    }
    try {
      setRoomEditSaving(true);
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/classrooms/${roomMenuClassroom.id}`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          class_name: editRoomName.trim(),
          subject: editRoomSubject.trim(),
          section: editRoomSection.trim(),
          level: editRoomLevel.trim(),
          description: editRoomDescription.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Unable to update this classroom.");
      const updated = data.classroom || { ...roomMenuClassroom, class_name: editRoomName.trim(), subject: editRoomSubject.trim(), section: editRoomSection.trim(), level: editRoomLevel.trim(), description: editRoomDescription.trim() };
      setClassrooms((previous) => previous.map((room) => room.id === updated.id ? { ...room, ...updated } : room));
      setClassroom((previous) => previous?.id === updated.id ? { ...previous, ...updated } : previous);
      setRoomMenuClassroom(null);
      setEditRoomVisible(false);
      Alert.alert("Classroom updated", "Your classroom details have been saved.");
    } catch (err) {
      Alert.alert("Update failed", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setRoomEditSaving(false);
    }
  }

  async function hideJoinedRoom(item: Classroom) {
    setRoomMenuClassroom(null);

    try {
      const next = [...new Set([...hiddenRoomIds, item.id])];

      if (user?.id) {
        await AsyncStorage.setItem(
          `classora_hidden_rooms_${user.id}`,
          JSON.stringify(next)
        );
      }

      setHiddenRoomIds(next);

      Alert.alert(
        "Classroom hidden",
        `${item.class_name} has been hidden from your room list.`
      );
    } catch (error) {
      Alert.alert(
        "Unable to hide classroom",
        "Your hidden classroom setting could not be saved."
      );
    }
  }

  async function reportRoom(item: Classroom) {
    setRoomMenuClassroom(null);

    try {
      const headers = await getHeaders();

      const response = await fetch(
        `${API_URL}/classrooms/${item.id}/reports`,
        {
          method: "POST",
          headers: {
            ...headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: "Abuse or inappropriate classroom content.",
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to submit your report."
        );
      }

      Alert.alert(
        "Report submitted",
        data.message || "Your report has been submitted for review."
      );
    } catch (error) {
      Alert.alert(
        "Report failed",
        error instanceof Error ? error.message : "Please try again."
      );
    }
  }

  async function performUnenroll(item: Classroom) {
    try {
      const headers = await getHeaders();

      const response = await fetch(
        `${API_URL}/classrooms/${item.id}/unenroll`,
        {
          method: "DELETE",
          headers,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to unenroll from this classroom."
        );
      }

      setClassrooms((previous) =>
        previous.filter((room) => room.id !== item.id)
      );

      const nextHiddenIds = hiddenRoomIds.filter(
        (roomId) => roomId !== item.id
      );
      setHiddenRoomIds(nextHiddenIds);

      if (user?.id) {
        await AsyncStorage.setItem(
          `classora_hidden_rooms_${user.id}`,
          JSON.stringify(nextHiddenIds)
        );
      }

      setRoomMenuClassroom(null);

      // This screen is mounted at /classroom/[id]. Once the user leaves
      // the currently open classroom, do not clear `classroom` while
      // remaining on this route; that would render the "Unable to open
      // classroom" fallback. Navigate back to the dashboard instead.
      if (Number(selectedSubjectId) === Number(item.id)) {
        setSelectedSubjectId(0);
        setActivePanel("home");
        setMembers([]);
        setMaterials([]);
        setAnnouncements([]);
        setActivities([]);
        router.replace("/dashboard");
        return;
      }

      await loadClassrooms();

      if (Platform.OS === "web") {
        window.alert(`You have left ${item.class_name}.`);
      } else {
        Alert.alert(
          "Unenrolled",
          `You have left ${item.class_name}.`
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Please try again.";

      if (Platform.OS === "web") {
        window.alert(`Unenrollment failed: ${message}`);
      } else {
        Alert.alert("Unenrollment failed", message);
      }
    }
  }

  function unenrollSubject(item: Classroom) {
    setRoomMenuClassroom(null);

    if (Number(item.user_id) === Number(user?.id)) {
      Alert.alert(
        "Created Classroom",
        "You created this classroom. You cannot unenroll from your own classroom."
      );
      return;
    }

    const confirmUnenroll = () => {
      void performUnenroll(item);
    };

    if (Platform.OS === "web") {
      if (
        window.confirm(
          `Are you sure you want to leave ${item.class_name}?`
        )
      ) {
        confirmUnenroll();
      }

      return;
    }

    Alert.alert(
      "Unenroll from Subject",
      `Are you sure you want to leave ${item.class_name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unenroll",
          style: "destructive",
          onPress: confirmUnenroll,
        },
      ]
    );
  }

  function openPrivateChat(member: User) {
    void openConversation(member);
  }

  async function startChatCall(video: boolean) {
    const currentUserId = Number(user?.id || 0);
    const recipientId = Number(chatRecipient?.id || 0);

    // Group conversations still use the existing direct Jitsi room.
    if (!recipientId && selectedGroupConversation?.id) {
      const groupRoom = `Classora-Group-${selectedGroupConversation.id}`;
      const groupUrl = video
        ? `https://meet.jit.si/${groupRoom}`
        : `https://meet.jit.si/${groupRoom}#config.startWithVideoMuted=true&config.startAudioOnly=true`;
      try {
        await Linking.openURL(groupUrl);
      } catch (error) {
        Alert.alert("Unable to start call", "Your browser could not open the meeting.");
      }
      return;
    }

    if (!currentUserId || !recipientId) {
      Alert.alert("Call unavailable", "Open a private conversation before starting a one-to-one call.");
      return;
    }

    if (outgoingCall) {
      Alert.alert("Call already in progress", "You already have an outgoing call. Cancel it or wait for the recipient to answer.");
      return;
    }

    let callId = "";
    outgoingCallCancelled.current = false;

    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/calls`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_id: recipientId,
          call_type: video ? "video" : "audio",
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 409) {
          throw new Error(
            "There is already a pending call to this person. They must answer or decline the existing invitation before another call can be sent."
          );
        }
        throw new Error(data.message || "Unable to send the call invitation.");
      }

      callId = String(data.call?.id || "");
      const roomId = String(data.call?.room_id || "");
      if (!callId || !roomId) {
        throw new Error("The server did not return the call ID and meeting room.");
      }

      setOutgoingCall({
        id: callId,
        roomId,
        callType: video ? "video" : "audio",
        recipientName: chatRecipient?.name || "your contact",
        status: "Calling",
      });

      const startedAt = Date.now();
      while (Date.now() - startedAt < 65000 && !outgoingCallCancelled.current) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        if (outgoingCallCancelled.current) break;

        const statusHeaders = await getHeaders();
        const statusResponse = await fetch(`${API_URL}/calls/${callId}/status`, {
          headers: statusHeaders,
        });
        const statusData = await statusResponse.json().catch(() => ({}));

        if (!statusResponse.ok) {
          throw new Error(statusData.message || "Unable to check call status.");
        }

        const status = statusData.call?.status;

        if (status === "accepted") {
          setOutgoingCall((current: any) =>
            current?.id === callId ? { ...current, status: "Accepted — opening meeting..." } : current
          );

          const callUrl = video
            ? `https://meet.jit.si/${roomId}`
            : `https://meet.jit.si/${roomId}#config.startWithVideoMuted=true&config.startAudioOnly=true`;

          // meet.jit.si may require the caller to sign in as the room moderator.
          await Linking.openURL(callUrl);
          setOutgoingCall((current: any) =>
            current?.id === callId ? { ...current, status: "Meeting opened" } : current
          );
          return;
        }

        if (status === "declined") {
          setOutgoingCall(null);
          Alert.alert("Call declined", `${chatRecipient?.name || "The recipient"} declined your call.`);
          return;
        }

        if (status === "missed" || status === "ended") {
          setOutgoingCall(null);
          Alert.alert("Call not answered", "The call invitation is no longer active.");
          return;
        }
      }

      if (outgoingCallCancelled.current) return;

      // Expire the server invitation so it does not block the next call.
      try {
        const cancelHeaders = await getHeaders();
        await fetch(`${API_URL}/calls/${callId}/end`, {
          method: "POST",
          headers: cancelHeaders,
        });
      } catch {}

      setOutgoingCall(null);
      Alert.alert("No answer", "The recipient did not answer. You can try calling again.");
    } catch (error) {
      setOutgoingCall(null);
      Alert.alert("Call error", error instanceof Error ? error.message : "Unable to start the call.");
      console.error("Call error:", error);
    }
  }

  async function cancelOutgoingCall() {
    if (!outgoingCall?.id) return;
    const callId = String(outgoingCall.id);
    outgoingCallCancelled.current = true;

    try {
      const headers = await getHeaders();
      await fetch(`${API_URL}/calls/${callId}/end`, {
        method: "POST",
        headers,
      });
    } catch (error) {
      console.error("Unable to cancel outgoing call:", error);
    } finally {
      setOutgoingCall(null);
    }
  }

  async function respondToIncomingCall(accept: boolean) {
    if (!incomingCall || incomingCallBusy) return;
    const call = incomingCall;
    const callId = String(call.call_id);
    setIncomingCallBusy(true);
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/calls/${callId}/${accept ? "accept" : "decline"}`, {
        method: "POST", headers,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || `Unable to ${accept ? "accept" : "decline"} this call.`);
      setIncomingCall(null);
      if (accept) {
        const roomId = String(data.call?.room_id || call.room_id || "");
        if (!roomId) throw new Error("The call room was not provided by the server.");
        const callUrl = call.call_type === "audio"
          ? `https://meet.jit.si/${roomId}#config.startWithVideoMuted=true&config.startAudioOnly=true`
          : `https://meet.jit.si/${roomId}`;
        await Linking.openURL(callUrl);
      }
    } catch (error) {
      Alert.alert("Call response failed", error instanceof Error ? error.message : "Please try again.");
      console.error("Incoming call response error:", error);
    } finally {
      setIncomingCallBusy(false);
    }
  }

  async function sendPrivateMessage() {
    if (selectedGroupConversation) {
      await sendGroupMessage();
      return;
    }
    const recipientId = chatRecipient?.id;
    const messageText = messageDraft.trim();

    if (!recipientId || !messageText || !user?.id || sendingMessage) return;

    setSendingMessage(true);
    try {
      const headers = await getHeaders();
      const response = await fetch(`${API_URL}/messages`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ recipient_id: recipientId, body: messageText }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Your message could not be sent.");
      }

      setMessageDraft("");
      await openConversation(chatRecipient as User);
      await loadConversations();
    } catch (err) {
      Alert.alert("Message not sent", err instanceof Error ? err.message : "Please try again.");
    } finally {
      setSendingMessage(false);
    }
  }

  async function openMaterialAI(
    material: Material,
    mode: "questions" | "quiz"
  ) {
    setSelectedMaterial(material);
    setAiModalMode(mode);
    setAiModalVisible(true);
    setAiLoading(true);
    setAiError("");
    setAiItems([]);
    setAiQuizAnswers({});
    setAiQuizSubmitted(false);

    try {
      const headers = await getHeaders();
      const response = await fetch(
        `${API_URL}/classrooms/${material.classroom_id || selectedSubjectId}/materials/${material.id}/generate`,
        {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.message ||
          (response.status === 429
            ? "Too many requests. Please wait a minute and try again."
            : `AI generation failed (HTTP ${response.status}).`)
        );
      }

      const generatedItems = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.questions)
          ? data.questions
          : Array.isArray(data.data?.items)
            ? data.data.items
            : [];
      if (!generatedItems.length) {
        throw new Error("The AI did not return any questions. Please try again.");
      }
      setAiItems(generatedItems);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Unable to generate study material.");
    } finally {
      setAiLoading(false);
    }
  }

  function closeAIModal() {
    setAiModalVisible(false);
    setAiModalMode(null);
    setSelectedMaterial(null);
    setAiLoading(false);
    setAiError("");
    setAiItems([]);
    setAiQuizAnswers({});
    setAiQuizSubmitted(false);
  }

  function getQuizOptions(item: any): string[] {
    const raw = item.options ?? item.choices ?? item.answers ?? [];
    if (Array.isArray(raw)) {
      return raw.map((option: any) =>
        typeof option === "string"
          ? option
          : String(option?.text ?? option?.label ?? option?.value ?? "")
      ).filter(Boolean);
    }
    if (raw && typeof raw === "object") {
      return Object.entries(raw).map(([key, value]) =>
        `${key}. ${typeof value === "string" ? value : String((value as any)?.text ?? value)}`
      );
    }
    return [];
  }

  function getCorrectQuizAnswer(item: any): string {
    const answer = item.correct_answer ?? item.correctAnswer ?? item.answer ?? item.correct_option;
    if (typeof answer === "number") {
      const options = getQuizOptions(item);
      return options[answer] ?? options[answer - 1] ?? String(answer);
    }
    return String(answer ?? "").trim();
  }

  function isQuizAnswerCorrect(item: any, selectedOption: string): boolean {
    if (!selectedOption) return false;
    const options = getQuizOptions(item);
    const correct = getCorrectQuizAnswer(item).trim().toLowerCase();
    const selected = selectedOption.trim().toLowerCase();
    if (!correct) return false;
    const selectedIndex = options.findIndex((option) => option === selectedOption);
    const selectedLetter = selectedIndex >= 0 ? String.fromCharCode(97 + selectedIndex) : "";
    const clean = (value: string) => value.replace(/^[a-z][.)]\s*/, "").trim();
    return selected === correct ||
      clean(selected) === clean(correct) ||
      (!!selectedLetter && (correct === selectedLetter || correct === `${selectedLetter}.` || correct === `${selectedLetter})`));
  }

  function submitAIQuiz() {
    setAiQuizSubmitted(true);
  }

  function restartAIQuiz() {
    setAiQuizAnswers({});
    setAiQuizSubmitted(false);
  }

  async function logout() {
    try {
      await AsyncStorage.multiRemove(["auth_token", "user"]);
      setProfileOpen(false);
      router.replace("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      Alert.alert("Logout failed", "Unable to end your session. Please try again.");
    }
  }

  // Calendar helpers
  const calendarYear = calendarDate.getFullYear();
  const calendarMonth = calendarDate.getMonth();

  const monthName = calendarDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const firstDayOfMonth = new Date(
    calendarYear,
    calendarMonth,
    1
  ).getDay();

  const daysInMonth = new Date(
    calendarYear,
    calendarMonth + 1,
    0
  ).getDate();

  const calendarCells = [
    ...Array(firstDayOfMonth).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  function dateKey(value: string | Date) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function activitiesForCalendarDay(day: number) {
    const key = dateKey(new Date(calendarYear, calendarMonth, day));
    return postedActivities.filter((activity) => activity.due_date && dateKey(activity.due_date) === key);
  }

  const selectedDayActivities = postedActivities.filter((activity) => activity.due_date && dateKey(activity.due_date) === dateKey(selectedCalendarDate));
  const datedActivities = postedActivities.filter((activity) => !!activity.due_date);

  const today = new Date();

  function changeMonth(direction: number) {
    setCalendarDate(
      new Date(calendarYear, calendarMonth + direction, 1)
    );
  }

  function isToday(day: number) {
    return (
      today.getDate() === day &&
      today.getMonth() === calendarMonth &&
      today.getFullYear() === calendarYear
    );
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#6D28D9" />
        <Text style={styles.muted}>Opening your classroom...</Text>
      </View>
    );
  }

  if (error || !classroom) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorTitle}>Unable to open classroom</Text>
        <Text style={styles.muted}>
          {error || "Classroom details were not found."}
        </Text>
        <Pressable style={styles.primaryButton} onPress={loadClassroom}>
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>
        <Pressable
          style={styles.backButton}
          onPress={() => router.replace("/dashboard")}
        >
          <Text style={styles.backButtonText}>Back to Dashboard</Text>
        </Pressable>
      </View>
    );
  }

  const displayClasses = (classrooms.length ? classrooms : [classroom]).filter((item) => !hiddenRoomIds.includes(item.id));

  return (
    <View style={styles.page}>
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable onPress={() => router.replace("/dashboard")}>
          <Text style={styles.brand}>Classora</Text>
        </Pressable>

        <View style={styles.headerRight}>
          <Text style={styles.headerClassName} numberOfLines={1}>
            {selectedSubject?.class_name || classroom.class_name}
          </Text>

          <Pressable
            style={styles.avatar}
            onPress={() => setProfileOpen(!profileOpen)}
          >
            <Text style={styles.avatarText}>
              {(user?.name || user?.email || "U").charAt(0).toUpperCase()}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* PROFILE MENU */}
      {profileOpen && (
        <View style={styles.profileMenu}>
          <Text style={styles.profileName}>
            {user?.name || "Your account"}
          </Text>
          <Text style={styles.profileEmail}>{user?.email || ""}</Text>

          <View style={styles.menuDivider} />

          <Pressable
            style={styles.menuItem}
            onPress={() => {
              setProfileOpen(false);
              router.push("/profile");
            }}
          >
            <Text style={styles.menuText}>Edit Profile</Text>
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => {
              setProfileOpen(false);
              router.push({ pathname: "/login", params: { mode: "switch" } });
            }}
          >
            <Text style={styles.menuText}>Switch account</Text>
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => {
              setProfileOpen(false);
              router.push({ pathname: "/login", params: { mode: "add" } });
            }}
          >
            <Text style={styles.menuText}>Add another account</Text>
          </Pressable>

          <Pressable style={styles.menuItem} onPress={logout}>
            <Text style={styles.logoutText}>Sign out</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.body}>
        {/* SIDEBAR */}
        {!sidebarCollapsed && (
          <View style={styles.sidebar}>
            <Pressable
              style={[
                styles.accordionHeader,
                activePanel === "home" && styles.subjectSideItemActive,
              ]}
              onPress={() => {
                setActivePanel("home");
                setSelectedMenuId(null);
              }}
            >
              <Feather name="home" size={19} color="#6D28D9" />
              <Text style={styles.accordionTitle}>Home</Text>
            </Pressable>

            <Pressable
              style={[
                styles.accordionHeader,
                activePanel === "notifications" &&
                  styles.subjectSideItemActive,
              ]}
              onPress={() => {
                setActivePanel("notifications");
                setSelectedMenuId(null);
                void loadNotifications();
              }}
            >
              <Feather name="bell" size={19} color="#6D28D9" />
              <Text style={styles.accordionTitle}>Notifications</Text>
              {notificationCount > 0 && (
                <View style={styles.sidebarCountBadge}>
                  <Text style={styles.sidebarCountText}>{notificationCount > 99 ? "99+" : notificationCount}</Text>
                </View>
              )}
            </Pressable>

            <Pressable
              style={[
                styles.accordionHeader,
                activePanel === "messages" && styles.subjectSideItemActive,
              ]}
              onPress={() => {
                setActivePanel("messages");
                setSelectedMenuId(null);
                void loadConversations();
              }}
            >
              <Feather name="message-circle" size={19} color="#6D28D9" />
              <Text style={styles.accordionTitle}>Messages</Text>
              {unreadPeopleCount > 0 && (
                <View style={styles.sidebarCountBadge}>
                  <Text style={styles.sidebarCountText}>{unreadPeopleCount > 99 ? "99+" : unreadPeopleCount}</Text>
                </View>
              )}
            </Pressable>

            <View style={styles.sidebarDivider} />

            {/* PEOPLE: open the dedicated center page; room members stay there. */}
            <Pressable
              style={[
                styles.accordionHeader,
                activePanel === "people" && styles.subjectSideItemActive,
              ]}
              onPress={() => {
                setActivePanel("people");
                setSelectedMenuId(null);
              }}
            >
              <Feather name="users" size={19} color="#6D28D9" />
              <Text style={styles.accordionTitle}>People</Text>
            </Pressable>

            <View style={styles.sidebarDivider} />

            {/* STUDENTS KEEP CLASS MATERIALS; INSTRUCTORS USE GRADING */}
            {!isInstructor ? (
              <>
                <Pressable
                  style={[
                    styles.accordionHeader,
                    activePanel === "materials" && styles.subjectSideItemActive,
                  ]}
                  onPress={() => {
                    setMaterialsExpanded(!materialsExpanded);
                    setActivePanel("materials");
                  }}
                >
                  <Feather name="book-open" size={19} color="#6D28D9" />
                  <Text style={styles.accordionTitle}>Class Materials</Text>
                  <Feather
                    name={materialsExpanded ? "chevron-up" : "chevron-down"}
                    size={16}
                    color="#898397"
                  />
                </Pressable>

                {materialsExpanded && (
                  <View style={styles.accordionContent}>
                    {sidebarLoading ? (
                      <ActivityIndicator color="#6D28D9" />
                    ) : (
                      displayClasses.map((item) => (
                        <Pressable
                          key={item.id}
                          style={[
                            styles.subjectSideItem,
                            selectedSubjectId === item.id &&
                              activePanel === "materials" &&
                              styles.subjectSideItemActive,
                          ]}
                          onPress={() => selectSubject(item, "materials")}
                        >
                          <Feather name="book" size={15} color="#7C3AED" />
                          <Text style={styles.subjectSideText} numberOfLines={1}>
                            {item.class_name}
                          </Text>
                        </Pressable>
                      ))
                    )}
                  </View>
                )}
              </>
            ) : (
              <Pressable
                style={[
                  styles.accordionHeader,
                  activePanel === "classroom" && styles.subjectSideItemActive,
                ]}
                onPress={() => {
                  setGradingClassroomId(null);
                  setGradingActivity(null);
                  setSelectedGradingSubmission(null);
                  setActivePanel("grading");
                  setSelectedMenuId(null);
                }}
              >
                <Feather name="check-square" size={19} color="#6D28D9" />
                <Text style={styles.accordionTitle}>Grading</Text>
              </Pressable>
            )}

            <View style={styles.sidebarDivider} />

            {/* SETTINGS */}
            <Pressable
              style={styles.accordionHeader}
              onPress={() => {
                setSettingsExpanded(!settingsExpanded);
                setActivePanel("settings");
              }}
            >
              <Feather name="settings" size={19} color="#6D28D9" />
              <Text style={styles.accordionTitle}>Settings</Text>
              <Feather
                name={settingsExpanded ? "chevron-up" : "chevron-down"}
                size={16}
                color="#898397"
              />
            </Pressable>

            {settingsExpanded && (
              <View style={styles.accordionContent}>
                <Pressable
                  style={styles.subjectSideItem}
                  onPress={() => setActivePanel("settings")}
                >
                  <Feather name="sliders" size={15} color="#7C3AED" />
                  <Text style={styles.subjectSideText}>Subject Settings</Text>
                </Pressable>

                <Pressable
                  style={styles.subjectSideItem}
                  onPress={() => {
                    if (selectedSubject) unenrollSubject(selectedSubject);
                  }}
                >
                  <Feather name="log-out" size={15} color="#DC2626" />
                  <Text style={[styles.subjectSideText, { color: "#DC2626" }]}>
                    Unenroll
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* MAIN WORKSPACE */}
        <View style={styles.workspace}>
          <View style={styles.toolbar}>
            <Pressable
              style={styles.sidebarToggle}
              onPress={() => setSidebarCollapsed(!sidebarCollapsed)}
            >
              <Feather name="menu" size={23} color="#302342" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.mainScroll}
            contentContainerStyle={styles.mainContent}
          >
            {/* HOME - ROOMS THE USER CREATED OR JOINED */}
            {activePanel === "home" && (
              <View style={styles.contentPanel}>


                {sidebarLoading && classrooms.length === 0 ? (
                  <View style={styles.emptyFiles}>
                    <ActivityIndicator size="large" color="#6D28D9" />
                    <Text style={styles.emptyDescription}>Loading your rooms...</Text>
                  </View>
                ) : displayClasses.length === 0 ? (
                  <View style={styles.emptyFiles}>
                    <Feather name="home" size={38} color="#A78BFA" />
                    <Text style={styles.emptyTitle}>No rooms yet</Text>
                    <Text style={styles.emptyDescription}>
                      Create a classroom or join one using a class code. Your rooms will appear here.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.cardsGrid}>
                    {displayClasses.map((item, index) => {
                      const isRoomCreator = Number(item.user_id) === Number(user?.id);
                      const roomColor = cardColors[index % cardColors.length];
                      return (
                        <View key={item.id} style={styles.classCard}>
                          <Pressable style={styles.roomCardPressable} onPress={() => openSubjectCard(item)}>
                            <View style={[styles.roomCardHero, { backgroundColor: roomColor }]}>
                              <View style={styles.roomHeroOrbLarge} />
                              <View style={styles.roomHeroOrbSmall} />
                              <View style={styles.roomHeroTopLine}>
                                <View style={styles.roomHeroIconTile}>
                                  <Feather name="book-open" size={22} color={roomColor} />
                                </View>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`More options for ${item.class_name}`}
                                  hitSlop={10}
                                  style={styles.roomMoreButton}
                                  onPress={(event) => { event.stopPropagation(); openRoomMenu(item); }}
                                >
                                  <Feather name="more-vertical" size={20} color="#FFFFFF" />
                                </Pressable>
                              </View>
                              <View style={styles.roomHeroTextBlock}>
                                <Text style={styles.roomHeroEyebrow}>CLASSROOM</Text>
                                <Text style={styles.roomHeroTitle} numberOfLines={2}>{item.class_name}</Text>
                                <Text style={styles.roomHeroSubject} numberOfLines={1}>
                                  {item.subject || "General classroom"}{item.section ? `  ·  ${item.section}` : ""}
                                </Text>
                              </View>
                              <View style={styles.roomHeroBottomRow}>
                                <View style={styles.creatorNameRow}>
                                  <Feather name="user" size={13} color="rgba(255,255,255,0.9)" />
                                  <Text style={styles.creatorNameText} numberOfLines={1}>
                                    {item.creator_name || item.creator?.name || (isRoomCreator ? user?.name : null) || "Classroom creator"}
                                  </Text>
                                </View>
                                <Feather name="arrow-up-right" size={16} color="rgba(255,255,255,0.9)" />
                              </View>
                            </View>
                            <View style={styles.roomCardDetails}>
                              <View style={styles.roomDetailLine}>
                                <View style={styles.roomDetailIcon}><Feather name="layers" size={15} color="#7650C8" /></View>
                                <View style={styles.roomDetailTextWrap}>
                                  <Text style={styles.roomDetailLabel}>YEAR / LEVEL</Text>
                                  <Text style={styles.roomDetailValue} numberOfLines={1}>{item.level || "Not specified"}</Text>
                                </View>
                              </View>
                              {item.description ? (
                                <Text style={styles.roomDescriptionPreview} numberOfLines={2}>{item.description}</Text>
                              ) : (
                                <Text style={styles.roomDescriptionPlaceholder}>Your classroom space for learning and collaboration.</Text>
                              )}
                              <View style={styles.roomCardDivider} />
                              <View style={styles.roomCardOpenRow}>
                                <Text style={styles.roomCardOpenText}>Open classroom</Text>
                                <View style={styles.roomCardArrow}><Feather name="arrow-right" size={15} color="#FFFFFF" /></View>
                              </View>
                            </View>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            {/* INSTRUCTOR GRADING PORTAL */}
            {activePanel === "grading" && isInstructor && (
              <View style={styles.contentPanel}>
                <View style={styles.dashboardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pageTitle}>Grading</Text>
                    <Text style={styles.subjectSubtitle}>Choose a classroom, review submitted work, and give students a grade from 0–100%.</Text>
                  </View>
                </View>

                {!gradingClassroomId ? (
                  <View style={styles.cardsGrid}>
                    {classrooms.filter((room) => Number(room.user_id) === Number(user?.id)).map((room, index) => (
                      <Pressable key={`grading-room-${room.id}`} style={styles.classCard} onPress={() => { selectSubject(room, "grading"); setGradingClassroomId(room.id); setGradingActivity(null); setSelectedGradingSubmission(null); }}>
                        <View style={[styles.cardBanner, { backgroundColor: cardColors[index % cardColors.length] }]}>
                          <Feather name="check-square" size={22} color="#FFFFFF" />
                          <Text style={styles.cardTitle} numberOfLines={2}>{room.class_name}</Text>
                          <Text style={styles.cardSection}>{room.subject}{room.section ? ` · ${room.section}` : ""}</Text>
                        </View>
                        <View style={styles.cardBody}><Text style={styles.cardOpenText}>Open grading →</Text></View>
                      </Pressable>
                    ))}
                    {classrooms.filter((room) => Number(room.user_id) === Number(user?.id)).length === 0 && (
                      <View style={styles.emptyFiles}><Feather name="book-open" size={34} color="#7C3AED" /><Text style={styles.emptyTitle}>No classrooms to grade</Text><Text style={styles.emptyDescription}>Only classrooms you created will appear here.</Text></View>
                    )}
                  </View>
                ) : !gradingActivity ? (
                  <View style={styles.dashboardCard}>
                    <Pressable onPress={() => setGradingClassroomId(null)} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}><Feather name="arrow-left" size={17} color="#6D28D9" /><Text style={styles.cardOpenText}>All classrooms</Text></Pressable>
                    <Text style={styles.dashboardCardTitle}>{classrooms.find((room) => room.id === gradingClassroomId)?.class_name || "Classroom activities"}</Text>
                    <Text style={styles.subjectSubtitle}>Select an activity to view student submissions.</Text>
                    {activities.length === 0 ? <Text style={styles.dashboardEmptyText}>No activities have been posted in this classroom yet.</Text> : activities.map((activity) => (
                      <Pressable key={`grading-activity-${activity.id}`} style={styles.activityCard} onPress={() => loadGradingSubmissions(gradingClassroomId, activity)}>
                        <View style={styles.activityIcon}><Feather name="file-text" size={19} color="#6D28D9" /></View>
                        <View style={{ flex: 1 }}><Text style={styles.activityTitle}>{activity.title}</Text><Text style={styles.activityDescription}>{activity.due_date ? `Due: ${new Date(activity.due_date).toLocaleDateString()}` : "No due date"}</Text></View>
                        <Feather name="chevron-right" size={18} color="#898397" />
                      </Pressable>
                    ))}
                  </View>
                ) : (
                  <View style={styles.dashboardCard}>
                    <Pressable onPress={() => { setGradingActivity(null); setSelectedGradingSubmission(null); }} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 }}><Feather name="arrow-left" size={17} color="#6D28D9" /><Text style={styles.cardOpenText}>Back to activities</Text></Pressable>
                    <Text style={styles.dashboardCardTitle}>{gradingActivity.title}</Text>
                    <Text style={styles.subjectSubtitle}>Student submissions · {gradingSubmissions.length} turned in</Text>
                    {gradingLoading ? <ActivityIndicator color="#6D28D9" style={{ padding: 24 }} /> : gradingSubmissions.length === 0 ? <View style={styles.dashboardEmpty}><Feather name="inbox" size={28} color="#A78BFA" /><Text style={styles.dashboardEmptyTitle}>No submissions yet</Text><Text style={styles.dashboardEmptyText}>Student work will appear here after they turn it in.</Text></View> : (
                      <View style={{ flexDirection: Platform.OS === "web" ? "row" : "column", gap: 18, alignItems: "flex-start" }}>
                        <View style={{ flex: 1, minWidth: 220, width: Platform.OS === "web" ? undefined : "100%" }}>
                          {gradingSubmissions.map((submission) => (
                            <Pressable key={submission.id} onPress={() => { setSelectedGradingSubmission(submission); setGradeValue(submission.grade == null ? "" : String(submission.grade)); setGradeFeedback(submission.feedback || ""); }} style={[styles.activityCard, selectedGradingSubmission?.id === submission.id && { borderColor: "#8B5CF6", backgroundColor: "#F7F3FF" }]}>
                              <View style={styles.activityIcon}><Feather name="user" size={18} color="#6D28D9" /></View>
                              <View style={{ flex: 1 }}><Text style={styles.activityTitle}>{submission.student?.name || `Student #${submission.user_id}`}</Text><Text style={styles.activityDescription}>{submission.original_name}</Text><Text style={styles.activityFileHint}>{submission.submitted_at ? new Date(submission.submitted_at).toLocaleString() : "Submission date unavailable"}</Text></View>
                              <Text style={{ color: submission.grade != null ? "#15803D" : "#B45309", fontSize: 11, fontWeight: "700" }}>{submission.grade != null ? `${submission.grade}%` : "Pending"}</Text>
                            </Pressable>
                          ))}
                        </View>
                        {selectedGradingSubmission && (
                          <View style={{ flex: 1, minWidth: 240, width: Platform.OS === "web" ? undefined : "100%", borderWidth: 1, borderColor: "#EEEAF5", borderRadius: 12, padding: 16, gap: 10 }}>
                            <Text style={styles.dashboardCardTitle}>Review submission</Text>
                            <Text style={styles.activityTitle}>{selectedGradingSubmission.student?.name || `Student #${selectedGradingSubmission.user_id}`}</Text>
                            <Pressable style={styles.activityFilePicker} onPress={() => openGradingSubmissionFile(selectedGradingSubmission)}><Feather name="download" size={16} color="#6D28D9" /><Text style={styles.activityFilePickerText}>Open {selectedGradingSubmission.original_name}</Text></Pressable>
                            <Text style={styles.formLabel}>Grade (%)</Text>
                            <TextInput value={gradeValue} onChangeText={setGradeValue} keyboardType="numeric" placeholder="Enter 0 to 100" style={styles.formInput} />
                            <Text style={styles.formLabel}>Feedback (optional)</Text>
                            <TextInput value={gradeFeedback} onChangeText={setGradeFeedback} multiline placeholder="Write feedback for the student..." style={[styles.formInput, { minHeight: 100, textAlignVertical: "top" }]} />
                            <Pressable style={[styles.postSubmitButton, gradeSaving && { opacity: 0.6 }]} disabled={gradeSaving} onPress={saveStudentGrade}><Text style={styles.postSubmitText}>{gradeSaving ? "Saving..." : selectedGradingSubmission.grade != null ? "Update grade" : "Save grade"}</Text></Pressable>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}

            {/* CLASSROOM DASHBOARD - OPENED BY SELECTING A ROOM CARD */}
            {activePanel === "classroom" && selectedSubject && (
              <>
                <View style={styles.dashboardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pageTitle}>
                      {selectedSubject.class_name}
                    </Text>
                    <Text style={styles.subjectSubtitle}>
                      {selectedSubject.subject} · {selectedSubject.section} ·{" "}
                      {selectedSubject.level}
                    </Text>
                  </View>
                </View>

                <View style={[styles.dashboardGrid, isInstructor && styles.instructorDashboardGrid, !isInstructor && styles.studentDashboardGrid]}>
                  {/* LEFT COLUMN */}
                  <View style={[styles.dashboardSideColumn, isInstructor && styles.instructorDashboardSideColumn, !isInstructor && styles.studentDashboardSideColumn]}>
                      {/* ANNOUNCEMENTS */}
                      <View style={[styles.dashboardCard, styles.announcementCompactCard, styles.dashboardTopPairCard, { height: isInstructor ? 320 : 190 }, !isInstructor && styles.studentDashboardAnnouncementCard]}>
                        <View style={styles.dashboardSectionHeader}>
                          <View style={styles.dashboardCardHeader}>
                            <Feather name="bell" size={18} color="#6D28D9" />
                            <Text style={styles.dashboardCardTitle}>Announcements</Text>
                          </View>
                          {isInstructor && (
                            <Pressable style={styles.postActionButton} onPress={() => setAnnouncementModalVisible(true)}>
                              <Feather name="plus" size={14} color="#FFFFFF" />
                              <Text style={styles.postActionText}>Post</Text>
                            </Pressable>
                          )}
                        </View>
                        {contentLoading ? (
                          <ActivityIndicator color="#6D28D9" style={{ padding: 18 }} />
                        ) : announcements.length === 0 ? (
                          <View style={styles.dashboardEmpty}>
                            <Feather name="bell" size={25} color="#A78BFA" />
                            <Text style={styles.dashboardEmptyTitle}>No announcements yet</Text>
                            <Text style={styles.dashboardEmptyText}>
                              {isInstructor ? "Post an announcement to keep your students informed." : "Your instructor has not posted an announcement yet."}
                            </Text>
                          </View>
                        ) : (
                          <>
                            <View style={styles.announcementPreviewList}>
                              {announcements.slice(0, isInstructor ? 2 : 1).map((item) => (
                                <Pressable
                                  key={item.id}
                                  style={styles.postedAnnouncement}
                                  onPress={() => setSelectedAnnouncement(item)}
                                  accessibilityRole="button"
                                  accessibilityLabel={`View announcement: ${item.title}`}
                                >
                                  <Text style={styles.announcementTitle} numberOfLines={1}>{item.title}</Text>
                                  <Text style={styles.announcementBody} numberOfLines={2}>{item.body}</Text>
                                  <Text style={styles.announcementMeta} numberOfLines={1}>{item.user?.name || "Instructor"}{item.created_at ? ` · ${new Date(item.created_at).toLocaleString()}` : ""}</Text>
                                </Pressable>
                              ))}
                            </View>
                            {announcements.length > (isInstructor ? 2 : 1) && (
                              <Pressable style={styles.viewAllAnnouncementsButton} onPress={() => setShowAllAnnouncements(true)}>
                                <Text style={styles.viewAllAnnouncementsText}>View all announcements ({announcements.length})</Text>
                                <Feather name="chevron-right" size={15} color="#6D28D9" />
                              </Pressable>
                            )}
                          </>
                        )}
                      </View>


                    {/* CALENDAR */}
                    <View style={[styles.dashboardCard, styles.calendarFeatureCard, isInstructor && styles.instructorCalendarCard, !isInstructor && styles.studentDashboardCalendarCard]}>
                      <View style={styles.dashboardCardHeader}>
                        <Feather
                          name="calendar"
                          size={18}
                          color="#6D28D9"
                        />
                        <Text style={styles.dashboardCardTitle}>
                          Calendar
                        </Text>
                      </View>

                      <View style={styles.calendarHeader}>
                        <Text style={styles.calendarMonth}>{monthName}</Text>
                        <View style={styles.calendarControls}>
                          <Pressable
                            style={styles.calendarArrow}
                            onPress={() => changeMonth(-1)}
                          >
                            <Feather
                              name="chevron-left"
                              size={16}
                              color="#625A70"
                            />
                          </Pressable>
                          <Pressable
                            style={styles.calendarArrow}
                            onPress={() => changeMonth(1)}
                          >
                            <Feather
                              name="chevron-right"
                              size={16}
                              color="#625A70"
                            />
                          </Pressable>
                        </View>
                      </View>

                      <View style={styles.calendarGrid}>
                        {["S", "M", "T", "W", "T", "F", "S"].map(
                          (day, index) => (
                            <Text key={index} style={styles.calendarWeekday}>
                              {day}
                            </Text>
                          )
                        )}

                        {calendarCells.map((day, index) => {
                          const dayActivities = day === null ? [] : activitiesForCalendarDay(day);
                          const isSelected = day !== null && dateKey(selectedCalendarDate) === dateKey(new Date(calendarYear, calendarMonth, day));
                          return (
                            <View key={index} style={styles.calendarCell}>
                              {day !== null && (
                                <Pressable onPress={() => setSelectedCalendarDate(new Date(calendarYear, calendarMonth, day))} style={[styles.calendarDay, isToday(day) && styles.calendarToday, isSelected && styles.calendarSelected]}>
                                  <Text style={[styles.calendarDayText, isToday(day) && styles.calendarTodayText, isSelected && styles.calendarSelectedText]}>{day}</Text>
                                  {dayActivities.length > 0 && <View style={styles.calendarDueDot} />}
                                </Pressable>
                              )}
                            </View>
                          );
                        })}
                      </View>

                      <View style={styles.calendarSelectedList}>
                        <Text style={styles.calendarSelectedHeading}>{selectedCalendarDate.toLocaleDateString("en-US", { month: "long", day: "numeric" })}</Text>
                        {selectedDayActivities.length ? selectedDayActivities.map((activity) => (
                          <Text key={`cal-${activity.id}`} style={styles.calendarDueText}>• Due: {activity.title}</Text>
                        )) : <Text style={styles.calendarHint}>No activities due on this date.</Text>}
                      </View>
                      <View style={styles.calendarLegend}><View style={styles.calendarLegendDot} /><Text style={styles.calendarLegendText}>Due date</Text></View>
                    </View>
                  </View>

                  {/* ANNOUNCEMENTS + POSTED ACTIVITIES: MATCHED CARD SIZES */}
                  <View style={[styles.dashboardMainColumn, isInstructor && styles.instructorDashboardMainColumn, !isInstructor && styles.studentDashboardMainColumn]}>
                    {/* SUBMISSION PROGRESS IS AN INSTRUCTOR-ONLY VIEW */}
                    {isInstructor && <View style={[styles.dashboardCard, styles.dashboardTopPairCard]}>
                      <View style={styles.dashboardSectionHeader}>
                        <View style={styles.dashboardCardHeader}>
                          <Feather name="bar-chart-2" size={19} color="#6D28D9" />
                          <Text style={styles.dashboardCardTitle}>Student Submission Progress</Text>
                        </View>
                        <Text style={styles.sectionCount}>{totalStudents} students</Text>
                      </View>
                      <Text style={styles.dashboardEmptyText}>
                        Check how many students have submitted each classroom activity.
                      </Text>
                      {postedActivities.length === 0 ? (
                        <View style={styles.submissionNotice}>
                          <Text style={styles.submissionNoticeText}>Post an activity to start tracking student submissions.</Text>
                        </View>
                      ) : postedActivities.map((activity) => {
                        const hasSubmissionData = activity.submitted_count !== undefined && activity.submitted_count !== null;
                        const submittedCount = hasSubmissionData
                          ? Math.min(Math.max(Number(activity.submitted_count), 0), totalStudents)
                          : 0;
                        const percentage = totalStudents > 0 && hasSubmissionData
                          ? Math.round((submittedCount / totalStudents) * 100)
                          : 0;
                        return (
                          <View key={`progress-${activity.id}`} style={styles.submissionItem}>
                            <View style={styles.submissionTopRow}>
                              <Text style={styles.activityTitle} numberOfLines={2}>{activity.title}</Text>
                              {hasSubmissionData ? (
                                <Text style={styles.submissionPercent}>{percentage}%</Text>
                              ) : (
                                <Text style={styles.submissionPending}>No data</Text>
                              )}
                            </View>
                            {hasSubmissionData && totalStudents > 0 ? (
                              <>
                                <View style={styles.progressTrack}>
                                  <View style={[styles.progressFill, { width: `${percentage}%` }]} />
                                </View>
                                <Text style={styles.submissionMeta}>
                                  {submittedCount} of {totalStudents} students submitted · {totalStudents - submittedCount} not yet submitted
                                </Text>
                              </>
                            ) : (
                              <Text style={styles.submissionMeta}>
                                {totalStudents === 0
                                  ? "No students are enrolled in this classroom yet."
                                  : "Submission progress is updated from student turn-ins."}
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>}

                    <View style={[styles.postsRow, isInstructor && styles.instructorPostsRow]}>
                      {/* POSTED ACTIVITIES */}
                      <View style={[styles.dashboardCard, styles.activitiesFeatureCard, isInstructor && styles.instructorActivitiesFeatureCard, !isInstructor && styles.studentDashboardActivitiesCard]}>
                        <View style={styles.dashboardSectionHeader}>
                          <View style={styles.dashboardCardHeader}>
                            <Feather name="clipboard" size={19} color="#6D28D9" />
                            <Text style={styles.dashboardCardTitle}>Posted Activities</Text>
                          </View>
                          {isInstructor && (
                            <Pressable style={styles.postActionButton} onPress={() => setActivityModalVisible(true)}>
                              <Feather name="plus" size={14} color="#FFFFFF" />
                              <Text style={styles.postActionText}>Create</Text>
                            </Pressable>
                          )}
                        </View>
                        <Text style={styles.sectionCount}>{postedActivities.length} activities</Text>
                        {postedActivities.length === 0 ? (
                          <View style={styles.dashboardEmpty}>
                            <View style={styles.dashboardEmptyIcon}>
                              <Feather name="clipboard" size={27} color="#A78BFA" />
                            </View>
                            <Text style={styles.dashboardEmptyTitle}>No activities posted yet</Text>
                            <Text style={styles.dashboardEmptyText}>
                              Assignments, quizzes, and other classroom activities posted by the instructor will appear here.
                            </Text>
                          </View>
                        ) : postedActivities.map((activity) => (
                          <Pressable
                            key={activity.id}
                            style={styles.activityCard}
                            onPress={() => openActivity(activity)}
                            accessibilityRole="button"
                            accessibilityLabel={`Open activity ${activity.title}`}
                          >
                            <View style={styles.activityIcon}>
                              <Feather name="file-text" size={19} color="#6D28D9" />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.activityTitle}>{activity.title}</Text>
                              <Text style={styles.activityDescription}>
                                {activity.description || "Class activity"}
                                {activity.due_date ? `\nDue: ${new Date(activity.due_date).toLocaleDateString()}` : ""}
                              </Text>
                              {activity.attachment_original_name ? (
                                <View style={styles.activityAttachmentButton}>
                                  <Feather name="paperclip" size={13} color="#6D28D9" />
                                  <Text style={styles.activityAttachmentText} numberOfLines={1}>
                                    {activity.attachment_original_name} · Tap to view details
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                          </Pressable>
                        ))}
                      </View>
                    </View>


                  </View>

                  {/* RIGHT COLUMN: GRADED / COMPLETED ACTIVITIES ONLY */}
                  {!isInstructor && <View style={[styles.dashboardRightColumn, styles.studentDashboardRightColumn]}>
                    <View style={[styles.dashboardCard, styles.studentDashboardCompletedCard]}>
                      <View style={styles.dashboardSectionHeader}>
                        <View style={styles.dashboardCardHeader}>
                          <Feather name="check-circle" size={19} color="#16A34A" />
                          <Text style={styles.dashboardCardTitle}>Completed Activities</Text>
                        </View>
                        <Text style={styles.sectionCount}>{completedActivities.length} graded</Text>
                      </View>
                      {completedActivities.length === 0 ? (
                        <View style={styles.dashboardEmpty}>
                          <View style={styles.completedEmptyIcon}>
                            <Feather name="check-circle" size={26} color="#16A34A" />
                          </View>
                          <Text style={styles.dashboardEmptyTitle}>No graded activities yet</Text>
                          <Text style={styles.dashboardEmptyText}>Activities you submit will appear here after your instructor checks your work and gives you a grade.</Text>
                        </View>
                      ) : completedActivities.map((activity) => (
                        <View key={`completed-${activity.id}`} style={styles.activityCard}>
                          <View style={styles.completedIcon}>
                            <Feather name="check" size={19} color="#16A34A" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.activityTitle}>{activity.title}</Text>
                            <Text style={styles.activityDescription}>
                              Grade: {activity.my_submission?.grade ?? "Graded"}
                            </Text>
                            {!!activity.my_submission?.feedback && (
                              <Text style={styles.activityDescription}>Feedback: {activity.my_submission.feedback}</Text>
                            )}
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>}
                </View>
              </>
            )}

            {/* NOTIFICATIONS */}
            {activePanel === "notifications" && (
              <View style={styles.contentPanel}>
                <View style={styles.inboxHeadingRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pageTitle}>Notifications</Text>

                  </View>
                  {notificationCount > 0 && (
                    <Pressable style={styles.markReadButton} onPress={markAllNotificationsRead}>
                      <Text style={styles.markReadText}>Mark all as read</Text>
                    </Pressable>
                  )}
                </View>

                {notificationsLoading && notifications.length === 0 ? (
                  <View style={styles.emptyFiles}>
                    <ActivityIndicator size="large" color="#6D28D9" />
                    <Text style={styles.emptyTitle}>Loading notifications...</Text>
                  </View>
                ) : notificationError && notifications.length === 0 ? (
                  <View style={styles.emptyFiles}>
                    <Feather name="alert-circle" size={34} color="#DC2626" />
                    <Text style={styles.emptyTitle}>Notifications couldn't be loaded</Text>
                    <Text style={styles.emptyDescription}>{notificationError}</Text>
                    <Pressable style={styles.markReadButton} onPress={() => void loadNotifications()}>
                      <Text style={styles.markReadText}>Try again</Text>
                    </Pressable>
                  </View>
                ) : notifications.length === 0 ? (
                  <View style={styles.emptyFiles}>
                    <Feather name="bell" size={34} color="#7C3AED" />
                    <Text style={styles.emptyTitle}>You're all caught up!</Text>

                  </View>
                ) : (
                  <>
                  {!!notificationError && (
                    <Text style={styles.notificationLoadWarning}>{notificationError}</Text>
                  )}
                  {notifications.map((item) => (
                    <Pressable
                      key={item.id}
                      style={[
                        styles.notificationRow,
                        !item.read_at && styles.notificationRowUnread,
                      ]}
                      onPress={() => void openNotificationDetails(item)}
                    >
                      <View style={styles.notificationIcon}>
                        <Feather
                          name={
                            item.data?.event_type === "grade" ? "award" :
                            item.data?.event_type === "announcement" ? "bell" :
                            (item.data?.event_type === "material" || item.data?.event_type === "file") ? "file" : "clipboard"
                          }
                          size={18}
                          color="#6D28D9"
                        />
                      </View>
                      <View style={styles.notificationTextWrap}>
                        <View style={styles.notificationTitleRow}>
                          <Text style={styles.notificationTitle}>{item.data?.title || "Classroom update"}</Text>
                          {!item.read_at && <View style={styles.unreadDot} />}
                        </View>
                        <Text style={styles.notificationMessage}>{item.data?.message || "There is a new classroom update."}</Text>
                        <Text style={styles.notificationDate}>
                          {item.created_at ? new Date(item.created_at).toLocaleString() : item.data?.created_at ? new Date(item.data.created_at).toLocaleString() : ""}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                  </>
                )}
              </View>
            )}

            {/* PRIVATE MESSAGE INBOX */}
            {activePanel === "messages" && (
              <View style={styles.contentPanel}>
                <View style={styles.inboxHeadingRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pageTitle}>Messages</Text>

                  </View>
                  <Pressable style={styles.newGroupChatButton} onPress={() => void openCreateGroupChat()}>
                    <Feather name="users" size={15} color="#FFFFFF" />
                    <Text style={styles.newGroupChatButtonText}>New group chat</Text>
                  </Pressable>
                </View>

                {groupConversations.map((group) => (
                  <Pressable
                    key={`group-${group.id}`}
                    style={styles.conversationRow}
                    onPress={() => void openGroupConversation(group)}
                  >
                    <View style={[styles.smallAvatar, { backgroundColor: "#F0E9FF" }]}>
                      <Feather name="users" size={17} color="#6D28D9" />
                    </View>
                    <View style={styles.conversationDetails}>
                      <Text style={styles.conversationName}>{group.name}</Text>
                      <Text style={styles.conversationPreview} numberOfLines={1}>
                        {group.latest_message?.body || `${group.members?.length || 0} members`}
                      </Text>
                    </View>
                    <View style={styles.conversationMeta}>
                      <Text style={styles.conversationTime}>
                        {group.latest_message?.created_at ? new Date(group.latest_message.created_at).toLocaleDateString() : ""}
                      </Text>
                    </View>
                  </Pressable>
                ))}

                {conversations.length === 0 && groupConversations.length === 0 ? (
                  <View style={styles.emptyFiles}>
                    <Feather name="message-circle" size={34} color="#7C3AED" />
                    <Text style={styles.emptyTitle}>No conversations yet</Text>
                    <Text style={styles.emptyDescription}>Open People and select a classmate or instructor to start a private conversation.</Text>
                  </View>
                ) : (
                  conversations.map((conversation) => (
                    <Pressable
                      key={conversation.user.id}
                      style={styles.conversationRow}
                      onPress={() => conversation.user && void openConversation(conversation.user)}
                    >
                      <View style={styles.smallAvatar}>
                        <Text style={styles.smallAvatarText}>
                          {(conversation.user.name || conversation.user.email || "U").charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.conversationDetails}>
                        <Text style={styles.conversationName}>{conversation.user.name || conversation.user.email || "Class member"}</Text>
                        <Text style={styles.conversationPreview} numberOfLines={1}>
                          {conversation.latest_message?.body || "Start a conversation"}
                        </Text>
                      </View>
                      <View style={styles.conversationMeta}>
                        {!!conversation.unread_count && (
                          <View style={styles.conversationUnreadBadge}>
                            <Text style={styles.conversationUnreadText}>{conversation.unread_count}</Text>
                          </View>
                        )}
                        <Text style={styles.conversationTime}>
                          {conversation.latest_message?.created_at ? new Date(conversation.latest_message.created_at).toLocaleDateString() : ""}
                        </Text>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            )}

            {/* CLASS MATERIALS */}
            {activePanel === "materials" && selectedSubject && (
              <>
                <View style={styles.subjectHeader}>
                  <View style={styles.classroomTitleRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.pageTitle}>
                        {selectedSubject.class_name}
                      </Text>
                      <Text style={styles.subjectSubtitle}>
                        {selectedSubject.subject} · {selectedSubject.section} ·{" "}
                        {selectedSubject.level}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.filesPanel}>
                  <View style={styles.filesHeadingRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.filesTitle}>Class Materials</Text>
                      <Text style={styles.filesSubtitle}>
                        Documents shared in {selectedSubject.class_name}
                      </Text>
                    </View>

                    {isInstructor && (
                      <Pressable
                        style={[
                          styles.uploadButton,
                          uploading && styles.disabledButton,
                        ]}
                        onPress={uploadMaterial}
                        disabled={uploading}
                      >
                        {uploading ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : (
                          <View style={styles.uploadButtonContent}>
                            <Feather name="upload" size={15} color="#FFFFFF" />
                            <Text style={styles.uploadButtonText}>
                              Upload file
                            </Text>
                          </View>
                        )}
                      </Pressable>
                    )}
                  </View>

                  <View style={styles.materialsDivider} />

                  <View style={styles.materialSummary}>
                    <View style={styles.summaryIcon}>
                      <Feather name="folder" size={19} color="#6D28D9" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.summaryTitle}>
                        {materials.length}{" "}
                        {materials.length === 1 ? "document" : "documents"}
                      </Text>
                      <Text style={styles.summarySubtitle}>
                        {isInstructor
                          ? "Your uploaded classroom study materials"
                          : "Study documents uploaded by your instructor"}
                      </Text>
                    </View>
                  </View>

                  {materialsLoading ? (
                    <View style={styles.emptyFiles}>
                      <ActivityIndicator color="#6D28D9" size="large" />
                      <Text style={styles.muted}>
                        Loading classroom documents...
                      </Text>
                    </View>
                  ) : materials.length === 0 ? (
                    <View style={styles.emptyFiles}>
                      <Feather name="file-text" size={40} color="#A78BFA" />
                      <Text style={styles.emptyTitle}>
                        No documents uploaded yet
                      </Text>
                      <Text style={styles.emptyDescription}>
                        {isInstructor
                          ? "Upload your first PDF, Word document, PowerPoint, or text file. Students in this classroom will be able to study from it."
                          : "Your instructor has not uploaded any study materials to this classroom yet. Documents will appear here when they are shared."}
                      </Text>

                      {isInstructor && (
                        <Pressable
                          style={styles.emptyUploadButton}
                          onPress={uploadMaterial}
                          disabled={uploading}
                        >
                          <Feather name="upload" size={15} color="#FFFFFF" />
                          <Text style={styles.emptyUploadText}>
                            Upload first document
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  ) : (
                    <View style={styles.materialList}>
                      {materials.map((material, index) => (
                        <View key={material.id} style={styles.materialCard}>
                          <View style={styles.materialTopRow}>
                            <View style={styles.materialFileIcon}>
                              <Feather
                                name="file-text"
                                size={23}
                                color="#6D28D9"
                              />
                            </View>

                            <View style={styles.materialInfo}>
                              <Text
                                style={styles.materialName}
                                numberOfLines={2}
                              >
                                {material.original_name}
                              </Text>
                              <Text style={styles.materialDate}>
                                {material.created_at
                                  ? new Date(
                                      material.created_at
                                    ).toLocaleDateString()
                                  : "Class material"}
                                {material.file_size
                                  ? ` · ${(material.file_size / 1024).toFixed(0)} KB`
                                  : ""}
                              </Text>
                            </View>

                            <View style={styles.documentNumber}>
                              <Text style={styles.documentNumberText}>
                                {index + 1}
                              </Text>
                            </View>
                          </View>

                          <Pressable
                            style={[styles.activityFilePicker, { marginTop: 12, marginBottom: 12 }]}
                            onPress={() => openMaterialFile(material)}
                          >
                            <Feather name="external-link" size={16} color="#6D28D9" />
                            <Text style={styles.activityFilePickerText}>Open / download {material.original_name}</Text>
                          </Pressable>

                          <View style={styles.materialDivider} />

                          <View style={styles.studyToolsHeader}>
                            <Feather
                              name="book-open"
                              size={14}
                              color="#6D28D9"
                            />
                            <Text style={styles.materialToolsLabel}>
                              Study this document
                            </Text>
                          </View>

                          <View style={styles.materialActions}>
                            <Pressable
                              style={styles.questionButton}
                              onPress={() =>
                                openMaterialAI(material, "questions")
                              }
                            >
                              <Feather
                                name="help-circle"
                                size={15}
                                color="#6D28D9"
                              />
                              <Text style={styles.questionButtonText}>
                                Generate Q&A
                              </Text>
                            </Pressable>

                            <Pressable
                              style={styles.quizButton}
                              onPress={() =>
                                openMaterialAI(material, "quiz")
                              }
                            >
                              <Feather
                                name="check-square"
                                size={15}
                                color="#FFFFFF"
                              />
                              <Text style={styles.quizButtonText}>
                                Practice Quiz
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </>
            )}

            {/* PEOPLE: choose a room here; only its members are shown below. */}
            {activePanel === "people" && selectedSubject && (
              <View style={styles.contentPanel}>
                <Text style={styles.pageTitle}>People</Text>

                <View style={{ marginTop: 16, marginBottom: 18 }}>
                  <Text style={styles.subheading}>Your rooms</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
                    {displayClasses.map((room) => (
                      <Pressable
                        key={`people-room-${room.id}`}
                        onPress={() => selectSubject(room, "people")}
                        style={[
                          styles.subjectSideItem,
                          { minWidth: 150, maxWidth: 260, paddingHorizontal: 14, paddingVertical: 11 },
                          selectedSubjectId === room.id && styles.subjectSideItemActive,
                        ]}
                      >
                        <Feather name="book" size={15} color="#7C3AED" />
                        <Text style={styles.subjectSideText} numberOfLines={1}>
                          {room.class_name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>

                <Text style={styles.subjectSubtitle}>
                  Members of {selectedSubject.class_name}
                </Text>

                {members.length === 0 ? (
                  <Text style={styles.sidebarHint}>No members found.</Text>
                ) : (
                  members.map((member) => (
                    <View key={member.id} style={styles.largePersonRow}>
                      <View style={styles.smallAvatar}>
                        <Text style={styles.smallAvatarText}>
                          {(member.name || member.email || "U")
                            .charAt(0)
                            .toUpperCase()}
                        </Text>
                      </View>

                      <View style={styles.personDetails}>
                        <Text style={styles.personName}>
                          {member.name || "Class member"}
                        </Text>
                        <Text style={styles.creatorLabel}>
                          {Number(member.id) ===
                          Number(selectedSubject.user_id)
                            ? "Instructor"
                            : Number(member.id) === Number(user?.id)
                              ? "You · Student"
                              : "Student"}
                        </Text>
                      </View>

                      {member.id !== user?.id && (
                        <Pressable
                          style={styles.messageIconButton}
                          onPress={() => openPrivateChat(member)}
                        >
                          <Feather
                            name="message-circle"
                            size={17}
                            color="#6D28D9"
                          />
                        </Pressable>
                      )}
                    </View>
                  ))
                )}
              </View>
            )}

            {/* SETTINGS - ACCOUNT PROFILE AND NOTIFICATION PREFERENCES */}
            {activePanel === "settings" && (
              <View style={[styles.contentPanel, styles.settingsPage]}>
                <View style={styles.settingsSectionCard}>
                  <Text style={styles.settingsSectionTitle}>Profile</Text>
                  <Text style={styles.settingsFieldLabel}>Profile picture</Text>
                  <View style={styles.settingsProfileRow}>
                    <View style={styles.settingsAvatar}>
                      <Text style={styles.settingsAvatarText}>{(user?.name || user?.email || "U").charAt(0).toUpperCase()}</Text>
                    </View>
                    <Pressable onPress={() => router.push("/profile")}>
                      <Text style={styles.settingsLink}>Change</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.settingsFieldLabel}>Account settings</Text>
                  <Text style={styles.settingsDescription}>Manage your Classora account information and sign-in details.</Text>
                  <Pressable style={styles.settingsInlineAction} onPress={() => router.push("/profile")}>
                    <Text style={styles.settingsLink}>Manage account</Text>
                  </Pressable>
                  <Text style={styles.settingsFieldLabel}>Name</Text>
                  <Text style={styles.settingsDescription}>{user?.name || "Your name has not been added yet."}</Text>
                  <Pressable style={styles.settingsInlineAction} onPress={() => router.push("/profile")}>
                    <Text style={styles.settingsLink}>Change name</Text>
                  </Pressable>
                  <Text style={styles.settingsDescription}>To update your name and profile information, open your account profile.</Text>
                </View>

                <View style={styles.settingsSectionCard}>
                  <Text style={styles.settingsSectionTitle}>Notifications</Text>
                  <Text style={styles.settingsSubheading}>Email</Text>
                  <Text style={styles.settingsDescription}>These settings apply to the notifications you receive by email.</Text>
                  <View style={styles.settingsPreferenceRow}>
                    <Text style={styles.settingsPreferenceLabel}>Allow email notifications</Text>
                    <Pressable accessibilityRole="switch" accessibilityState={{ checked: emailNotificationsEnabled }} onPress={() => setEmailNotificationsEnabled(v => !v)} style={[styles.settingsSwitch, emailNotificationsEnabled && styles.settingsSwitchOn]}>
                      <View style={[styles.settingsSwitchThumb, emailNotificationsEnabled && styles.settingsSwitchThumbOn]} />
                    </Pressable>
                  </View>
                  <Text style={styles.settingsSubheading}>Comments</Text>
                  <View style={styles.settingsPreferenceRow}>
                    <Text style={styles.settingsPreferenceLabel}>Comments on your posts</Text>
                    <Pressable accessibilityRole="switch" accessibilityState={{ checked: postCommentsEnabled }} onPress={() => setPostCommentsEnabled(v => !v)} style={[styles.settingsSwitch, postCommentsEnabled && styles.settingsSwitchOn]}>
                      <View style={[styles.settingsSwitchThumb, postCommentsEnabled && styles.settingsSwitchThumbOn]} />
                    </Pressable>
                  </View>
                  <View style={styles.settingsPreferenceRow}>
                    <Text style={styles.settingsPreferenceLabel}>Comments that mention you</Text>
                    <Pressable accessibilityRole="switch" accessibilityState={{ checked: mentionNotificationsEnabled }} onPress={() => setMentionNotificationsEnabled(v => !v)} style={[styles.settingsSwitch, mentionNotificationsEnabled && styles.settingsSwitchOn]}>
                      <View style={[styles.settingsSwitchThumb, mentionNotificationsEnabled && styles.settingsSwitchThumbOn]} />
                    </Pressable>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>

      {/* CREATE / JOIN MENU */}
      {plusMenuOpen && (
        <View style={styles.quickActionMenu}>
          <Pressable
            style={styles.quickActionItem}
            onPress={() => {
              setPlusMenuOpen(false);
              router.push("/create-room");
            }}
          >
            <Text style={styles.quickActionText}>＋ Create room</Text>
          </Pressable>

          <View style={styles.menuDivider} />

          <Pressable
            style={styles.quickActionItem}
            onPress={() => {
              setPlusMenuOpen(false);
              router.push("/join-room");
            }}
          >
            <Text style={styles.quickActionText}>↗ Join room</Text>
          </Pressable>
        </View>
      )}

      <Pressable
        style={styles.floatingAddButton}
        onPress={() => setPlusMenuOpen(!plusMenuOpen)}
      >
        <Text style={styles.floatingAddButtonText}>
          {plusMenuOpen ? "×" : "＋"}
        </Text>
      </Pressable>

      {/* ROOM CARD ACTIONS */}
      <Modal visible={!!roomMenuClassroom && !editRoomVisible} transparent animationType="fade" onRequestClose={() => setRoomMenuClassroom(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setRoomMenuClassroom(null)}>
          <Pressable style={styles.roomActionsModal} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle} numberOfLines={1}>{roomMenuClassroom?.class_name}</Text>
                <Text style={styles.modalSubtitle}>{Number(roomMenuClassroom?.user_id) === Number(user?.id) ? "Room creator" : "Joined classroom"}</Text>
              </View>
              <Pressable onPress={() => setRoomMenuClassroom(null)}><Feather name="x" size={22} color="#625A70" /></Pressable>
            </View>
            {roomMenuClassroom && Number(roomMenuClassroom.user_id) === Number(user?.id) ? (
              <>
                <Pressable style={styles.roomActionRow} onPress={() => { const room = roomMenuClassroom; setRoomMenuClassroom(null); void shareClassroom(room); }}><Feather name="share-2" size={18} color="#6D28D9" /><Text style={styles.roomActionText}>Share invite</Text></Pressable>
                <Pressable style={styles.roomActionRow} onPress={() => { const room = roomMenuClassroom; setRoomMenuClassroom(null); void copyClassCode(room); }}><Feather name="copy" size={18} color="#6D28D9" /><Text style={styles.roomActionText}>Copy class code</Text></Pressable>
                <Pressable style={styles.roomActionRow} onPress={() => openEditRoom(roomMenuClassroom)}><Feather name="edit-3" size={18} color="#6D28D9" /><Text style={styles.roomActionText}>Edit classroom</Text></Pressable>
              </>
            ) : roomMenuClassroom ? (
              <>
                <Pressable style={styles.roomActionRow} onPress={() => unenrollSubject(roomMenuClassroom!)}><Feather name="log-out" size={18} color="#DC2626" /><Text style={[styles.roomActionText, { color: "#DC2626" }]}>Unenroll</Text></Pressable>
                <Pressable style={styles.roomActionRow} onPress={() => reportRoom(roomMenuClassroom!)}><Feather name="flag" size={18} color="#8B5CF6" /><Text style={styles.roomActionText}>Report abuse</Text></Pressable>
                <Pressable style={styles.roomActionRow} onPress={() => hideJoinedRoom(roomMenuClassroom!)}><Feather name="eye-off" size={18} color="#6D28D9" /><Text style={styles.roomActionText}>Hide</Text></Pressable>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* EDIT CLASSROOM */}
      <Modal visible={editRoomVisible} transparent animationType="fade" onRequestClose={() => setEditRoomVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.roomEditModal}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}><Text style={styles.modalTitle}>Edit classroom</Text><Text style={styles.modalSubtitle}>Update the room details.</Text></View>
              <Pressable onPress={() => { setEditRoomVisible(false); setRoomMenuClassroom(null); }}><Feather name="x" size={22} color="#625A70" /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingTop: 14 }}>
              <Text style={styles.roomEditLabel}>Classroom name</Text><TextInput value={editRoomName} onChangeText={setEditRoomName} style={styles.formInput} placeholder="Classroom name" />
              <Text style={styles.roomEditLabel}>Subject</Text><TextInput value={editRoomSubject} onChangeText={setEditRoomSubject} style={styles.formInput} placeholder="Subject" />
              <Text style={styles.roomEditLabel}>Year / Level</Text><TextInput value={editRoomLevel} onChangeText={setEditRoomLevel} style={styles.formInput} placeholder="Year or level" />
              <Text style={styles.roomEditLabel}>Section</Text><TextInput value={editRoomSection} onChangeText={setEditRoomSection} style={styles.formInput} placeholder="Section" />
              <Text style={styles.roomEditLabel}>Description</Text><TextInput value={editRoomDescription} onChangeText={setEditRoomDescription} style={[styles.formInput, { minHeight: 86, textAlignVertical: "top" }]} placeholder="Classroom description" multiline />
            </ScrollView>
            <View style={styles.roomEditButtons}>
              <Pressable style={styles.postCancelButton} onPress={() => { setEditRoomVisible(false); setRoomMenuClassroom(null); }}><Text style={styles.postCancelText}>Cancel</Text></Pressable>
              <Pressable style={[styles.primaryButton, roomEditSaving && { opacity: 0.6 }]} disabled={roomEditSaving} onPress={saveRoomEdits}><Text style={styles.primaryButtonText}>{roomEditSaving ? "Saving..." : "Save changes"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* PRIVATE MESSAGE MODAL */}
      <Modal
        visible={!!chatRecipient || !!selectedGroupConversation}
        transparent
        animationType="fade"
        onRequestClose={() => { setChatRecipient(null); setSelectedGroupConversation(null); }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.chatModal}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{selectedGroupConversation ? selectedGroupConversation.name : "Private message"}</Text>
                <Text style={styles.modalSubtitle}>
                  {selectedGroupConversation
                    ? `${selectedGroupConversation.members?.length || 0} members`
                    : chatRecipient?.name || chatRecipient?.email}
                </Text>
              </View>

              <View style={styles.chatCallActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Start audio call"
                  style={styles.chatCallButton}
                  onPress={() => void startChatCall(false)}
                >
                  <Feather name="phone" size={17} color="#6D28D9" />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Start video call"
                  style={styles.chatCallButton}
                  onPress={() => void startChatCall(true)}
                >
                  <Feather name="video" size={18} color="#6D28D9" />
                </Pressable>
                <Pressable onPress={() => { setChatRecipient(null); setSelectedGroupConversation(null); }}>
                  <Text style={styles.closeButton}>×</Text>
                </Pressable>
              </View>
            </View>

            <ScrollView
              style={styles.chatMessages}
              contentContainerStyle={styles.chatMessagesContent}
            >
              {messagesLoading ? (
                <ActivityIndicator color="#6D28D9" style={{ marginTop: 24 }} />
              ) : activeChatMessages.length === 0 ? (
                <Text style={styles.chatEmpty}>
                  {selectedGroupConversation ? "Start the group conversation." : "Start a private conversation."}
                </Text>
              ) : (
                activeChatMessages.map((message) => (
                  <View
                    key={message.id}
                    style={[
                      styles.chatBubble,
                      message.senderId === user?.id && styles.myChatBubble,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chatBubbleText,
                        message.senderId === user?.id &&
                          styles.myChatBubbleText,
                      ]}
                    >
                      {message.text}
                    </Text>
                    <Text
                      style={[
                        styles.chatTime,
                        message.senderId === user?.id && styles.myChatTime,
                      ]}
                    >
                      {message.createdAt}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>

            <View style={styles.chatComposer}>
              <TextInput
                value={messageDraft}
                onChangeText={setMessageDraft}
                placeholder="Write a message..."
                placeholderTextColor="#9A93A6"
                multiline
                style={styles.chatInput}
              />

              <Pressable
                style={styles.sendMessageButton}
                onPress={sendPrivateMessage}
                disabled={!messageDraft.trim() || sendingMessage}
              >
                <Text style={styles.sendMessageText}>{sendingMessage ? "Sending..." : "Send"}</Text>
              </Pressable>
            </View>

          </View>
        </View>
      </Modal>

      {/* CREATE GROUP CHAT MODAL */}
      <Modal
        visible={groupCreateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setGroupCreateModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.groupCreateModal}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>New group chat</Text>
                <Text style={styles.modalSubtitle}>Choose people from your classrooms.</Text>
              </View>
              <Pressable onPress={() => setGroupCreateModalVisible(false)}>
                <Text style={styles.closeButton}>×</Text>
              </Pressable>
            </View>
            <TextInput
              value={newGroupName}
              onChangeText={setNewGroupName}
              placeholder="Group name"
              placeholderTextColor="#9A93A6"
              style={styles.formInput}
              maxLength={100}
            />
            <Text style={styles.groupSelectLabel}>Add members</Text>
            <ScrollView style={styles.groupContactsList}>
              {groupContacts.map((contact) => {
                const contactId = Number(contact.id);
                const selected = selectedGroupContactIds.includes(contactId);
                return (
                  <Pressable
                    key={contactId}
                    style={styles.groupContactRow}
                    onPress={() => toggleGroupContact(contactId)}
                  >
                    <View style={styles.smallAvatar}>
                      <Text style={styles.smallAvatarText}>
                        {(contact.name || contact.email || "U").charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.conversationName}>{contact.name || contact.email}</Text>
                    <Feather name={selected ? "check-circle" : "circle"} size={20} color={selected ? "#6D28D9" : "#A8A1B2"} />
                  </Pressable>
                );
              })}
              {groupContacts.length === 0 && <Text style={styles.emptyDescription}>No classroom members are available to add.</Text>}
            </ScrollView>
            <View style={styles.groupCreateFooter}>
              <Pressable style={styles.postCancelButton} onPress={() => setGroupCreateModalVisible(false)}>
                <Text style={styles.postCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.sendMessageButton, selectedGroupContactIds.length === 0 && { opacity: 0.5 }]}
                disabled={selectedGroupContactIds.length === 0}
                onPress={() => void createGroupChat()}
              >
                <Text style={styles.sendMessageText}>Create group</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ALL ANNOUNCEMENTS MODAL */}
      <Modal visible={showAllAnnouncements} transparent animationType="fade" onRequestClose={() => setShowAllAnnouncements(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.allAnnouncementsModal}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>All announcements</Text>
                <Text style={styles.modalSubtitle}>{selectedSubject?.class_name} · {announcements.length} posted</Text>
              </View>
              <Pressable onPress={() => setShowAllAnnouncements(false)} accessibilityRole="button" accessibilityLabel="Close announcements">
                <Text style={styles.closeButton}>×</Text>
              </Pressable>
            </View>
            <ScrollView style={styles.allAnnouncementsScroll} contentContainerStyle={styles.allAnnouncementsContent} showsVerticalScrollIndicator>
              {announcements.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.postedAnnouncement}
                  onPress={() => setSelectedAnnouncement(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`View announcement: ${item.title}`}
                >
                  <Text style={styles.announcementTitle}>{item.title}</Text>
                  <Text style={styles.announcementBody}>{item.body}</Text>
                  <Text style={styles.announcementMeta}>{item.user?.name || "Instructor"}{item.created_at ? ` · ${new Date(item.created_at).toLocaleString()}` : ""}</Text>
                  <Text style={styles.viewAnnouncementHint}>Tap to view announcement</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.allAnnouncementsFooter}>
              <Pressable style={styles.postCancelButton} onPress={() => setShowAllAnnouncements(false)}>
                <Text style={styles.postCancelText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ANNOUNCEMENT DETAIL MODAL - available to both instructors and students */}
      <Modal
        visible={!!selectedAnnouncement}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedAnnouncement(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.announcementDetailModal}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Announcement</Text>
                <Text style={styles.modalSubtitle}>
                  {selectedSubject?.class_name || classroom?.class_name || "Classroom"}
                </Text>
              </View>
              <Pressable
                onPress={() => setSelectedAnnouncement(null)}
                accessibilityRole="button"
                accessibilityLabel="Close announcement"
              >
                <Feather name="x" size={22} color="#6B6475" />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ paddingBottom: 12 }}>
              <Text style={styles.announcementDetailTitle}>{selectedAnnouncement?.title}</Text>
              <Text style={styles.announcementDetailBody}>{selectedAnnouncement?.body}</Text>
              <Text style={styles.announcementDetailMeta}>
                Posted by {selectedAnnouncement?.user?.name || "Instructor"}
                {selectedAnnouncement?.created_at
                  ? ` · ${new Date(selectedAnnouncement.created_at).toLocaleString()}`
                  : ""}
              </Text>
            </ScrollView>
            <View style={styles.allAnnouncementsFooter}>
              <Pressable style={styles.postCancelButton} onPress={() => setSelectedAnnouncement(null)}>
                <Text style={styles.postCancelText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* CREATE ANNOUNCEMENT MODAL */}
      <Modal visible={announcementModalVisible} transparent animationType="fade" onRequestClose={() => setAnnouncementModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.postModal}>
            <View style={styles.modalHeader}>
              <View><Text style={styles.modalTitle}>Create announcement</Text><Text style={styles.modalSubtitle}>{selectedSubject?.class_name}</Text></View>
              <Pressable onPress={() => setAnnouncementModalVisible(false)}><Text style={styles.closeButton}>×</Text></Pressable>
            </View>
            <Text style={styles.formLabel}>Title <Text style={styles.requiredFieldNote}>(required)</Text></Text>
            <TextInput value={announcementTitle} onChangeText={setAnnouncementTitle} placeholder="Enter announcement title" style={styles.postInput} maxLength={150} returnKeyType="next" />
            <Text style={styles.formLabel}>Message <Text style={styles.requiredFieldNote}>(required)</Text></Text>
            <TextInput value={announcementBody} onChangeText={setAnnouncementBody} placeholder="Write an announcement for your students..." multiline textAlignVertical="top" style={[styles.postInput, styles.postTextArea]} />
            <Text style={styles.announcementFormHint}>Add both a title and a message before publishing.</Text>
            <View style={styles.postModalActions}>
              <Pressable style={styles.postCancelButton} onPress={() => setAnnouncementModalVisible(false)}><Text style={styles.postCancelText}>Cancel</Text></Pressable>
              <Pressable style={[styles.postSubmitButton, (!announcementTitle.trim() || !announcementBody.trim() || savingPost) && styles.postSubmitDisabled]} onPress={createAnnouncement} disabled={savingPost || !announcementTitle.trim() || !announcementBody.trim()}><Text style={styles.postSubmitText}>{savingPost ? "Publishing..." : "Publish announcement"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* CREATE ACTIVITY MODAL */}
      <Modal visible={activityModalVisible} transparent animationType="fade" onRequestClose={() => setActivityModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.postModal}>
            <View style={styles.modalHeader}>
              <View><Text style={styles.modalTitle}>{selectedActivity ? "Edit activity" : "Create activity"}</Text><Text style={styles.modalSubtitle}>{selectedSubject?.class_name}</Text></View>
              <Pressable onPress={() => { setActivityModalVisible(false); setSelectedActivity(null); setActivityAttachment(null); setRemoveExistingAttachment(false); }}><Text style={styles.closeButton}>×</Text></Pressable>
            </View>
            <Text style={styles.formLabel}>Activity title</Text>
            <TextInput value={activityTitle} onChangeText={setActivityTitle} placeholder="e.g. Chapter 1 Assignment" style={styles.postInput} maxLength={150} />
            <Text style={styles.formLabel}>Instructions</Text>
            <TextInput value={activityDescription} onChangeText={setActivityDescription} placeholder="Describe what students need to do..." multiline textAlignVertical="top" style={[styles.postInput, styles.postTextArea]} />
            <Text style={styles.formLabel}>Due date (optional, YYYY-MM-DD)</Text>
            <TextInput value={activityDueDate} onChangeText={setActivityDueDate} placeholder="2026-12-20" style={styles.postInput} autoCapitalize="none" />
            <Text style={styles.formLabel}>Attach activity file (optional)</Text>
            <Pressable style={styles.activityFilePicker} onPress={pickActivityAttachment}>
              <Feather name="upload-cloud" size={17} color="#6D28D9" />
              <Text style={styles.activityFilePickerText}>
                {activityAttachment ? "Choose a different file" : "Choose PDF, Word, PowerPoint, or image"}
              </Text>
            </Pressable>
            {selectedActivity?.attachment_original_name && !activityAttachment && !removeExistingAttachment ? (
              <View style={styles.selectedActivityFile}>
                <Feather name="paperclip" size={16} color="#6D28D9" />
                <Text style={styles.selectedActivityFileName} numberOfLines={1}>{selectedActivity.attachment_original_name}</Text>
                <Pressable onPress={() => setRemoveExistingAttachment(true)} accessibilityLabel="Remove existing attachment">
                  <Feather name="trash-2" size={17} color="#DC2626" />
                </Pressable>
              </View>
            ) : null}
            {removeExistingAttachment ? <Text style={styles.activityFileHint}>The existing attachment will be removed when you save.</Text> : null}
            {activityAttachment ? (
              <View style={styles.selectedActivityFile}>
                <Feather name="file-text" size={16} color="#6D28D9" />
                <Text style={styles.selectedActivityFileName} numberOfLines={1}>{activityAttachment.name}</Text>
                <Pressable onPress={() => setActivityAttachment(null)} accessibilityLabel="Remove attachment">
                  <Feather name="x-circle" size={18} color="#9B92A8" />
                </Pressable>
              </View>
            ) : (
              <Text style={styles.activityFileHint}>Maximum file size: 20 MB. Students can open the attached file from the posted activity.</Text>
            )}
           <View style={styles.postModalActions}>
  <Pressable
    style={styles.postCancelButton}
    onPress={() => {
      setActivityModalVisible(false);
      setSelectedActivity(null);
      setActivityAttachment(null);
      setRemoveExistingAttachment(false);
    }}
  >
    <Text style={styles.postCancelText}>Cancel</Text>
  </Pressable>

  <Pressable
    style={[styles.postSubmitButton, savingPost && { opacity: 0.5 }]}
    onPress={selectedActivity ? updateActivity : createActivity}
    disabled={savingPost}
  >
    <Text style={styles.postSubmitText}>
      {savingPost ? "Saving..." : selectedActivity ? "Save changes" : "Publish activity"}
    </Text>
  </Pressable>
</View>
          </View>
        </View>
      </Modal>

      {/* ACTIVITY DETAILS MODAL - BOTH INSTRUCTORS AND STUDENTS CAN VIEW */}
      <Modal visible={!!selectedActivity && !activityModalVisible} transparent animationType="fade" onRequestClose={() => setSelectedActivity(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.postModal}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{selectedActivity?.title}</Text>
                <Text style={styles.modalSubtitle}>{selectedSubject?.class_name}</Text>
              </View>
              <Pressable onPress={() => setSelectedActivity(null)}><Text style={styles.closeButton}>×</Text></Pressable>
            </View>
            <Text style={styles.formLabel}>Instructions</Text>
            <Text style={styles.activityDetailText}>{selectedActivity?.description || "No instructions provided."}</Text>
            <Text style={styles.formLabel}>Due date</Text>
            <Text style={styles.activityDetailText}>{selectedActivity?.due_date ? new Date(selectedActivity.due_date).toLocaleDateString() : "No due date"}</Text>
            {selectedActivity?.attachment_original_name ? (
              <Pressable style={styles.activityFilePicker} onPress={() => openActivityAttachment(selectedActivity)}>
                <Feather name="download" size={17} color="#6D28D9" />
                <Text style={styles.activityFilePickerText}>Open / download {selectedActivity.attachment_original_name}</Text>
              </Pressable>
            ) : <Text style={styles.activityFileHint}>No attachment for this activity.</Text>}
            <View style={styles.postModalActions}>
              {isInstructor && selectedActivity ? <>
                <Pressable style={styles.postCancelButton} onPress={() => deleteActivity(selectedActivity)}><Text style={[styles.postCancelText, { color: "#DC2626" }]}>Delete</Text></Pressable>
                <Pressable style={styles.postSubmitButton} onPress={() => beginEditActivity(selectedActivity)}><Text style={styles.postSubmitText}>Edit activity</Text></Pressable>
              </> : null}
              {!isInstructor ? <View style={{ width: "100%", gap: 10 }}>
                <Text style={styles.formLabel}>Your work</Text>
                {mySubmission ? <View style={styles.studentSubmissionStatus}>
                  <Text style={styles.studentSubmissionSubmitted}>Submitted</Text>
                  <Text style={styles.activityFileHint}>{mySubmission.original_name}</Text>
                  <Text style={styles.activityFileHint}>Turned in: {new Date(mySubmission.submitted_at).toLocaleString()}</Text>
                </View> : <Text style={styles.studentSubmissionMissing}>Missing</Text>}
                {selectedActivity?.due_date && new Date() > new Date(`${selectedActivity.due_date.slice(0, 10)}T23:59:59`) ? (
                  <Text style={styles.studentSubmissionLate}>Work cannot be turned in after the due date.</Text>
                ) : <>
                  <Pressable style={styles.activityFilePicker} onPress={pickSubmissionFile}>
                    <Feather name="upload-cloud" size={17} color="#6D28D9" />
                    <Text style={styles.activityFilePickerText}>{submissionFile ? submissionFile.name : mySubmission ? "Choose replacement file" : "Choose your completed work"}</Text>
                  </Pressable>
                  <Text style={styles.activityFileHint}>PDF, Word, PowerPoint, text, or image · Maximum 20 MB</Text>
                  <Pressable style={[styles.postSubmitButton, (!submissionFile || submissionSaving) && { opacity: 0.55 }]} disabled={!submissionFile || submissionSaving} onPress={submitActivityWork}>
                    <Text style={styles.postSubmitText}>{submissionSaving ? "Submitting..." : mySubmission ? "Resubmit Activity" : "Turn in"}</Text>
                  </Pressable>
                </>}
                <Pressable style={styles.postCancelButton} onPress={() => setSelectedActivity(null)}><Text style={styles.postCancelText}>Close</Text></Pressable>
              </View> : null}
            </View>
          </View>
        </View>
      </Modal>

      {/* PER-DOCUMENT AI MODAL */}
      <Modal
        visible={!!selectedNotification}
        transparent
        animationType="fade"
        onRequestClose={() => { setSelectedNotification(null); setNotificationDetail(null); }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.notificationDetailModal}>
            <View style={styles.notificationDetailHeader}>
              <View style={styles.notificationIcon}>
                <Feather
                  name={
                    selectedNotification?.data?.event_type === "grade" ? "award" :
                    selectedNotification?.data?.event_type === "announcement" ? "bell" :
                    (selectedNotification?.data?.event_type === "material" || selectedNotification?.data?.event_type === "file") ? "file" : "clipboard"
                  }
                  size={20}
                  color="#6D28D9"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.notificationDetailTitle}>
                  {selectedNotification?.data?.title || "Classroom update"}
                </Text>
                <Text style={styles.notificationDetailMeta}>
                  {selectedNotification?.created_at ? new Date(selectedNotification.created_at).toLocaleString() : ""}
                </Text>
              </View>
              <Pressable onPress={() => { setSelectedNotification(null); setNotificationDetail(null); }}>
                <Feather name="x" size={22} color="#6B6475" />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ paddingBottom: 8 }}>
              {notificationDetailLoading ? (
                <View style={{ paddingVertical: 28, alignItems: "center" }}>
                  <ActivityIndicator color="#6D28D9" />
                  <Text style={styles.muted}>Loading notification details...</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.notificationDetailHeading}>
                    {notificationDetail?.title || selectedNotification?.data?.message || "Classroom update"}
                  </Text>
                  {!!notificationDetail?.body && (
                    <Text style={styles.notificationDetailBody}>{notificationDetail.body}</Text>
                  )}
                  {!!notificationDetail?.description && (
                    <Text style={styles.notificationDetailBody}>{notificationDetail.description}</Text>
                  )}
                  {!!notificationDetail?.original_name && (
                    <Text style={styles.notificationDetailBody}>File: {notificationDetail.original_name}</Text>
                  )}
                  {!!notificationDetail?.attachment_original_name && (
                    <Text style={styles.notificationDetailBody}>Attachment: {notificationDetail.attachment_original_name}</Text>
                  )}
                  {!!selectedNotification?.data?.message && (
                    <Text style={styles.notificationDetailBody}>
                      {notificationDetail?.body || notificationDetail?.description ? "" : selectedNotification.data.message}
                    </Text>
                  )}
                  {selectedNotification?.data?.event_type === "grade" && (
                    <Text style={styles.notificationDetailBody}>
                      {selectedNotification.data.message}
                    </Text>
                  )}
                  {!notificationDetail && (
                    <Text style={styles.notificationDetailBody}>
                      {selectedNotification?.data?.message || "The notification details are not available. The original update may have been removed."}
                    </Text>
                  )}
                </>
              )}
            </ScrollView>

            <Pressable
              style={styles.modalDoneButton}
              onPress={() => { setSelectedNotification(null); setNotificationDetail(null); }}
            >
              <Text style={styles.modalDoneText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!outgoingCall}
        transparent
        animationType="fade"
        onRequestClose={() => void cancelOutgoingCall()}
      >
        <View style={styles.modalBackdrop}>
          <View style={{ width: "92%", maxWidth: 430, backgroundColor: "#FFFFFF", borderRadius: 20, padding: 24, alignItems: "center", gap: 14, elevation: 12 }}>
            <View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: "#F1EAFE", alignItems: "center", justifyContent: "center" }}>
              <Feather name={outgoingCall?.callType === "video" ? "video" : "phone-call"} size={30} color="#6D28D9" />
            </View>
            <Text style={{ color: "#302342", fontSize: 21, fontWeight: "800", textAlign: "center" }}>
              {outgoingCall?.callType === "video" ? "Video call" : "Audio call"}
            </Text>
            <Text style={{ color: "#6B6475", fontSize: 15, textAlign: "center" }}>
              {outgoingCall?.status === "Calling"
                ? `Calling ${outgoingCall?.recipientName}…`
                : outgoingCall?.status}
            </Text>
            <Text style={{ color: "#898397", fontSize: 12, textAlign: "center", lineHeight: 18 }}>
              Waiting for the other person to accept. Keep Classora open.
            </Text>
            <Pressable
              onPress={() => void cancelOutgoingCall()}
              style={{ width: "100%", minHeight: 48, borderRadius: 12, backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center", marginTop: 8 }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>Cancel call</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!incomingCall}
        transparent
        animationType="fade"
        onRequestClose={() => void respondToIncomingCall(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={{ width: "92%", maxWidth: 430, backgroundColor: "#FFFFFF", borderRadius: 20, padding: 24, alignItems: "center", gap: 14, elevation: 12 }}>
            <View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: "#F1EAFE", alignItems: "center", justifyContent: "center" }}>
              <Feather name={incomingCall?.call_type === "video" ? "video" : "phone-call"} size={30} color="#6D28D9" />
            </View>
            <Text style={{ color: "#302342", fontSize: 21, fontWeight: "800", textAlign: "center" }}>Incoming {incomingCall?.call_type === "video" ? "video" : "audio"} call</Text>
            <Text style={{ color: "#6B6475", fontSize: 15, textAlign: "center" }}>{incomingCall?.caller_name || "Someone"} is calling you.</Text>
            <View style={{ flexDirection: "row", width: "100%", gap: 12, marginTop: 10 }}>
              <Pressable disabled={incomingCallBusy} onPress={() => void respondToIncomingCall(false)} style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: "#FEE2E2", alignItems: "center", justifyContent: "center", opacity: incomingCallBusy ? 0.6 : 1 }}>
                <Text style={{ color: "#B91C1C", fontSize: 15, fontWeight: "700" }}>{incomingCallBusy ? "Please wait..." : "Decline"}</Text>
              </Pressable>
              <Pressable disabled={incomingCallBusy} onPress={() => void respondToIncomingCall(true)} style={{ flex: 1, minHeight: 48, borderRadius: 12, backgroundColor: "#16A34A", alignItems: "center", justifyContent: "center", opacity: incomingCallBusy ? 0.6 : 1 }}>
                <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>{incomingCallBusy ? "Please wait..." : "Accept"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={aiModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeAIModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.aiModal, { maxHeight: "90%" }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {aiModalMode === "questions" ? "Possible Questions & Answers" : "Practice Quiz"}
                </Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>
                  {selectedMaterial?.original_name}
                </Text>
              </View>
              <Pressable onPress={closeAIModal} accessibilityLabel="Close AI study tool">
                <Text style={styles.closeButton}>×</Text>
              </Pressable>
            </View>

            {aiLoading ? (
              <View style={{ paddingVertical: 42, alignItems: "center" }}>
                <ActivityIndicator size="large" color="#6D28D9" />
                <Text style={[styles.aiModalDescription, { textAlign: "center" }]}>
                  Reading your document and preparing {aiModalMode === "quiz" ? "your quiz" : "questions and answers"}...
                </Text>
              </View>
            ) : aiError ? (
              <View style={{ paddingVertical: 24 }}>
                <View style={styles.aiFeatureIcon}>
                  <Feather name="alert-circle" size={26} color="#B42318" />
                </View>
                <Text style={styles.aiModalHeading}>Generation unsuccessful</Text>
                <Text style={styles.aiModalDescription}>{aiError}</Text>
                <Pressable
                  style={[styles.modalDoneButton, { alignSelf: "flex-start" }]}
                  onPress={() => selectedMaterial && aiModalMode && openMaterialAI(selectedMaterial, aiModalMode)}
                >
                  <Text style={styles.modalDoneText}>Try again</Text>
                </Pressable>
              </View>
            ) : (
              <ScrollView
                style={{ flexGrow: 0, flexShrink: 1 }}
                contentContainerStyle={{ paddingVertical: 16, gap: 13 }}
                showsVerticalScrollIndicator
              >
                {aiModalMode === "questions" ? (
                  <>
                    <Text style={styles.aiModalDescription}>
                      Review these questions and answers generated from the uploaded document.
                    </Text>
                    {aiItems.map((item, index) => (
                      <View key={`ai-question-${index}`} style={styles.aiInfoBox}>
                        <Text style={styles.aiInfoTitle}>Question {index + 1}</Text>
                        <Text style={styles.aiModalHeading}>
                          {String(item.question ?? item.prompt ?? item.title ?? "Question")}
                        </Text>
                        <Text style={[styles.aiInfoText, { marginTop: 7, fontWeight: "700" }]}>
                          Answer
                        </Text>
                        <Text style={styles.aiInfoText}>
                          {String(item.answer ?? item.correct_answer ?? item.explanation ?? "No answer was provided.")}
                        </Text>
                        {!!item.explanation && item.answer && (
                          <Text style={[styles.aiInfoText, { marginTop: 5, fontStyle: "italic" }]}>
                            {String(item.explanation)}
                          </Text>
                        )}
                      </View>
                    ))}
                  </>
                ) : (
                  <>
                    <View>
                      <Text style={styles.aiModalHeading}>Test your understanding</Text>
                      <Text style={styles.aiModalDescription}>
                        Choose one answer for each question, then submit to see your score.
                      </Text>
                    </View>
                    {aiItems.map((item, index) => {
                      const options = getQuizOptions(item);
                      const selectedAnswer = aiQuizAnswers[index];
                      const isCorrect = isQuizAnswerCorrect(item, selectedAnswer || "");
                      const correctAnswer = getCorrectQuizAnswer(item);
                      return (
                        <View key={`ai-quiz-${index}`} style={styles.aiInfoBox}>
                          <Text style={styles.aiInfoTitle}>Question {index + 1} of {aiItems.length}</Text>
                          <Text style={styles.aiModalHeading}>
                            {String(item.question ?? item.prompt ?? "Question")}
                          </Text>
                          {options.map((option, optionIndex) => {
                            const isSelected = selectedAnswer === option;
                            const isCorrectOption = isQuizAnswerCorrect(item, option);
                            return (
                              <Pressable
                                key={`ai-option-${index}-${optionIndex}`}
                                disabled={aiQuizSubmitted}
                                onPress={() => setAiQuizAnswers((previous) => ({ ...previous, [index]: option }))}
                                style={{
                                  padding: 11,
                                  borderRadius: 9,
                                  borderWidth: 1,
                                  borderColor: aiQuizSubmitted && isCorrectOption
                                    ? "#15965C"
                                    : isSelected ? "#6D28D9" : "#E4DDEC",
                                  backgroundColor: aiQuizSubmitted && isCorrectOption
                                    ? "#EAF8F0"
                                    : isSelected ? "#F1ECFF" : "#FFFFFF",
                                  marginTop: 8,
                                }}
                              >
                                <Text style={{ color: "#403451", fontSize: 13 }}>
                                  {option}
                                </Text>
                              </Pressable>
                            );
                          })}
                          {aiQuizSubmitted && (
                            <View style={{ marginTop: 10 }}>
                              <Text style={{ color: isCorrect ? "#16834F" : "#B42318", fontSize: 12, fontWeight: "700" }}>
                                {isCorrect ? "Correct" : `Correct answer: ${correctAnswer || "Not provided"}`}
                              </Text>
                              {!!item.explanation && (
                                <Text style={[styles.aiInfoText, { marginTop: 5 }]}>
                                  {String(item.explanation)}
                                </Text>
                              )}
                            </View>
                          )}
                        </View>
                      );
                    })}
                    {aiQuizSubmitted && (
                      <View style={[styles.aiInfoBox, { backgroundColor: "#F1ECFF" }]}>
                        <Text style={styles.aiInfoTitle}>Your result</Text>
                        <Text style={[styles.aiModalHeading, { fontSize: 22 }]}>
                          {aiItems.reduce((score, item, index) => {
                            const answer = aiQuizAnswers[index];
                            const correct = getCorrectQuizAnswer(item);
                            return score + (answer && correct && isQuizAnswerCorrect(item, answer) ? 1 : 0);
                          }, 0)} / {aiItems.length}
                        </Text>
                        <Text style={styles.aiInfoText}>You answered {Object.keys(aiQuizAnswers).length} of {aiItems.length} questions.</Text>
                      </View>
                    )}
                  </>
                )}
              </ScrollView>
            )}

            <View style={[styles.aiModalFooter, { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 9 }]}>
              {aiModalMode === "quiz" && !aiLoading && !aiError && !aiQuizSubmitted && (
                <Pressable
                  style={[styles.modalDoneButton, { marginTop: 0, opacity: Object.keys(aiQuizAnswers).length ? 1 : 0.5 }]}
                  disabled={!Object.keys(aiQuizAnswers).length}
                  onPress={submitAIQuiz}
                >
                  <Text style={styles.modalDoneText}>Submit quiz</Text>
                </Pressable>
              )}
              {aiModalMode === "quiz" && aiQuizSubmitted && (
                <Pressable style={[styles.modalDoneButton, { marginTop: 0 }]} onPress={restartAIQuiz}>
                  <Text style={styles.modalDoneText}>Retake quiz</Text>
                </Pressable>
              )}
              <Pressable style={[styles.modalDoneButton, { marginTop: 0 }]} onPress={closeAIModal}>
                <Text style={styles.modalDoneText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  postActionButton: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#6D28D9", paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9 },
  postActionText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  postedAnnouncement: { backgroundColor: "#FAF8FF", borderWidth: 1, borderColor: "#E9DDFE", borderRadius: 12, padding: 14, marginTop: 10 },
  announcementTitle: { color: "#2F2048", fontSize: 15, fontWeight: "700" },
  announcementBody: { color: "#625A70", fontSize: 13, lineHeight: 20, marginTop: 6 },
  announcementMeta: { color: "#938AA1", fontSize: 11, marginTop: 9 },
  postModal: { width: "100%", maxWidth: 560, backgroundColor: "#FFFFFF", borderRadius: 18, padding: 22, maxHeight: "90%" },
  formLabel: { color: "#3B3150", fontSize: 13, fontWeight: "700", marginTop: 14, marginBottom: 6 },
  postInput: { borderWidth: 1, borderColor: "#DDD6E8", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: "#302642", fontSize: 14, backgroundColor: "#FFFFFF" },
  formInput: { borderWidth: 1, borderColor: "#DDD6E8", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: "#302642", fontSize: 14, backgroundColor: "#FFFFFF", width: "100%" },
  postTextArea: { minHeight: 110, maxHeight: 190 },
  activityFilePicker: { flexDirection: "row", alignItems: "center", gap: 9, borderWidth: 1, borderStyle: "dashed", borderColor: "#B9A5DE", borderRadius: 10, padding: 13, backgroundColor: "#FAF8FF" },
  activityFilePickerText: { color: "#6D28D9", fontSize: 12, fontWeight: "700", flexShrink: 1 },
  selectedActivityFile: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 9, padding: 10, backgroundColor: "#F1ECFF", borderRadius: 8 },
  selectedActivityFileName: { flex: 1, color: "#403451", fontSize: 11, fontWeight: "600" },
  activityFileHint: { color: "#898397", fontSize: 10, marginTop: 7, lineHeight: 15 },
  postModalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 20 },
  postCancelButton: { borderWidth: 1, borderColor: "#D8D1E2", borderRadius: 9, paddingHorizontal: 15, paddingVertical: 11 },
  postCancelText: { color: "#625A70", fontWeight: "600" },
  postSubmitButton: { backgroundColor: "#6D28D9", borderRadius: 9, paddingHorizontal: 16, paddingVertical: 11 },
  postSubmitDisabled: { opacity: 0.5 },
  requiredFieldNote: { color: "#8B8495", fontSize: 11, fontWeight: "500" },
  announcementFormHint: { color: "#898397", fontSize: 11, marginTop: -5, marginBottom: 8 },
  postSubmitText: { color: "#FFFFFF", fontWeight: "700" },
  page: { flex: 1, backgroundColor: "#F7F8FC" },

  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 14,
    backgroundColor: "#F8F7FC",
  },

  header: {
    minHeight: 76,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#E8E5EF",
    paddingHorizontal: 28,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  brand: { fontSize: 30, fontWeight: "800", color: "#6D28D9" },

  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    maxWidth: "60%",
  },

  headerClassName: {
    color: "#35264C",
    fontSize: 15,
    fontWeight: "600",
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#6D28D9",
    justifyContent: "center",
    alignItems: "center",
  },

  avatarText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },

  profileMenu: {
    position: "absolute",
    top: 68,
    right: 20,
    width: 250,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E8E5EF",
    zIndex: 20,
    elevation: 8,
  },

  profileName: { color: "#251342", fontSize: 15, fontWeight: "700" },
  profileEmail: { color: "#777184", fontSize: 12, marginTop: 4 },

  menuDivider: {
    height: 1,
    backgroundColor: "#EEEAF5",
    marginVertical: 10,
  },

  menuItem: { paddingVertical: 12 },
  menuText: { color: "#35264C", fontSize: 14 },
  logoutText: { color: "#DC2626", fontSize: 14, fontWeight: "600" },

  settingsPage: { width: "100%", maxWidth: 1040, alignSelf: "center", gap: 26, paddingTop: 12, padding: 0, backgroundColor: "transparent", borderWidth: 0, borderRadius: 0 },
  settingsSectionCard: { width: "100%", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DAD6E0", borderRadius: 10, paddingHorizontal: 26, paddingVertical: 25, marginBottom: 2, elevation: 1 },
  settingsSectionTitle: { color: "#292333", fontSize: 30, fontWeight: "400", marginBottom: 14 },
  settingsSubheading: { color: "#292333", fontSize: 19, fontWeight: "500", marginTop: 22, marginBottom: 6 },
  settingsFieldLabel: { color: "#302B37", fontSize: 14, fontWeight: "600", marginTop: 14, marginBottom: 6 },
  settingsDescription: { color: "#5F5B66", fontSize: 14, lineHeight: 21, marginTop: 3 },
  settingsProfileRow: { flexDirection: "row", alignItems: "center", gap: 14, marginVertical: 10, minHeight: 48 },
  settingsAvatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#6D28D9", alignItems: "center", justifyContent: "center" },
  settingsAvatarText: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  settingsLink: { color: "#2563C7", fontSize: 15, fontWeight: "600" },
  settingsInlineAction: { alignSelf: "flex-start", marginTop: 5, marginBottom: 3 },
  settingsPreferenceRow: { minHeight: 62, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, borderBottomWidth: 1, borderBottomColor: "#ECE9EF", paddingVertical: 12 },
  settingsPreferenceLabel: { color: "#302B37", fontSize: 15, flex: 1 },
  settingsSwitch: { width: 54, height: 30, borderRadius: 16, backgroundColor: "#D4D0D9", justifyContent: "center", padding: 3 },
  settingsSwitchOn: { backgroundColor: "#2563C7" },
  settingsSwitchThumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#FFFFFF", alignSelf: "flex-start" },
  settingsSwitchThumbOn: { alignSelf: "flex-end" },

  body: { flex: 1, flexDirection: "row" },

  sidebar: {
    width: 285,
    backgroundColor: "#FFFFFF",
    borderRightWidth: 1,
    borderRightColor: "#E8E5EF",
    paddingHorizontal: 20,
    paddingTop: 18,
  },

  accordionHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 12,
    borderRadius: 8,
  },

  accordionTitle: {
    color: "#35264C",
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  sidebarCountBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
  },
  sidebarCountText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },

  accordionContent: {
    paddingLeft: 10,
    paddingTop: 4,
    paddingBottom: 8,
  },
  sidebarDivider: { height: 1, backgroundColor: "#EEEAF5" },

  subjectSideItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 10,
  },

  subjectSideItemActive: { backgroundColor: "#F1ECFF" },
  subjectSideText: { color: "#625A70", fontSize: 12, flex: 1 },

  memberList: { paddingLeft: 8, paddingTop: 10 },

  subheading: {
    color: "#35264C",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
  },

  sidebarHint: {
    color: "#898397",
    fontSize: 12,
    lineHeight: 18,
    marginVertical: 8,
  },

  personRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },

  smallAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#EDE9FE",
    alignItems: "center",
    justifyContent: "center",
  },

  smallAvatarText: { color: "#6D28D9", fontWeight: "700" },
  personDetails: { flex: 1 },
  personName: { color: "#302342", fontWeight: "600", fontSize: 12 },
  creatorLabel: { color: "#7C3AED", fontSize: 10, marginTop: 3 },

  messageIconButton: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: "#F1ECFF",
    alignItems: "center",
    justifyContent: "center",
  },

  workspace: { flex: 1, minWidth: 0 },
  toolbar: { height: 48, justifyContent: "center", paddingHorizontal: 20 },
  sidebarToggle: { width: 42, height: 40, justifyContent: "center" },
  mainScroll: { flex: 1 },

  mainContent: {
    paddingHorizontal: 28,
    paddingBottom: 40,
    gap: 20,
  },

  pageHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },

  pageTitle: { color: "#302342", fontSize: 27, fontWeight: "700" },

  subjectSubtitle: { color: "#898397", fontSize: 13, marginTop: 7 },

  /* DASHBOARD */

  dashboardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 2,
  },

  dashboardGrid: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
    width: "100%",
  },
  // Instructor columns stretch to one shared height so the Calendar and
  // Posted Activities cards finish on the same horizontal line.
  instructorDashboardGrid: { alignItems: "stretch" },
  instructorDashboardSideColumn: { alignSelf: "stretch" },
  instructorDashboardMainColumn: { alignSelf: "stretch" },
  instructorCalendarCard: { flex: 1, minHeight: 320 },
  instructorPostsRow: { flex: 1, minHeight: 0 },
  instructorActivitiesFeatureCard: { flex: 1, minHeight: 320 },

  // Student dashboard sizing only; instructor layout remains unchanged.
  studentDashboardGrid: { alignItems: "stretch" },
  // Keep the three student dashboard columns level at the bottom.
  studentDashboardSideColumn: { height: 420 },
  studentDashboardMainColumn: { height: 420 },
  studentDashboardRightColumn: { height: 420 },
  studentDashboardHalfCard: { flex: 1, minHeight: 0, height: undefined },
  studentDashboardAnnouncementCard: { minHeight: 175 },
  studentDashboardCalendarCard: { flex: 1, minHeight: 0 },
  studentDashboardActivitiesCard: { height: 420, minHeight: 420 },
  studentDashboardCompletedCard: { flex: 1, minHeight: 0, justifyContent: "flex-start" },

  dashboardSideColumn: {
    flex: 0.85,
    minWidth: 180,
    gap: 16,
  },

  dashboardMainColumn: {
    flex: 1.7,
    minWidth: 260,
    gap: 16,
  },

  postsRow: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 14,
    width: "100%",
  },

  equalPostCard: { flex: 1, minWidth: 0, minHeight: 180 },

  submissionNotice: {
    marginTop: 14,
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#F8F6FC",
  },

  submissionNoticeText: {
    color: "#898397",
    fontSize: 12,
    lineHeight: 18,
  },

  submissionItem: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#EEE9F5",
  },

  submissionTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },

  submissionPercent: {
    color: "#6D28D9",
    fontSize: 15,
    fontWeight: "700",
  },

  submissionPending: {
    color: "#A1A1AA",
    fontSize: 11,
    fontWeight: "600",
  },

  progressTrack: {
    height: 8,
    backgroundColor: "#EEE9F5",
    borderRadius: 8,
    overflow: "hidden",
    marginTop: 9,
  },

  progressFill: {
    height: "100%",
    backgroundColor: "#6D28D9",
    borderRadius: 8,
  },

  submissionMeta: {
    color: "#898397",
    fontSize: 11,
    marginTop: 7,
    lineHeight: 16,
  },

  dashboardRightColumn: {
    flex: 0.9,
    minWidth: 190,
    gap: 16,
  },

  dashboardCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E7E1F0",
    padding: 16,
  },

  dashboardCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  dashboardCardTitle: {
    color: "#302342",
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
  },

  dashboardSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },

  sectionCount: {
    color: "#898397",
    fontSize: 10,
  },

  dashboardEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 27,
    paddingHorizontal: 12,
  },

  dashboardEmptySmall: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 22,
    paddingHorizontal: 8,
  },

  dashboardEmptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: "#F1ECFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 11,
  },

  deadlineEmptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#FFF7ED",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  completedEmptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F0FDF4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  dashboardEmptyTitle: {
    color: "#35264C",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },

  dashboardEmptyText: {
    color: "#898397",
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 7,
  },

  activityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0ECF7",
  },

  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#F1ECFF",
    alignItems: "center",
    justifyContent: "center",
  },

  deadlineIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#FFF7ED",
    alignItems: "center",
    justifyContent: "center",
  },

  completedIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#F0FDF4",
    alignItems: "center",
    justifyContent: "center",
  },

  activityTitle: {
    color: "#35264C",
    fontSize: 13,
    fontWeight: "700",
  },

  activityDescription: {
    color: "#898397",
    fontSize: 11,
    marginTop: 4,
  },

  activityAttachmentButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 7,
    backgroundColor: "#F1ECFF",
    maxWidth: "100%",
  },
  activityAttachmentText: { color: "#6D28D9", fontSize: 11, fontWeight: "700", flexShrink: 1 },
  activityDetailText: { color: "#625A70", fontSize: 13, lineHeight: 21, marginTop: 2 },
  studentSubmissionStatus: { padding: 11, backgroundColor: "#F0FDF4", borderRadius: 9 },
  studentSubmissionSubmitted: { color: "#15803D", fontWeight: "800", fontSize: 13 },
  studentSubmissionMissing: { color: "#DC2626", fontSize: 12, fontWeight: "800", backgroundColor: "#FEF2F2", padding: 9, borderRadius: 8 },
  studentSubmissionLate: { color: "#B91C1C", fontSize: 12, fontWeight: "600", backgroundColor: "#FEF2F2", padding: 10, borderRadius: 8 },

  todayDate: {
    color: "#898397",
    fontSize: 11,
    marginTop: 13,
  },

  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 5,
    marginBottom: 3,
  },

  calendarMonth: {
    color: "#35264C",
    fontSize: 12,
    fontWeight: "700",
  },

  calendarControls: {
    flexDirection: "row",
    gap: 5,
  },

  calendarArrow: {
    width: 25,
    height: 25,
    borderRadius: 7,
    backgroundColor: "#F5F1FF",
    alignItems: "center",
    justifyContent: "center",
  },

  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  calendarWeekday: {
    width: "14.2857%",
    textAlign: "center",
    color: "#A19AAA",
    fontSize: 10,
    fontWeight: "700",
    paddingVertical: 0,
  },

  calendarCell: {
    width: "14.2857%",
    height: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  calendarDay: {
    width: 18,
    height: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  calendarToday: {
    backgroundColor: "#6D28D9",
  },

  calendarSelected: { borderWidth: 1.5, borderColor: "#6D28D9" },
  calendarSelectedText: { fontWeight: "800" },
  calendarDueDot: { position: "absolute", bottom: 1, width: 6, height: 6, borderRadius: 3, backgroundColor: "#DC2626" },
  calendarSelectedList: { marginTop: 1, paddingVertical: 2, paddingHorizontal: 4, borderRadius: 8, backgroundColor: "#FAF8FF" },
  calendarSelectedHeading: { color: "#302342", fontSize: 10, fontWeight: "800", marginBottom: 2 },
  calendarDueText: { color: "#B91C1C", fontSize: 11, lineHeight: 17, marginTop: 3 },
  scheduleItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: "#F0ECF5" },
  scheduleDateBadge: { width: 42, height: 45, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: "#FEE2E2" },
  scheduleDateDay: { color: "#B91C1C", fontSize: 17, fontWeight: "800" },
  scheduleDateMonth: { color: "#B91C1C", fontSize: 9, fontWeight: "700", textTransform: "uppercase" },
  scheduleDueText: { color: "#B91C1C", fontSize: 10, marginTop: 3 },
  announcementCompactCard: { width: "100%", padding: 13, flexShrink: 0, overflow: "hidden" },
  announcementPreviewList: { flexGrow: 0, flexShrink: 1, overflow: "hidden" },
  viewAllAnnouncementsButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 9, marginTop: 7, borderTopWidth: 1, borderTopColor: "#EEE8F7" },
  viewAllAnnouncementsText: { color: "#6D28D9", fontSize: 12, fontWeight: "700" },
  allAnnouncementsModal: { width: "100%", maxWidth: 620, maxHeight: "85%", backgroundColor: "#FFFFFF", borderRadius: 18, padding: 20 },
  allAnnouncementsScroll: { flexGrow: 0, flexShrink: 1, maxHeight: 560 },
  allAnnouncementsContent: { paddingBottom: 6 },
  allAnnouncementsFooter: { flexDirection: "row", justifyContent: "flex-end", paddingTop: 12, marginTop: 8, borderTopWidth: 1, borderTopColor: "#EEEAF5" },
  dashboardTopPairCard: { minHeight: 230 },
  calendarFeatureCard: { minHeight: 0, flexShrink: 1 },
  activitiesFeatureCard: { width: "100%", minHeight: 320, padding: 20, borderColor: "#D8C8F5", borderWidth: 1.5 },

  calendarDayText: {
    color: "#625A70",
    fontSize: 10,
  },

  calendarTodayText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  calendarLegend: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-end", marginTop: 0 },
  calendarLegendDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#DC2626" },
  calendarLegendText: { color: "#898397", fontSize: 10 },
  calendarHint: {
    color: "#A19AAA",
    fontSize: 8,
    lineHeight: 11,
    textAlign: "center",
    marginTop: 0,
  },

  detailRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#F0ECF7",
    gap: 5,
  },

  detailLabel: {
    color: "#898397",
    fontSize: 10,
  },

  detailValue: {
    color: "#35264C",
    fontSize: 12,
    fontWeight: "600",
  },

  copyCodeText: {
    color: "#6D28D9",
    fontSize: 12,
    fontWeight: "700",
  },

  homeRoomsHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 24,
  },
  roomCount: {
    color: "#6D28D9",
    fontSize: 13,
    fontWeight: "700",
    backgroundColor: "#F2ECFF",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  roomCardPressable: { width: "100%", height: "100%" },
  roomCardHero: { minHeight: 155, paddingHorizontal: 15, paddingTop: 13, paddingBottom: 12, justifyContent: "space-between", overflow: "hidden" },
  roomHeroOrbLarge: { position: "absolute", width: 190, height: 190, borderRadius: 100, right: -58, top: -78, backgroundColor: "rgba(255,255,255,0.11)" },
  roomHeroOrbSmall: { position: "absolute", width: 105, height: 105, borderRadius: 60, right: 35, bottom: -62, backgroundColor: "rgba(255,255,255,0.09)" },
  roomHeroTopLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 1 },
  roomHeroIconTile: { width: 37, height: 37, borderRadius: 13, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", shadowColor: "#24143B", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
  roomHeroTextBlock: { marginTop: 9, zIndex: 1 },
  roomHeroEyebrow: { color: "rgba(255,255,255,0.78)", fontSize: 9, fontWeight: "800", letterSpacing: 1.6, marginBottom: 5 },
  roomHeroTitle: { color: "#FFFFFF", fontSize: 18, lineHeight: 23, fontWeight: "800", letterSpacing: -0.35 },
  roomHeroSubject: { color: "rgba(255,255,255,0.91)", fontSize: 12, fontWeight: "600", marginTop: 6 },
  roomHeroBottomRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 9, zIndex: 1 },
  creatorNameRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1, paddingRight: 8 },
  creatorNameText: { color: "rgba(255,255,255,0.96)", fontSize: 11, fontWeight: "700", flexShrink: 1 },
  roomCardDetails: { minHeight: 112, backgroundColor: "#FFFFFF", paddingHorizontal: 17, paddingTop: 15, paddingBottom: 13, justifyContent: "space-between" },
  roomDetailLine: { flexDirection: "row", alignItems: "center", gap: 10 },
  roomDetailIcon: { width: 31, height: 31, borderRadius: 10, backgroundColor: "#F3EEFF", alignItems: "center", justifyContent: "center" },
  roomDetailTextWrap: { flex: 1, gap: 2 },
  roomDetailLabel: { color: "#9A93A7", fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  roomDetailValue: { color: "#352342", fontSize: 12, fontWeight: "700" },
  roomDescriptionPreview: { color: "#777084", fontSize: 10, lineHeight: 14, marginTop: 7, minHeight: 24 },
  roomDescriptionPlaceholder: { color: "#A19AAA", fontSize: 10, lineHeight: 14, marginTop: 7, minHeight: 24 },
  roomCardDivider: { height: 1, backgroundColor: "#F0ECF5", marginTop: 10, marginBottom: 9 },
  roomCardOpenRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  roomCardOpenText: { color: "#6D35C5", fontSize: 12, fontWeight: "800" },
  roomCardArrow: { width: 27, height: 27, borderRadius: 14, backgroundColor: "#6D28D9", alignItems: "center", justifyContent: "center" },
  roomCardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 17,
  },
  roomMoreButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  roomActionsModal: { width: "100%", maxWidth: 360, backgroundColor: "#FFFFFF", borderRadius: 18, padding: 18, shadowColor: "#21133A", shadowOpacity: 0.15, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  roomActionRow: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: "#F1EDF6" },
  roomActionText: { color: "#352342", fontSize: 14, fontWeight: "600" },
  roomEditModal: { width: "100%", maxWidth: 480, maxHeight: "88%", backgroundColor: "#FFFFFF", borderRadius: 18, padding: 18 },
  roomEditLabel: { color: "#625A70", fontSize: 12, fontWeight: "700", marginBottom: -5 },
  roomEditButtons: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: "#EEEAF5", marginTop: 12 },
  roomTypeBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
  },
  roomTypeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  roomLevelText: { color: "#777084", fontSize: 12, marginBottom: 12 },

  cardsGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 15,
    rowGap: 15,
    alignItems: "stretch",
  },

  classCard: {
    width: "29%",
    minWidth: 220,
    maxWidth: 350,
    flexGrow: 1,
    flexShrink: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#E8E2F0",
    overflow: "hidden",
    marginBottom: 5,
    shadowColor: "#281744",
    shadowOpacity: 0.09,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },

  cardBanner: {
    minHeight: 125,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    padding: 17,
    justifyContent: "center",
  },

  cardTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "600" },
  cardSection: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 7,
  },
  cardInstructor: { color: "#FFFFFF", fontSize: 12, marginTop: 5 },
  cardBody: { minHeight: 75, justifyContent: "center", padding: 15 },
  cardOpenText: { color: "#7C3AED", fontSize: 12, fontWeight: "600" },

  cardFooter: {
    height: 54,
    borderTopWidth: 1,
    borderTopColor: "#EEEAF5",
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 20,
  },

  cardAction: { padding: 5 },

  cardDropdown: {
    position: "absolute",
    right: 8,
    bottom: 48,
    width: 175,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "#E8E5EF",
    zIndex: 20,
    elevation: 10,
  },

  dropdownItem: { paddingHorizontal: 13, paddingVertical: 11 },
  dropdownText: { color: "#35264C", fontSize: 12 },

  subjectHeader: { marginBottom: 5 },

  classroomTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },

  instructorBadge: { backgroundColor: "#F1ECFF" },
  studentBadge: { backgroundColor: "#EFF6FF" },

  roleBadgeText: { fontSize: 11, fontWeight: "700" },

  filesPanel: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E7E1F0",
    padding: 22,
  },

  filesHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  filesTitle: { color: "#302342", fontSize: 20, fontWeight: "700" },
  filesSubtitle: { color: "#898397", fontSize: 12, marginTop: 6 },

  uploadButton: {
    backgroundColor: "#6D28D9",
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 11,
    minWidth: 110,
    alignItems: "center",
  },

  uploadButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  uploadButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  disabledButton: { opacity: 0.6 },

  materialsDivider: {
    height: 1,
    backgroundColor: "#F0ECF7",
    marginTop: 20,
  },

  materialSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FAF8FF",
    padding: 13,
    borderRadius: 11,
    marginTop: 16,
  },

  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#F1ECFF",
    justifyContent: "center",
    alignItems: "center",
  },

  summaryTitle: { color: "#35264C", fontSize: 13, fontWeight: "700" },
  summarySubtitle: { color: "#898397", fontSize: 11, marginTop: 3 },

  emptyFiles: {
    minHeight: 190,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  emptyTitle: {
    color: "#35264C",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 10,
  },

  emptyDescription: {
    color: "#898397",
    textAlign: "center",
    marginTop: 8,
    fontSize: 12,
    lineHeight: 19,
    maxWidth: 440,
  },

  emptyUploadButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#6D28D9",
    borderRadius: 9,
    paddingHorizontal: 15,
    paddingVertical: 11,
    marginTop: 18,
  },

  emptyUploadText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },

  materialList: { gap: 14, paddingTop: 18 },

  materialCard: {
    borderWidth: 1,
    borderColor: "#E9E4F0",
    borderRadius: 13,
    padding: 16,
    backgroundColor: "#FFFFFF",
  },

  materialTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  materialFileIcon: {
    width: 46,
    height: 46,
    borderRadius: 11,
    backgroundColor: "#F1ECFF",
    alignItems: "center",
    justifyContent: "center",
  },

  materialInfo: { flex: 1 },
  materialName: { color: "#302342", fontSize: 14, fontWeight: "700" },
  materialDate: { color: "#898397", fontSize: 11, marginTop: 5 },

  documentNumber: {
    width: 27,
    height: 27,
    borderRadius: 14,
    backgroundColor: "#F1ECFF",
    alignItems: "center",
    justifyContent: "center",
  },

  documentNumberText: {
    color: "#6D28D9",
    fontSize: 11,
    fontWeight: "700",
  },

  materialDivider: {
    height: 1,
    backgroundColor: "#F0ECF7",
    marginVertical: 14,
  },

  studyToolsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 10,
  },

  materialToolsLabel: {
    color: "#625A70",
    fontSize: 11,
    fontWeight: "700",
  },

  materialActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },

  questionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#F1ECFF",
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },

  questionButtonText: {
    color: "#6D28D9",
    fontSize: 11,
    fontWeight: "700",
  },

  quizButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#6D28D9",
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },

  quizButtonText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },

  contentPanel: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: "#E7E1F0",
  },

  inboxHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 10,
  },
  markReadButton: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#F1ECFF",
  },
  refreshInboxButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#F1ECFF",
  },
  markReadText: { color: "#6D28D9", fontSize: 11, fontWeight: "700" },
  notificationLoadWarning: {
    color: "#B91C1C",
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    fontSize: 12,
  },
  notificationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 15,
    marginTop: 9,
    borderWidth: 1,
    borderColor: "#ECE7F3",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  notificationRowUnread: {
    backgroundColor: "#FAF8FF",
    borderColor: "#DCCBFA",
  },
  notificationIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "#F1ECFF",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationTextWrap: { flex: 1, minWidth: 0 },
  notificationTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  notificationTitle: { flex: 1, color: "#302342", fontSize: 13, fontWeight: "700" },
  notificationMessage: { color: "#625A70", fontSize: 12, lineHeight: 18, marginTop: 5 },
  notificationDate: { color: "#9891A3", fontSize: 10, marginTop: 7 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#6D28D9" },
  conversationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#ECE7F3",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
  },
  conversationDetails: { flex: 1, minWidth: 0 },
  conversationName: { color: "#302342", fontSize: 13, fontWeight: "700" },
  conversationPreview: { color: "#898397", fontSize: 11, marginTop: 4 },
  conversationMeta: { alignItems: "flex-end", gap: 6 },
  conversationUnreadBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: "#6D28D9",
    alignItems: "center",
    justifyContent: "center",
  },
  conversationUnreadText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  conversationTime: { color: "#9891A3", fontSize: 9 },
  notificationIntro: {
    backgroundColor: "#F1ECFF",
    borderRadius: 12,
    padding: 16,
    marginTop: 22,
  },

  notificationIntroTitle: {
    color: "#5423A5",
    fontSize: 15,
    fontWeight: "700",
  },

  notificationIntroDescription: {
    color: "#66537E",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
  },

  peopleRoleInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#F5F1FF",
    padding: 13,
    borderRadius: 10,
    marginTop: 18,
    marginBottom: 10,
  },

  peopleRoleText: {
    flex: 1,
    color: "#66537E",
    fontSize: 12,
    lineHeight: 18,
  },

  largePersonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#F0ECF7",
  },

  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#F0ECF7",
  },

  settingTitle: { color: "#35264C", fontSize: 14, fontWeight: "600" },
  settingAction: { color: "#6D28D9", fontSize: 13, fontWeight: "700" },

  unenrollButton: {
    alignSelf: "flex-start",
    marginTop: 24,
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 12,
    borderRadius: 9,
  },

  unenrollText: { color: "#DC2626", fontSize: 13, fontWeight: "600" },

  emptyState: { padding: 35, alignItems: "center" },
  muted: { color: "#898397", fontSize: 13, textAlign: "center", marginTop: 8 },
  errorTitle: { color: "#352342", fontSize: 22, fontWeight: "700" },

  primaryButton: {
    backgroundColor: "#6D28D9",
    padding: 13,
    borderRadius: 10,
  },

  primaryButtonText: { color: "#FFFFFF", fontWeight: "700" },
  backButton: { padding: 12 },
  backButtonText: { color: "#6D28D9", fontWeight: "600" },

  quickActionMenu: {
    position: "absolute",
    right: 28,
    bottom: 102,
    width: 205,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#E8E5EF",
    zIndex: 100,
    elevation: 16,
  },

  quickActionItem: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: "center",
  },

  quickActionText: {
    color: "#35264C",
    fontSize: 13,
    fontWeight: "600",
  },

  floatingAddButton: {
    position: "absolute",
    right: 28,
    bottom: 28,
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: "#6D28D9",
    alignItems: "center",
    justifyContent: "center",
    elevation: 20,
    zIndex: 101,
  },

  floatingAddButtonText: {
    color: "#FFFFFF",
    fontSize: 38,
    lineHeight: 42,
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(25, 15, 40, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
  },

  chatModal: {
    width: "100%",
    maxWidth: 460,
    height: 520,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
  },

  aiModal: {
    width: "100%",
    maxWidth: 500,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 20,
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#EEEAF5",
  },

  newGroupChatButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#6D28D9",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  newGroupChatButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  groupCreateModal: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "85%",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 20,
    gap: 14,
  },
  groupSelectLabel: { color: "#302342", fontSize: 13, fontWeight: "700" },
  groupContactsList: { maxHeight: 300 },
  groupContactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F0EDF4",
  },
  groupCreateFooter: { flexDirection: "row", justifyContent: "flex-end", gap: 10, paddingTop: 8 },

  chatCallActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  chatCallButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3EEFF",
    alignItems: "center",
    justifyContent: "center",
  },

  modalTitle: { color: "#302342", fontSize: 17, fontWeight: "700" },
  modalSubtitle: {
    color: "#898397",
    fontSize: 11,
    marginTop: 5,
    flexShrink: 1,
  },

  closeButton: {
    color: "#625A70",
    fontSize: 28,
    paddingHorizontal: 6,
  },

  chatMessages: { flex: 1 },
  chatMessagesContent: { paddingVertical: 14, gap: 10 },

  chatEmpty: {
    color: "#898397",
    textAlign: "center",
    marginTop: 45,
    fontSize: 13,
  },

  chatBubble: {
    alignSelf: "flex-start",
    maxWidth: "82%",
    backgroundColor: "#F1ECFF",
    padding: 11,
    borderRadius: 12,
  },

  myChatBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#6D28D9",
  },

  chatBubbleText: { color: "#35264C", fontSize: 13 },
  myChatBubbleText: { color: "#FFFFFF" },

  chatTime: {
    color: "#898397",
    fontSize: 9,
    marginTop: 5,
    textAlign: "right",
  },

  myChatTime: { color: "#E9DFFF" },

  chatComposer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#EEEAF5",
    paddingTop: 12,
  },

  chatInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 90,
    borderWidth: 1,
    borderColor: "#E8E5EF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: "#35264C",
  },

  sendMessageButton: {
    backgroundColor: "#6D28D9",
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 9,
  },

  sendMessageText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },

  demoNote: {
    color: "#A19AAA",
    fontSize: 10,
    marginTop: 9,
    textAlign: "center",
    lineHeight: 15,
  },

  viewAnnouncementHint: {
    color: "#6D28D9",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 8,
  },
  announcementDetailModal: {
    width: "100%",
    maxWidth: 620,
    maxHeight: "80%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    alignSelf: "center",
  },
  announcementDetailTitle: {
    color: "#302342",
    fontSize: 19,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 14,
  },
  announcementDetailBody: {
    color: "#625A70",
    fontSize: 14,
    lineHeight: 23,
    marginBottom: 18,
  },
  announcementDetailMeta: {
    color: "#9891A3",
    fontSize: 11,
    borderTopWidth: 1,
    borderTopColor: "#EEEAF5",
    paddingTop: 12,
  },
  notificationDetailModal: {
    width: "100%",
    maxWidth: 560,
    maxHeight: "82%",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
  },
  notificationDetailHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 16,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#EEEAF5",
  },
  notificationDetailTitle: { color: "#302342", fontSize: 16, fontWeight: "800" },
  notificationDetailMeta: { color: "#898397", fontSize: 10, marginTop: 5 },
  notificationDetailHeading: { color: "#35264C", fontSize: 15, fontWeight: "700", marginBottom: 10 },
  notificationDetailBody: { color: "#625A70", fontSize: 13, lineHeight: 21, marginBottom: 12 },

  aiModalContent: { paddingVertical: 20 },

  aiFeatureIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#F1ECFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },

  aiModalHeading: {
    color: "#35264C",
    fontSize: 16,
    fontWeight: "700",
  },

  aiModalDescription: {
    color: "#777184",
    fontSize: 13,
    lineHeight: 21,
    marginTop: 9,
  },

  aiInfoBox: {
    backgroundColor: "#F5F1FF",
    borderRadius: 12,
    padding: 16,
    marginTop: 18,
    gap: 9,
  },

  aiInfoTitle: {
    color: "#5423A5",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 3,
  },

  aiInfoText: {
    color: "#66537E",
    fontSize: 12,
    lineHeight: 18,
  },

  aiModalFooter: {
    borderTopWidth: 1,
    borderTopColor: "#EEEAF5",
    paddingTop: 12,
    alignItems: "flex-end",
  },

  modalDoneButton: {
    backgroundColor: "#6D28D9",
    borderRadius: 9,
    paddingHorizontal: 20,
    paddingVertical: 11,
    marginTop: 12,
  },

  modalDoneText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
});
