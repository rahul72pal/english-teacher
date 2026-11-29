import { useCallback, useEffect, useMemo, useState } from "react";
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
import { Ionicons } from "@expo/vector-icons";

import {
  api,
  teacherResultsApi,
  type ClassroomTeacherView,
  type Session,
  type TeacherStudentDetail,
  type TeacherStudentItem,
  type TeacherStudentResultRow,
} from "./index";
import { themes } from "./theme";
import { ResultDetailScreen } from "./TeacherResultsTab";

interface StudentsTabProps {
  session: Session;
  initialClassroomId?: string | null;
  onNavigateToResults?: (testId?: string) => void;
}

const TOP_PADDING =
  Platform.OS === "ios"
    ? 56
    : StatusBar.currentHeight
    ? StatusBar.currentHeight + 12
    : 44;

export default function StudentsTab({
  session,
  initialClassroomId,
  onNavigateToResults,
}: StudentsTabProps) {
  const theme = themes.teacher;

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [activeResultId, setActiveResultId] = useState<string | null>(null);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string | null>(
    initialClassroomId ?? null
  );

  const [students, setStudents] = useState<TeacherStudentItem[]>([]);
  const [classrooms, setClassrooms] = useState<ClassroomTeacherView[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [classRes, studRes] = await Promise.all([
        api.teacherClassrooms(session.token),
        teacherResultsApi.listStudents(
          session.token,
          selectedClassroomId || undefined,
          searchQuery.trim() || undefined
        ),
      ]);
      setClassrooms(classRes.classrooms || []);
      setStudents(studRes.students || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session.token, selectedClassroomId, searchQuery]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (activeResultId) {
    return (
      <ResultDetailScreen
        session={session}
        resultId={activeResultId}
        onBack={() => setActiveResultId(null)}
      />
    );
  }

  if (selectedStudentId) {
    return (
      <StudentDetailScreen
        session={session}
        studentId={selectedStudentId}
        onBack={() => setSelectedStudentId(null)}
        onOpenResult={(resultId) => setActiveResultId(resultId)}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Students</Text>
        <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
          Enrolled students across your classrooms
        </Text>
      </View>

      {/* Classroom filter chips */}
      <View style={styles.chipScrollContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[{ id: "all", name: "All Classrooms" }, ...classrooms]}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.chipList}
          renderItem={({ item }) => {
            const isSelected =
              item.id === "all"
                ? selectedClassroomId === null
                : selectedClassroomId === item.id;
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
                onPress={() =>
                  setSelectedClassroomId(item.id === "all" ? null : item.id)
                }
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

      {/* Search Input */}
      <View
        style={[
          styles.searchBar,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Ionicons name="search-outline" size={18} color={theme.subtext} />
        <TextInput
          style={[styles.searchInput, { color: theme.text }]}
          placeholder="Search by student name or email..."
          placeholderTextColor={theme.subtext}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery("")}>
            <Ionicons name="close-circle" size={18} color={theme.subtext} />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Text style={{ color: theme.danger, textAlign: "center" }}>{error}</Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: theme.accent }]}
            onPress={() => {
              setLoading(true);
              loadData();
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "700" }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={students}
          keyExtractor={(item) => item.student_id}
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
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={48} color={theme.subtext} />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No students found
              </Text>
              <Text style={[styles.emptySubtitle, { color: theme.subtext }]}>
                {searchQuery
                  ? "Try adjusting your search criteria"
                  : "Invite students to join your classroom using the join code"}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <StudentCard
              student={item}
              theme={theme}
              onPress={() => setSelectedStudentId(item.student_id)}
            />
          )}
        />
      )}
    </View>
  );
}

function StudentCard({
  student,
  theme,
  onPress,
}: {
  student: TeacherStudentItem;
  theme: any;
  onPress: () => void;
}) {
  const initials = student.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const scoreColor =
    student.average_percentage >= 70
      ? "#2e7d32"
      : student.average_percentage >= 40
      ? "#b45309"
      : theme.danger;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <View style={[styles.avatarCircle, { backgroundColor: theme.accentSoft }]}>
          <Text style={[styles.avatarText, { color: theme.accent }]}>
            {initials || "S"}
          </Text>
        </View>

        <View style={styles.cardInfo}>
          <View style={styles.nameRow}>
            <Text style={[styles.studentName, { color: theme.text }]} numberOfLines={1}>
              {student.name}
            </Text>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: student.is_active ? "#e8f5e9" : "#f5f5f5",
                  borderColor: student.is_active ? "#a5d6a7" : "#e0e0e0",
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: student.is_active ? "#2e7d32" : "#757575" },
                ]}
              >
                {student.is_active ? "Active" : "Inactive"}
              </Text>
            </View>
          </View>

          <Text style={[styles.studentEmail, { color: theme.subtext }]} numberOfLines={1}>
            {student.email}
          </Text>

          <View style={styles.classroomRow}>
            <Ionicons name="school-outline" size={13} color={theme.subtext} />
            <Text style={[styles.classroomName, { color: theme.subtext }]} numberOfLines={1}>
              {student.classroom_name || "Enrolled"}
              {student.classrooms.length > 1
                ? ` (+${student.classrooms.length - 1} more)`
                : ""}
            </Text>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
      </View>

      <View style={[styles.cardStats, { borderTopColor: theme.border }]}>
        <View style={styles.statBox}>
          <Text style={[styles.statValue, { color: theme.text }]}>
            {student.tests_attempted}
          </Text>
          <Text style={[styles.statLabel, { color: theme.subtext }]}>Tests Attempted</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={[styles.statValue, { color: scoreColor }]}>
            {student.average_percentage}%
          </Text>
          <Text style={[styles.statLabel, { color: theme.subtext }]}>Avg Score</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function StudentDetailScreen({
  session,
  studentId,
  onBack,
  onOpenResult,
}: {
  session: Session;
  studentId: string;
  onBack: () => void;
  onOpenResult: (resultId: string) => void;
}) {
  const theme = themes.teacher;

  const [detail, setDetail] = useState<TeacherStudentDetail | null>(null);
  const [results, setResults] = useState<TeacherStudentResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStudentData = useCallback(async () => {
    setError(null);
    try {
      const [detailRes, resultsRes] = await Promise.all([
        teacherResultsApi.getStudent(session.token, studentId),
        teacherResultsApi.getStudentResults(session.token, studentId),
      ]);
      setDetail(detailRes.student);
      setResults(resultsRes.results);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [session.token, studentId]);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.bg }]}>
        <TouchableOpacity onPress={onBack} style={{ marginBottom: 16 }}>
          <Text style={{ color: theme.accent, fontWeight: "700" }}>← Back to Students</Text>
        </TouchableOpacity>
        <Text style={{ color: theme.danger }}>{error || "Student not found"}</Text>
      </View>
    );
  }

  const initials = detail.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={[styles.detailContent, { paddingTop: TOP_PADDING }]}
      data={results}
      keyExtractor={(item) => item.result_id}
      ListHeaderComponent={
        <View style={{ marginBottom: 16 }}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={20} color={theme.accent} />
            <Text style={[styles.backText, { color: theme.accent }]}>Back to Students</Text>
          </TouchableOpacity>

          {/* Student Profile Header */}
          <View
            style={[
              styles.profileCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.largeAvatar, { backgroundColor: theme.accentSoft }]}>
              <Text style={[styles.largeAvatarText, { color: theme.accent }]}>
                {initials || "S"}
              </Text>
            </View>
            <Text style={[styles.profileName, { color: theme.text }]}>
              {detail.name}
            </Text>
            <Text style={[styles.profileEmail, { color: theme.subtext }]}>
              {detail.email}
            </Text>

            <View style={styles.classroomBadgesRow}>
              {detail.classrooms.map((c) => (
                <View
                  key={c.id}
                  style={[
                    styles.classChip,
                    { backgroundColor: theme.bg, borderColor: theme.border },
                  ]}
                >
                  <Ionicons name="school-outline" size={12} color={theme.subtext} />
                  <Text style={[styles.classChipText, { color: theme.subtext }]}>
                    {c.name}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Summary Stat Cards */}
          <View style={styles.statsRow}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons name="document-text-outline" size={20} color={theme.accent} />
              <Text style={[styles.statNumber, { color: theme.text }]}>
                {detail.total_tests_attempted}
              </Text>
              <Text style={[styles.statCardLabel, { color: theme.subtext }]}>
                Attempted
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons name="stats-chart-outline" size={20} color="#2e7d32" />
              <Text style={[styles.statNumber, { color: "#2e7d32" }]}>
                {detail.average_score}%
              </Text>
              <Text style={[styles.statCardLabel, { color: theme.subtext }]}>
                Avg Score
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons name="checkmark-done-circle-outline" size={20} color="#15803d" />
              <Text style={[styles.statNumber, { color: "#15803d" }]}>
                {detail.passed_count}
              </Text>
              <Text style={[styles.statCardLabel, { color: theme.subtext }]}>
                Passed
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Ionicons name="close-circle-outline" size={20} color={theme.danger} />
              <Text style={[styles.statNumber, { color: theme.danger }]}>
                {detail.failed_count}
              </Text>
              <Text style={[styles.statCardLabel, { color: theme.subtext }]}>
                Failed
              </Text>
            </View>
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Test-wise Result History
          </Text>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Ionicons name="clipboard-outline" size={40} color={theme.subtext} />
          <Text style={[styles.emptySubtitle, { color: theme.subtext }]}>
            No completed tests found for this student yet.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.historyCardHeader}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={[styles.historyTitle, { color: theme.text }]} numberOfLines={1}>
                {item.test_title}
              </Text>
              <Text style={[styles.historyClassroom, { color: theme.subtext }]}>
                {item.classroom_name}
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: item.passed ? "#e8f5e9" : "#ffebee",
                  borderColor: item.passed ? "#a5d6a7" : "#ef9a9a",
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: item.passed ? "#2e7d32" : theme.danger },
                ]}
              >
                {item.status}
              </Text>
            </View>
          </View>

          <View style={styles.historyScoreRow}>
            <View>
              <Text style={[styles.historyScoreText, { color: theme.text }]}>
                {item.obtained_marks} / {item.total_marks}{" "}
                <Text style={{ color: item.passed ? "#2e7d32" : theme.danger }}>
                  ({item.percentage}%)
                </Text>
              </Text>
              {item.submitted_at ? (
                <Text style={[styles.historyDate, { color: theme.subtext }]}>
                  {new Date(item.submitted_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </Text>
              ) : null}
            </View>

            <TouchableOpacity
              style={[styles.viewResultButton, { backgroundColor: theme.accentSoft }]}
              onPress={() => onOpenResult(item.result_id)}
            >
              <Text style={[styles.viewResultText, { color: theme.accent }]}>
                View Result →
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    />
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
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    marginBottom: 14,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardInfo: {
    flex: 1,
    marginRight: 8,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  studentName: {
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
    marginRight: 6,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  studentEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  classroomRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    gap: 4,
  },
  classroomName: {
    fontSize: 12,
  },
  cardStats: {
    flexDirection: "row",
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  statBox: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    fontSize: 15,
    fontWeight: "800",
  },
  statLabel: {
    fontSize: 11,
    marginTop: 1,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 48,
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
  detailContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 6,
  },
  backText: {
    fontSize: 15,
    fontWeight: "700",
  },
  profileCard: {
    alignItems: "center",
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  largeAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  largeAvatarText: {
    fontSize: 24,
    fontWeight: "800",
  },
  profileName: {
    fontSize: 20,
    fontWeight: "800",
  },
  profileEmail: {
    fontSize: 13,
    marginTop: 2,
  },
  classroomBadgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 12,
    justifyContent: "center",
  },
  classChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  classChipText: {
    fontSize: 11,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  statNumber: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
  },
  statCardLabel: {
    fontSize: 10,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },
  historyCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  historyTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  historyClassroom: {
    fontSize: 12,
    marginTop: 2,
  },
  historyScoreRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 12,
  },
  historyScoreText: {
    fontSize: 16,
    fontWeight: "800",
  },
  historyDate: {
    fontSize: 11,
    marginTop: 2,
  },
  viewResultButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  viewResultText: {
    fontSize: 12,
    fontWeight: "700",
  },
});
