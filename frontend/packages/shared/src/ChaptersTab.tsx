import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";

import {
  api,
  type ChapterView,
  type ClassroomTeacherView,
  type FilePick,
  type Session,
} from "./index";
import { themes } from "./theme";
import ChapterDetailScreen from "./ChapterDetailScreen";

const TOP_PADDING =
  Platform.OS === "ios"
    ? 56
    : StatusBar.currentHeight
    ? StatusBar.currentHeight + 12
    : 44;

interface ChaptersTabProps {
  session: Session;
  initialClassroomId?: string | null;
  onNavigateToTests?: (classroomId?: string) => void;
}

export default function ChaptersTab({
  session,
  initialClassroomId,
  onNavigateToTests,
}: ChaptersTabProps) {
  const theme = themes.teacher;

  const [classrooms, setClassrooms] = useState<ClassroomTeacherView[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string | null>(
    initialClassroomId ?? null
  );
  const [chapters, setChapters] = useState<ChapterView[]>([]);
  const [activeChapter, setActiveChapter] = useState<{
    classroom: ClassroomTeacherView;
    chapter: ChapterView;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Uploading chapter state
  const [newTitle, setNewTitle] = useState("");
  const [file, setFile] = useState<FilePick | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busyChapterId, setBusyChapterId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const classRes = await api.teacherClassrooms(session.token);
      const list = classRes.classrooms || [];
      setClassrooms(list);

      const targetId = selectedClassroomId || (list.length > 0 ? list[0].id : null);
      if (!selectedClassroomId && targetId) {
        setSelectedClassroomId(targetId);
      }

      if (targetId) {
        const chapRes = await api.teacherChapters(session.token, targetId);
        setChapters(chapRes.chapters || []);
      } else {
        setChapters([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session.token, selectedClassroomId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectClassroom = async (classroomId: string) => {
    setSelectedClassroomId(classroomId);
    setLoading(true);
    try {
      const chapRes = await api.teacherChapters(session.token, classroomId);
      setChapters(chapRes.chapters || []);
    } catch (e) {
      Alert.alert("Error", e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: "application/pdf",
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets || res.assets.length === 0) return;
    const a = res.assets[0];
    setFile({
      uri: a.uri,
      name: a.name,
    });
  };

  const uploadChapter = async () => {
    if (!selectedClassroomId) {
      Alert.alert("Choose classroom", "Please select a classroom first.");
      return;
    }
    if (!newTitle.trim()) {
      Alert.alert("Title required", "Enter a title for this chapter.");
      return;
    }
    if (!file) {
      Alert.alert("PDF required", "Please pick a PDF file to upload.");
      return;
    }

    setUploading(true);
    try {
      await api.uploadChapter(session.token, selectedClassroomId, newTitle.trim(), file);
      setNewTitle("");
      setFile(null);
      await loadData();
      Alert.alert("Uploaded", "Chapter PDF uploaded and queued for processing.");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  };

  const reprocess = async (chapterId: string) => {
    setBusyChapterId(chapterId);
    try {
      await api.reprocessChapter(session.token, chapterId);
      await loadData();
    } catch (e) {
      Alert.alert("Reprocess failed", e instanceof Error ? e.message : String(e));
    } finally {
      setBusyChapterId(null);
    }
  };

  const deleteChapter = (chapterId: string, title: string) => {
    if (!selectedClassroomId) return;
    Alert.alert(
      "Delete chapter",
      `Delete "${title}"? Its PDF and AI embeddings will be removed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setBusyChapterId(chapterId);
            try {
              await api.deleteChapter(session.token, selectedClassroomId, chapterId);
              await loadData();
            } catch (e) {
              Alert.alert("Delete failed", e instanceof Error ? e.message : String(e));
            } finally {
              setBusyChapterId(null);
            }
          },
        },
      ]
    );
  };

  if (activeChapter) {
    return (
      <ChapterDetailScreen
        session={session}
        classroom={activeChapter.classroom}
        chapter={activeChapter.chapter}
        onBack={() => setActiveChapter(null)}
      />
    );
  }

  const currentClassroom = classrooms.find((c) => c.id === selectedClassroomId);

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Chapters</Text>
        <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
          Course materials and curriculum chapters
        </Text>
      </View>

      {/* Classroom filter chips */}
      <View style={styles.chipScrollContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={classrooms}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.chipList}
          renderItem={({ item }) => {
            const isSelected = selectedClassroomId === item.id;
            return (
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  { borderColor: theme.border },
                  isSelected && {
                    backgroundColor: theme.accent,
                    borderColor: theme.accent,
                  },
                ]}
                onPress={() => selectClassroom(item.id)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: isSelected ? "#ffffff" : theme.text },
                  ]}
                >
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : (
        <FlatList
          data={chapters}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
            />
          }
          ListHeaderComponent={
            <View style={{ marginBottom: 16 }}>
              {/* Add New Chapter Card */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.formTitle, { color: theme.text }]}>
                  Upload Chapter PDF
                </Text>
                <Text style={[styles.formSubtitle, { color: theme.subtext }]}>
                  Upload a PDF textbook or notes to extract content and enable AI tutoring & quizzes.
                </Text>

                <TextInput
                  style={[
                    styles.input,
                    { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg },
                  ]}
                  placeholder="Chapter title (e.g. Chapter 1: Introduction to Grammar)"
                  placeholderTextColor={theme.subtext}
                  value={newTitle}
                  onChangeText={setNewTitle}
                />

                <TouchableOpacity
                  style={[
                    styles.filePickerButton,
                    { borderColor: theme.border, backgroundColor: theme.bg },
                  ]}
                  onPress={pickFile}
                >
                  <Ionicons name="document-attach-outline" size={18} color={theme.accent} />
                  <Text style={[styles.filePickerText, { color: theme.text }]} numberOfLines={1}>
                    {file ? file.name : "Select PDF Document"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.uploadButton,
                    {
                      backgroundColor: theme.accent,
                      opacity: uploading || !newTitle.trim() || !file ? 0.6 : 1,
                    },
                  ]}
                  disabled={uploading || !newTitle.trim() || !file}
                  onPress={uploadChapter}
                >
                  <Text style={styles.uploadButtonText}>
                    {uploading ? "Uploading & Extracting..." : "Upload Chapter"}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Chapters in {currentClassroom?.name || "Classroom"} ({chapters.length})
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="book-outline" size={48} color={theme.subtext} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No chapters uploaded yet
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.subtext }]}>
                Upload your first chapter PDF above to generate questions and AI tutoring.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isProcessing = item.status === "processing";
            const isFailed = item.status === "failed";
            const isReady = item.status === "ready";

            return (
              <TouchableOpacity
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
                onPress={() => {
                  if (currentClassroom) {
                    setActiveChapter({ classroom: currentClassroom, chapter: item });
                  }
                }}
                activeOpacity={0.7}
              >
                <View style={styles.chapterHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.chapterTitle, { color: theme.text }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View style={styles.statusRow}>
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor: isReady
                              ? "#15803d"
                              : isProcessing
                              ? "#b45309"
                              : theme.danger,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusLabel,
                          {
                            color: isReady
                              ? "#15803d"
                              : isProcessing
                              ? "#b45309"
                              : theme.danger,
                          },
                        ]}
                      >
                        {isReady ? "Ready" : isProcessing ? "Processing AI embeddings" : "Failed"}
                      </Text>
                    </View>
                  </View>

                  <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
                </View>

                <View style={[styles.chapterActions, { borderTopColor: theme.border }]}>
                  {isFailed ? (
                    <TouchableOpacity
                      onPress={() => reprocess(item.id)}
                      disabled={busyChapterId === item.id}
                    >
                      <Text style={{ color: theme.accent, fontSize: 12, fontWeight: "700" }}>
                        {busyChapterId === item.id ? "Retrying..." : "Retry Processing"}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        if (currentClassroom) {
                          setActiveChapter({ classroom: currentClassroom, chapter: item });
                        }
                      }}
                    >
                      <Text style={{ color: theme.accent, fontSize: 12, fontWeight: "700" }}>
                        Read & Ask AI Tutor →
                      </Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity onPress={() => deleteChapter(item.id, item.title)}>
                    <Text style={{ color: theme.danger, fontSize: 12 }}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: TOP_PADDING,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "800",
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  chipScrollContainer: {
    marginBottom: 12,
  },
  chipList: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 4,
  },
  formSubtitle: {
    fontSize: 12,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    marginBottom: 10,
  },
  filePickerButton: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    gap: 8,
  },
  filePickerText: {
    fontSize: 13,
    flex: 1,
  },
  uploadButton: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  uploadButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 12,
  },
  chapterHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  chapterTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  chapterActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
    maxWidth: 260,
  },
});
