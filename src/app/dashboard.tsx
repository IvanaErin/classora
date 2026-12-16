import { router } from "expo-router";
import { useState } from "react";
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

const COLORS = {
  purple: "#6C4AB6",
  darkPurple: "#4B2E83",
  text: "#202124",
  gray: "#6B7280",
  lightGray: "#F5F5F7",
  border: "#E5E7EB",
  white: "#FFFFFF",
};

type LanguageCode =
  | "en"
  | "fil"
  | "es"
  | "fr"
  | "de"
  | "pt"
  | "zh"
  | "ja"
  | "ko"
  | "ar"
  | "hi"
  | "id";

const translations = {
  en: {
    language: "English",

    welcome: "Welcome to Classora",
    subtitle: "Start learning with your classmates.",

    createRoom: "Create Room",
    joinRoom: "Join Room",

    help: "Help",
    privacy: "Privacy",
    terms: "Terms",

    helpTitle: "Help",
    helpText:
      "Classora is a collaborative learning system that helps students and classmates learn together. You can create a room for your class or join an existing room using a room code. Inside a classroom, you can access shared learning materials, view classmates, and use Classora AI for learning assistance.",

    privacyTitle: "Privacy",
    privacyText:
      "Classora collects account and classroom information needed to provide its learning features. Your information is used to support account access, classroom participation, shared materials, and other functions of the system. Classora is designed to keep classroom information within the learning environment.",

    termsTitle: "Terms",
    termsText:
      "Classora is intended for educational and collaborative learning purposes. Users are expected to use the system responsibly, provide appropriate information, and respect their classmates and shared classroom materials. Classroom features should only be used for legitimate educational activities.",

    close: "Close",
  },

  fil: {
    language: "Filipino",

    welcome: "Maligayang pagdating sa Classora",
    subtitle: "Magsimulang matuto kasama ang iyong mga kaklase.",

    createRoom: "Gumawa ng Room",
    joinRoom: "Sumali sa Room",

    help: "Tulong",
    privacy: "Pribasiya",
    terms: "Mga Tuntunin",

    helpTitle: "Tulong",
    helpText:
      "Ang Classora ay isang collaborative learning system na tumutulong sa mga estudyante at magkakaklase na matuto nang sama-sama. Maaari kang gumawa ng room para sa iyong klase o sumali sa isang existing room gamit ang room code. Sa loob ng classroom, maaari mong ma-access ang mga learning materials, makita ang iyong mga kaklase, at gamitin ang Classora AI bilang tulong sa pag-aaral.",

    privacyTitle: "Pribasiya",
    privacyText:
      "Kinokolekta ng Classora ang account at classroom information na kinakailangan upang maibigay ang mga learning features nito. Ginagamit ang iyong impormasyon para sa account access, classroom participation, shared materials, at iba pang functions ng system. Dinisenyo ang Classora upang mapanatili ang classroom information sa loob ng learning environment.",

    termsTitle: "Mga Tuntunin",
    termsText:
      "Ang Classora ay ginawa para sa educational at collaborative learning purposes. Inaasahan na gagamitin ng mga user ang system nang responsable, magbibigay ng tamang impormasyon, at igagalang ang kanilang mga kaklase at shared classroom materials. Ang classroom features ay dapat gamitin lamang para sa lehitimong educational activities.",

    close: "Isara",
  },

  es: {
    language: "Español",

    welcome: "Bienvenido a Classora",
    subtitle: "Empieza a aprender con tus compañeros.",

    createRoom: "Crear sala",
    joinRoom: "Unirse a una sala",

    help: "Ayuda",
    privacy: "Privacidad",
    terms: "Términos",

    helpTitle: "Ayuda",
    helpText:
      "Classora es un sistema de aprendizaje colaborativo que ayuda a los estudiantes y compañeros de clase a aprender juntos. Puedes crear una sala para tu clase o unirte a una sala existente mediante un código. Dentro del aula puedes acceder a materiales compartidos, ver a tus compañeros y utilizar Classora AI como apoyo para el aprendizaje.",

    privacyTitle: "Privacidad",
    privacyText:
      "Classora recopila la información de cuenta y aula necesaria para proporcionar sus funciones de aprendizaje. Tu información se utiliza para el acceso a la cuenta, la participación en el aula, los materiales compartidos y otras funciones del sistema.",

    termsTitle: "Términos",
    termsText:
      "Classora está diseñado para fines educativos y de aprendizaje colaborativo. Los usuarios deben utilizar el sistema de forma responsable, proporcionar información adecuada y respetar a sus compañeros y los materiales compartidos.",

    close: "Cerrar",
  },

  fr: {
    language: "Français",

    welcome: "Bienvenue sur Classora",
    subtitle: "Commencez à apprendre avec vos camarades.",

    createRoom: "Créer une salle",
    joinRoom: "Rejoindre une salle",

    help: "Aide",
    privacy: "Confidentialité",
    terms: "Conditions",

    helpTitle: "Aide",
    helpText:
      "Classora est un système d'apprentissage collaboratif qui aide les étudiants à apprendre ensemble. Vous pouvez créer une salle pour votre classe ou rejoindre une salle existante avec un code. Dans une classe, vous pouvez accéder aux supports partagés, voir vos camarades et utiliser Classora AI pour vous aider à apprendre.",

    privacyTitle: "Confidentialité",
    privacyText:
      "Classora collecte les informations de compte et de classe nécessaires pour fournir ses fonctionnalités d'apprentissage. Vos informations sont utilisées pour l'accès au compte, la participation à la classe, les supports partagés et les autres fonctions du système.",

    termsTitle: "Conditions",
    termsText:
      "Classora est destiné à des fins éducatives et d'apprentissage collaboratif. Les utilisateurs doivent utiliser le système de manière responsable et respecter leurs camarades ainsi que les supports de cours partagés.",

    close: "Fermer",
  },

  de: {
    language: "Deutsch",

    welcome: "Willkommen bei Classora",
    subtitle: "Lerne gemeinsam mit deinen Klassenkameraden.",

    createRoom: "Raum erstellen",
    joinRoom: "Raum beitreten",

    help: "Hilfe",
    privacy: "Datenschutz",
    terms: "Bedingungen",

    helpTitle: "Hilfe",
    helpText:
      "Classora ist ein kollaboratives Lernsystem, das Schülern hilft, gemeinsam zu lernen. Du kannst einen Raum für deine Klasse erstellen oder einem bestehenden Raum mit einem Raumcode beitreten. Im Klassenzimmer kannst du gemeinsame Lernmaterialien nutzen, Klassenkameraden sehen und Classora AI als Lernhilfe verwenden.",

    privacyTitle: "Datenschutz",
    privacyText:
      "Classora sammelt die Konto- und Klasseninformationen, die für die Lernfunktionen benötigt werden. Deine Informationen werden für den Kontozugriff, die Teilnahme am Unterricht, gemeinsame Materialien und andere Funktionen des Systems verwendet.",

    termsTitle: "Bedingungen",
    termsText:
      "Classora ist für Bildungs- und gemeinschaftliche Lernzwecke bestimmt. Benutzer sollen das System verantwortungsvoll verwenden und ihre Klassenkameraden sowie gemeinsame Lernmaterialien respektieren.",

    close: "Schließen",
  },

  pt: {
    language: "Português",

    welcome: "Bem-vindo ao Classora",
    subtitle: "Comece a aprender com seus colegas.",

    createRoom: "Criar sala",
    joinRoom: "Entrar na sala",

    help: "Ajuda",
    privacy: "Privacidade",
    terms: "Termos",

    helpTitle: "Ajuda",
    helpText:
      "O Classora é um sistema de aprendizagem colaborativa que ajuda estudantes e colegas a aprender juntos. Você pode criar uma sala para sua turma ou entrar em uma sala existente usando um código. Dentro da sala de aula, você pode acessar materiais compartilhados, ver seus colegas e usar o Classora AI como auxílio para aprendizagem.",

    privacyTitle: "Privacidade",
    privacyText:
      "O Classora coleta informações de conta e sala necessárias para fornecer seus recursos de aprendizagem. Suas informações são usadas para acesso à conta, participação em salas, materiais compartilhados e outras funções do sistema.",

    termsTitle: "Termos",
    termsText:
      "O Classora é destinado a fins educacionais e de aprendizagem colaborativa. Os usuários devem utilizar o sistema de forma responsável e respeitar seus colegas e os materiais compartilhados.",

    close: "Fechar",
  },

  zh: {
    language: "中文",

    welcome: "欢迎使用 Classora",
    subtitle: "与同学一起开始学习。",

    createRoom: "创建房间",
    joinRoom: "加入房间",

    help: "帮助",
    privacy: "隐私",
    terms: "条款",

    helpTitle: "帮助",
    helpText:
      "Classora 是一个协作学习系统，帮助学生和同学一起学习。您可以为班级创建房间，也可以使用房间代码加入现有房间。在课堂中，您可以访问共享学习资料、查看同学，并使用 Classora AI 获得学习帮助。",

    privacyTitle: "隐私",
    privacyText:
      "Classora 会收集提供学习功能所需的账户和课堂信息。这些信息用于账户访问、课堂参与、共享资料以及系统的其他功能。",

    termsTitle: "条款",
    termsText:
      "Classora 用于教育和协作学习。用户应负责任地使用系统，并尊重同学和共享的课堂资料。",

    close: "关闭",
  },

  ja: {
    language: "日本語",

    welcome: "Classoraへようこそ",
    subtitle: "クラスメートと一緒に学習を始めましょう。",

    createRoom: "ルームを作成",
    joinRoom: "ルームに参加",

    help: "ヘルプ",
    privacy: "プライバシー",
    terms: "利用規約",

    helpTitle: "ヘルプ",
    helpText:
      "Classoraは学生やクラスメートが一緒に学習できる協働学習システムです。クラス用のルームを作成したり、ルームコードを使って既存のルームに参加できます。教室では共有教材を利用したり、クラスメートを確認したり、Classora AIを学習支援に利用できます。",

    privacyTitle: "プライバシー",
    privacyText:
      "Classoraは学習機能の提供に必要なアカウント情報とクラス情報を収集します。情報はアカウントアクセス、クラスへの参加、共有教材などのシステム機能に使用されます。",

    termsTitle: "利用規約",
    termsText:
      "Classoraは教育および協働学習を目的としています。ユーザーはシステムを責任を持って使用し、クラスメートや共有教材を尊重する必要があります。",

    close: "閉じる",
  },

  ko: {
    language: "한국어",

    welcome: "Classora에 오신 것을 환영합니다",
    subtitle: "급우들과 함께 학습을 시작하세요.",

    createRoom: "방 만들기",
    joinRoom: "방 참여",

    help: "도움말",
    privacy: "개인정보",
    terms: "약관",

    helpTitle: "도움말",
    helpText:
      "Classora는 학생과 급우들이 함께 학습할 수 있도록 도와주는 협업 학습 시스템입니다. 수업을 위한 방을 만들거나 방 코드를 사용하여 기존 방에 참여할 수 있습니다. 교실에서는 공유 학습 자료를 이용하고 급우를 확인하며 Classora AI를 학습 지원에 사용할 수 있습니다.",

    privacyTitle: "개인정보",
    privacyText:
      "Classora는 학습 기능을 제공하는 데 필요한 계정 및 수업 정보를 수집합니다. 정보는 계정 접근, 수업 참여, 공유 자료 및 기타 시스템 기능에 사용됩니다.",

    termsTitle: "약관",
    termsText:
      "Classora는 교육 및 협업 학습을 위한 시스템입니다. 사용자는 시스템을 책임감 있게 사용하고 급우와 공유된 학습 자료를 존중해야 합니다.",

    close: "닫기",
  },

  ar: {
    language: "العربية",

    welcome: "مرحبًا بك في Classora",
    subtitle: "ابدأ التعلم مع زملائك.",

    createRoom: "إنشاء غرفة",
    joinRoom: "الانضمام إلى غرفة",

    help: "المساعدة",
    privacy: "الخصوصية",
    terms: "الشروط",

    helpTitle: "المساعدة",
    helpText:
      "Classora هو نظام تعليمي تعاوني يساعد الطلاب وزملاء الدراسة على التعلم معًا. يمكنك إنشاء غرفة لفصلك أو الانضمام إلى غرفة موجودة باستخدام رمز الغرفة. داخل الفصل يمكنك الوصول إلى المواد التعليمية المشتركة ورؤية زملائك واستخدام Classora AI للمساعدة في التعلم.",

    privacyTitle: "الخصوصية",
    privacyText:
      "يجمع Classora معلومات الحساب والفصل اللازمة لتوفير ميزات التعلم. تُستخدم المعلومات للوصول إلى الحساب والمشاركة في الفصل والمواد المشتركة ووظائف النظام الأخرى.",

    termsTitle: "الشروط",
    termsText:
      "تم تصميم Classora للأغراض التعليمية والتعلم التعاوني. يجب على المستخدمين استخدام النظام بمسؤولية واحترام زملائهم والمواد التعليمية المشتركة.",

    close: "إغلاق",
  },

  hi: {
    language: "हिन्दी",

    welcome: "Classora में आपका स्वागत है",
    subtitle: "अपने सहपाठियों के साथ सीखना शुरू करें।",

    createRoom: "रूम बनाएं",
    joinRoom: "रूम में शामिल हों",

    help: "मदद",
    privacy: "गोपनीयता",
    terms: "शर्तें",

    helpTitle: "मदद",
    helpText:
      "Classora एक सहयोगी शिक्षण प्रणाली है जो छात्रों और सहपाठियों को साथ सीखने में मदद करती है। आप अपनी कक्षा के लिए रूम बना सकते हैं या रूम कोड का उपयोग करके किसी मौजूदा रूम में शामिल हो सकते हैं। कक्षा के अंदर आप साझा सामग्री देख सकते हैं, सहपाठियों को देख सकते हैं और सीखने में सहायता के लिए Classora AI का उपयोग कर सकते हैं।",

    privacyTitle: "गोपनीयता",
    privacyText:
      "Classora अपनी सीखने की सुविधाएं प्रदान करने के लिए आवश्यक खाता और कक्षा संबंधी जानकारी एकत्र करता है। इस जानकारी का उपयोग खाते तक पहुंच, कक्षा में भागीदारी, साझा सामग्री और अन्य सिस्टम सुविधाओं के लिए किया जाता है।",

    termsTitle: "शर्तें",
    termsText:
      "Classora शैक्षिक और सहयोगी सीखने के उद्देश्यों के लिए बनाया गया है। उपयोगकर्ताओं से अपेक्षा की जाती है कि वे सिस्टम का जिम्मेदारी से उपयोग करें और अपने सहपाठियों तथा साझा सामग्री का सम्मान करें।",

    close: "बंद करें",
  },

  id: {
    language: "Bahasa Indonesia",

    welcome: "Selamat datang di Classora",
    subtitle: "Mulai belajar bersama teman sekelasmu.",

    createRoom: "Buat Ruangan",
    joinRoom: "Gabung Ruangan",

    help: "Bantuan",
    privacy: "Privasi",
    terms: "Ketentuan",

    helpTitle: "Bantuan",
    helpText:
      "Classora adalah sistem pembelajaran kolaboratif yang membantu siswa dan teman sekelas belajar bersama. Kamu dapat membuat ruangan untuk kelasmu atau bergabung ke ruangan yang sudah ada menggunakan kode ruangan. Di dalam kelas, kamu dapat mengakses materi bersama, melihat teman sekelas, dan menggunakan Classora AI sebagai bantuan belajar.",

    privacyTitle: "Privasi",
    privacyText:
      "Classora mengumpulkan informasi akun dan kelas yang diperlukan untuk menyediakan fitur pembelajaran. Informasi digunakan untuk akses akun, partisipasi kelas, materi bersama, dan fungsi sistem lainnya.",

    termsTitle: "Ketentuan",
    termsText:
      "Classora dibuat untuk tujuan pendidikan dan pembelajaran kolaboratif. Pengguna diharapkan menggunakan sistem secara bertanggung jawab dan menghormati teman sekelas serta materi pembelajaran yang dibagikan.",

    close: "Tutup",
  },
};

const languages: LanguageCode[] = [
  "en",
  "fil",
  "es",
  "fr",
  "de",
  "pt",
  "zh",
  "ja",
  "ko",
  "ar",
  "hi",
  "id",
];

export default function DashboardScreen() {
  const { width } = useWindowDimensions();

  const [language, setLanguage] =
    useState<LanguageCode>("en");

  const [languageModal, setLanguageModal] =
    useState(false);

  const [infoModal, setInfoModal] =
    useState(false);

  const [infoType, setInfoType] = useState<
    "help" | "privacy" | "terms" | null
  >(null);

  const t = translations[language];

  const isDesktop = width >= 800;

  const openInfo = (
    type: "help" | "privacy" | "terms"
  ) => {
    setInfoType(type);
    setInfoModal(true);
  };

  const getInfoTitle = () => {
    if (infoType === "help") {
      return t.helpTitle;
    }

    if (infoType === "privacy") {
      return t.privacyTitle;
    }

    return t.termsTitle;
  };

  const getInfoText = () => {
    if (infoType === "help") {
      return t.helpText;
    }

    if (infoType === "privacy") {
      return t.privacyText;
    }

    return t.termsText;
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* =========================
            MAIN CARD
        ========================= */}
        <View
          style={[
            styles.mainCard,
            isDesktop
              ? styles.desktopCard
              : styles.mobileCard,
          ]}
        >
          {/* =========================
              LEFT SIDE
          ========================= */}
          <View
            style={[
              styles.leftSection,
              !isDesktop &&
                styles.mobileLeftSection,
            ]}
          >
            <View style={styles.brandArea}>
              <View style={styles.logoCircle}>
                <Text style={styles.logoText}>
                  C
                </Text>
              </View>

              <Text style={styles.classoraText}>
                Classora
              </Text>

              <Text style={styles.tagline}>
                Learn together. Study smarter.
              </Text>
            </View>

            <Image
              source={require("../../assets/images/Family collaboration blog.jpg")}
              style={styles.classoraImage}
              resizeMode="contain"
            />
          </View>

          {/* =========================
              RIGHT SIDE
          ========================= */}
          <View
            style={[
              styles.rightSection,
              !isDesktop &&
                styles.mobileRightSection,
            ]}
          >
            <Text style={styles.welcomeText}>
              {t.welcome}
            </Text>

            <Text style={styles.subtitle}>
              {t.subtitle}
            </Text>

            <View style={styles.buttonContainer}>
              {/* CREATE ROOM */}
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() =>
                  router.push("/create-room")
                }
                activeOpacity={0.8}
              >
                <Text
                  style={styles.primaryButtonText}
                >
                  {t.createRoom}
                </Text>
              </TouchableOpacity>

              {/* JOIN ROOM */}
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() =>
                  router.push("/join-room")
                }
                activeOpacity={0.8}
              >
                <Text
                  style={styles.secondaryButtonText}
                >
                  {t.joinRoom}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* =========================
            FOOTER
        ========================= */}
        <View
          style={[
            styles.footer,
            !isDesktop &&
              styles.mobileFooter,
          ]}
        >
          {/* LANGUAGE */}
          <TouchableOpacity
            onPress={() =>
              setLanguageModal(true)
            }
            style={styles.languageButton}
            activeOpacity={0.7}
          >
            <Text style={styles.footerText}>
              🌐 {t.language}
            </Text>
          </TouchableOpacity>

          {/* HELP / PRIVACY / TERMS */}
          <View style={styles.footerLinks}>
            <TouchableOpacity
              onPress={() => openInfo("help")}
              activeOpacity={0.7}
            >
              <Text style={styles.footerText}>
                {t.help}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                openInfo("privacy")
              }
              activeOpacity={0.7}
            >
              <Text style={styles.footerText}>
                {t.privacy}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                openInfo("terms")
              }
              activeOpacity={0.7}
            >
              <Text style={styles.footerText}>
                {t.terms}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* =========================
          LANGUAGE MODAL
      ========================= */}
      <Modal
        visible={languageModal}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setLanguageModal(false)
        }
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.languageModal,
              !isDesktop &&
                styles.mobileLanguageModal,
            ]}
          >
            {/* HEADER */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Language
              </Text>

              <TouchableOpacity
                onPress={() =>
                  setLanguageModal(false)
                }
                activeOpacity={0.7}
              >
                <Text style={styles.closeButton}>
                  ×
                </Text>
              </TouchableOpacity>
            </View>

            {/* LANGUAGE LIST */}
            <ScrollView
              style={styles.languageList}
              showsVerticalScrollIndicator={false}
            >
              {languages.map((code) => {
                const selected =
                  language === code;

                return (
                  <TouchableOpacity
                    key={code}
                    style={[
                      styles.languageOption,
                      selected &&
                        styles.selectedLanguage,
                    ]}
                    onPress={() => {
                      setLanguage(code);
                      setLanguageModal(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.languageOptionText,
                        selected &&
                          styles.selectedLanguageText,
                      ]}
                    >
                      {translations[code].language}
                    </Text>

                    {selected && (
                      <Text style={styles.check}>
                        ✓
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* =========================
          HELP / PRIVACY / TERMS MODAL
      ========================= */}
      <Modal
        visible={infoModal}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setInfoModal(false)
        }
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.infoModal,
              !isDesktop &&
                styles.mobileInfoModal,
            ]}
          >
            {/* HEADER */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {getInfoTitle()}
              </Text>

              <TouchableOpacity
                onPress={() =>
                  setInfoModal(false)
                }
                activeOpacity={0.7}
              >
                <Text style={styles.closeButton}>
                  ×
                </Text>
              </TouchableOpacity>
            </View>

            {/* TEXT ONLY */}
            <ScrollView
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.infoText}>
                {getInfoText()}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  /* =========================
      CONTAINER
  ========================= */

  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
  },

  /* =========================
      MAIN CARD
  ========================= */

  mainCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 12,

    elevation: 4,
    overflow: "hidden",
  },

  desktopCard: {
    width: "100%",
    maxWidth: 1050,
    minHeight: 570,
    alignSelf: "center",
    flexDirection: "row",
  },

  mobileCard: {
    width: "100%",
    alignSelf: "center",
  },

  /* =========================
      LEFT SIDE
  ========================= */

  leftSection: {
    flex: 1,
    backgroundColor: "#FAF9FC",
    alignItems: "center",
    justifyContent: "center",
    padding: 40,
  },

  mobileLeftSection: {
    minHeight: 330,
    paddingVertical: 35,
  },

  brandArea: {
    alignItems: "center",
  },

  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.purple,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  logoText: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: "700",
  },

  classoraText: {
    fontSize: 32,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 7,
  },

  tagline: {
    fontSize: 14,
    color: COLORS.gray,
  },

  classoraImage: {
    width: "90%",
    height: 230,
    marginTop: 25,
  },

  /* =========================
      RIGHT SIDE
  ========================= */

  rightSection: {
    flex: 0.9,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 55,
    paddingVertical: 50,
  },

  mobileRightSection: {
    paddingHorizontal: 28,
    paddingVertical: 40,
    alignItems: "center",
  },

  welcomeText: {
    width: "100%",
    fontSize: 28,
    fontWeight: "700",
    color: COLORS.text,
    textAlign: "center",
    marginBottom: 10,
  },

  subtitle: {
    width: "100%",
    fontSize: 15,
    color: COLORS.gray,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 30,
  },

  /* =========================
      ROOM BUTTONS
  ========================= */

  buttonContainer: {
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
  },

  primaryButton: {
    height: 48,
    borderRadius: 8,
    backgroundColor: COLORS.purple,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "600",
  },

  secondaryButton: {
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.purple,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },

  secondaryButtonText: {
    color: COLORS.purple,
    fontSize: 14,
    fontWeight: "600",
  },

  /* =========================
      FOOTER
  ========================= */

  footer: {
    width: "100%",
    maxWidth: 1050,
    alignSelf: "center",

    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",

    marginTop: 18,
    paddingHorizontal: 4,
  },

  mobileFooter: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 14,
  },

  languageButton: {
    flexDirection: "row",
    alignItems: "center",
  },

  footerLinks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 22,
  },

  footerText: {
    fontFamily: "Arial",
    fontSize: 10,
    color: "#6B7280",
  },

  /* =========================
      MODAL BACKGROUND
  ========================= */

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  /* =========================
      LANGUAGE MODAL
  ========================= */

  languageModal: {
    width: 360,
    maxWidth: "100%",
    maxHeight: "75%",

    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 22,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.2,
    shadowRadius: 15,

    elevation: 8,
  },

  mobileLanguageModal: {
    width: "100%",
  },

  /* =========================
      HELP / PRIVACY / TERMS MODAL
  ========================= */

  infoModal: {
    width: 430,
    maxWidth: "100%",
    maxHeight: "70%",

    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 24,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.2,
    shadowRadius: 15,

    elevation: 8,
  },

  mobileInfoModal: {
    width: "100%",
  },

  /* =========================
      MODAL HEADER
  ========================= */

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },

  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
  },

  closeButton: {
    fontSize: 28,
    color: COLORS.gray,
    fontWeight: "300",
    lineHeight: 28,
  },

  /* =========================
      LANGUAGE LIST
  ========================= */

  languageList: {
    maxHeight: 450,
  },

  languageOption: {
    minHeight: 48,
    borderRadius: 8,
    paddingHorizontal: 14,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",

    marginBottom: 5,
  },

  selectedLanguage: {
    backgroundColor: "#F0EBFA",
  },

  languageOptionText: {
    fontSize: 14,
    color: COLORS.text,
  },

  selectedLanguageText: {
    color: COLORS.purple,
    fontWeight: "600",
  },

  check: {
    color: COLORS.purple,
    fontSize: 17,
    fontWeight: "700",
  },

  /* =========================
      INFORMATION TEXT
  ========================= */

  infoText: {
    fontSize: 14,
    color: COLORS.gray,
    lineHeight: 23,
  },
});