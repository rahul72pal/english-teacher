import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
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
  type TeacherResultDetail,
  type TeacherResultRow,
  type TeacherStudentDetail,
  type TeacherStudentItem,
  type TeacherStudentResultRow,
  type TestEnrolledStudent,
  type TestItem,
  type TestResultsStats,
} from "./index";
import { themes, type Theme } from "./theme";

const TOP_PADDING =
  Platform.OS === "ios"
    ? 56
    : StatusBar.currentHeight
    ? StatusBar.currentHeight + 12
    : 44;

const TYPE_LABELS: Record<string, string> = {
  mcq: "MCQ",
  true_false: "True / False",
  descriptive: "Descriptive",
};

interface TeacherResultsTabProps {
  session: Session;
  initialTestId?: string | null;
  initialStudentId?: string | null;
}

type Perspective = "test_wise" | "student_wise";

export default function TeacherResultsTab({
  session,
  initialTestId,
  initialStudentId,
}: TeacherResultsTabProps) {
  const theme = themes.teacher;

  const [perspective, setPerspective] = useState<Perspective>(
    initialStudentId ? "student_wise" : "test_wise"
  );

  // Selected entities for navigation
  const [selectedTestId, setSelectedTestId] = useState<string | null>(
    initialTestId ?? null
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    initialStudentId ?? null
  );
  const [activeResultId, setActiveResultId] = useState<string | null>(null);

  // If a result is currently active, show the unified ResultDetailScreen
  if (activeResultId) {
    return (
      <ResultDetailScreen
        session={session}
        resultId={activeResultId}
        onBack={() => setActiveResultId(null)}
      />
    );
  }

  // If a specific test is selected in test-wise view
  if (perspective === "test_wise" && selectedTestId) {
    return (
      <TestResultsScreen
        session={session}
        testId={selectedTestId}
        onBack={() => setSelectedTestId(null)}
        onOpenResult={(resultId) => setActiveResultId(resultId)}
      />
    );
  }

  // If a specific student is selected in student-wise view
  if (perspective === "student_wise" && selectedStudentId) {
    return (
      <StudentResultsView
        session={session}
        studentId={selectedStudentId}
        onBack={() => setSelectedStudentId(null)}
        onOpenResult={(resultId) => setActiveResultId(resultId)}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Results & Evaluation</Text>
        <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
          Track performance test-wise or student-wise
        </Text>

        {/* Dual Tab Segment Switcher */}
        <View
          style={[
            styles.segmentContainer,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.segmentButton,
              perspective === "test_wise" && {
                backgroundColor: theme.accent,
              },
            ]}
            onPress={() => setPerspective("test_wise")}
            activeOpacity={0.8}
          >
            <Ionicons
              name="document-text-outline"
              size={16}
              color={perspective === "test_wise" ? "#fff" : theme.subtext}
            />
            <Text
              style={[
                styles.segmentText,
                { color: perspective === "test_wise" ? "#fff" : theme.subtext },
              ]}
            >
              Test-wise
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentButton,
              perspective === "student_wise" && {
                backgroundColor: theme.accent,
              },
            ]}
            onPress={() => setPerspective("student_wise")}
            activeOpacity={0.8}
          >
            <Ionicons
              name="people-outline"
              size={16}
              color={perspective === "student_wise" ? "#fff" : theme.subtext}
            />
            <Text
              style={[
                styles.segmentText,
                { color: perspective === "student_wise" ? "#fff" : theme.subtext },
              ]}
            >
              Student-wise
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tab Body */}
      {perspective === "test_wise" ? (
        <TestWiseList session={session} onSelectTest={(id) => setSelectedTestId(id)} />
      ) : (
        <StudentWiseList
          session={session}
          onSelectStudent={(id) => setSelectedStudentId(id)}
        />
      )}
    </View>
  );
}

// ==========================================
// 1. TEST-WISE PERSPECTIVE (LIST OF TESTS)
// ==========================================

function TestWiseList({
  session,
  onSelectTest,
}: {
  session: Session;
  onSelectTest: (testId: string) => void;
}) {
  const theme = themes.teacher;
  const [tests, setTests] = useState<TestItem[]>([]);
  const [classrooms, setClassrooms] = useState<ClassroomTeacherView[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTests = useCallback(async () => {
    setError(null);
    try {
      const [testsRes, classRes] = await Promise.all([
        api.teacherTests(session.token),
        api.teacherClassrooms(session.token),
      ]);
      setTests(testsRes.tests || []);
      setClassrooms(classRes.classrooms || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session.token]);

  useEffect(() => {
    loadTests();
  }, [loadTests]);

  const classroomMap = new Map(classrooms.map((c) => [c.id, c.name]));

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={{ color: theme.danger }}>{error}</Text>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: theme.accent }]}
          onPress={() => {
            setLoading(true);
            loadTests();
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      data={tests}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadTests();
          }}
        />
      }
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Ionicons name="document-text-outline" size={48} color={theme.subtext} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>No tests yet</Text>
          <Text style={[styles.emptySubtitle, { color: theme.subtext }]}>
            Create and publish a test from the Tests tab to see student performance.
          </Text>
        </View>
      }
      renderItem={({ item }) => {
        const className = classroomMap.get(item.classroom_id) || "Classroom";
        return (
          <TouchableOpacity
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            onPress={() => onSelectTest(item.id)}
            activeOpacity={0.7}
          >
            <View style={styles.cardHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <View style={styles.cardSubRow}>
                  <Ionicons name="school-outline" size={13} color={theme.subtext} />
                  <Text style={[styles.classroomName, { color: theme.subtext }]}>
                    {className}
                  </Text>
                  <Text style={{ color: theme.subtext }}>·</Text>
                  <Text
                    style={{
                      color:
                        item.status === "published"
                          ? "#2e7d32"
                          : item.status === "draft"
                          ? "#b45309"
                          : theme.subtext,
                      fontSize: 12,
                      fontWeight: "700",
                      textTransform: "capitalize",
                    }}
                  >
                    {item.status}
                  </Text>
                </View>
              </View>

              <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
            </View>

            <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
              <Text style={{ color: theme.subtext, fontSize: 12 }}>
                Passing: {item.passing_percentage ?? 40}%
              </Text>
              <Text style={{ color: theme.accent, fontSize: 12, fontWeight: "700" }}>
                View Performance →
              </Text>
            </View>
          </TouchableOpacity>
        );
      }}
    />
  );
}

// ==========================================
// 2. TEST RESULTS SCREEN (SUMMARY + ENROLLED STUDENTS)
// ==========================================

function TestResultsScreen({
  session,
  testId,
  onBack,
  onOpenResult,
}: {
  session: Session;
  testId: string;
  onBack: () => void;
  onOpenResult: (resultId: string) => void;
}) {
  const theme = themes.teacher;

  const [stats, setStats] = useState<TestResultsStats | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<TestEnrolledStudent[]>([]);
  const [testTitle, setTestTitle] = useState("Test Results");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const loadTestResults = useCallback(async () => {
    setError(null);
    try {
      const res = await teacherResultsApi.testResults(session.token, testId);
      setStats(res.stats);
      if (res.results && res.results.length > 0) {
        setTestTitle(res.results[0].test_title);
      }
      setEnrolledStudents(res.enrolled_students || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [session.token, testId]);

  useEffect(() => {
    loadTestResults();
  }, [loadTestResults]);

  if (loading) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.bg }]}>
        <TouchableOpacity onPress={onBack} style={{ marginBottom: 16 }}>
          <Text style={{ color: theme.accent, fontWeight: "700" }}>← Back to Tests</Text>
        </TouchableOpacity>
        <Text style={{ color: theme.danger }}>{error}</Text>
      </View>
    );
  }

  const filteredStudents = enrolledStudents.filter((s) => {
    if (statusFilter === "all") return true;
    return s.attempt_status.toLowerCase() === statusFilter.toLowerCase();
  });

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={[styles.detailContent, { paddingTop: TOP_PADDING }]}
      data={filteredStudents}
      keyExtractor={(item) => item.student_id}
      ListHeaderComponent={
        <View style={{ marginBottom: 16 }}>
          <TouchableOpacity onPress={onBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={20} color={theme.accent} />
            <Text style={[styles.backText, { color: theme.accent }]}>Back to Tests</Text>
          </TouchableOpacity>

          <Text style={[styles.screenHeading, { color: theme.text }]}>{testTitle}</Text>
          <Text style={[styles.screenSubheading, { color: theme.subtext }]}>
            Student attempt status & performance
          </Text>

          {/* Metric Summary Cards */}
          {stats && (
            <View style={styles.statsCardGrid}>
              <View
                style={[
                  styles.metricBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.metricVal, { color: theme.text }]}>
                  {stats.total_students}
                </Text>
                <Text style={[styles.metricLbl, { color: theme.subtext }]}>Enrolled</Text>
              </View>

              <View
                style={[
                  styles.metricBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.metricVal, { color: theme.accent }]}>
                  {stats.attempted}
                </Text>
                <Text style={[styles.metricLbl, { color: theme.subtext }]}>Submitted</Text>
              </View>

              <View
                style={[
                  styles.metricBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.metricVal, { color: "#2e7d32" }]}>
                  {stats.average_percentage}%
                </Text>
                <Text style={[styles.metricLbl, { color: theme.subtext }]}>Average</Text>
              </View>

              <View
                style={[
                  styles.metricBox,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}
              >
                <Text style={[styles.metricVal, { color: "#15803d" }]}>
                  {stats.pass_rate}%
                </Text>
                <Text style={[styles.metricLbl, { color: theme.subtext }]}>Pass Rate</Text>
              </View>
            </View>
          )}

          {/* Filter Status Chips */}
          <View style={styles.attemptFilterRow}>
            {["all", "submitted", "in progress", "not attempted"].map((f) => {
              const active = statusFilter === f;
              return (
                <TouchableOpacity
                  key={f}
                  style={[
                    styles.attemptFilterChip,
                    { borderColor: theme.border },
                    active && {
                      backgroundColor: theme.accent,
                      borderColor: theme.accent,
                    },
                  ]}
                  onPress={() => setStatusFilter(f)}
                >
                  <Text
                    style={[
                      styles.attemptFilterText,
                      { color: active ? "#fff" : theme.text },
                    ]}
                  >
                    {f === "all" ? "All Students" : f.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Enrolled Students ({filteredStudents.length})
          </Text>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Ionicons name="people-outline" size={40} color={theme.subtext} />
          <Text style={[styles.emptySubtitle, { color: theme.subtext }]}>
            No students found in this category.
          </Text>
        </View>
      }
      renderItem={({ item }) => {
        const isSubmitted = item.attempt_status === "Submitted";
        const isInProgress = item.attempt_status === "In Progress";

        const statusBg = isSubmitted
          ? "#e8f5e9"
          : isInProgress
          ? "#fff8e1"
          : "#f5f5f5";
        const statusBorder = isSubmitted
          ? "#a5d6a7"
          : isInProgress
          ? "#ffe082"
          : "#e0e0e0";
        const statusColor = isSubmitted
          ? "#2e7d32"
          : isInProgress
          ? "#b45309"
          : "#757575";

        return (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.studentItemRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={[styles.studentItemName, { color: theme.text }]} numberOfLines={1}>
                  {item.student_name}
                </Text>
                <Text style={[styles.studentItemEmail, { color: theme.subtext }]} numberOfLines={1}>
                  {item.student_email}
                </Text>
              </View>

              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusBg, borderColor: statusBorder },
                ]}
              >
                <Text style={[styles.statusText, { color: statusColor }]}>
                  {item.attempt_status}
                </Text>
              </View>
            </View>

            <View style={[styles.studentItemFooter, { borderTopColor: theme.border }]}>
              <View>
                <Text style={{ color: theme.subtext, fontSize: 12 }}>
                  Score:{" "}
                  <Text style={{ color: theme.text, fontWeight: "700" }}>
                    {item.score}
                  </Text>
                  {item.percentage != null ? ` (${item.percentage}%)` : ""}
                </Text>
                {item.evaluation_status && item.evaluation_status !== "-" ? (
                  <Text style={{ color: theme.subtext, fontSize: 11, marginTop: 2 }}>
                    Status: {item.evaluation_status}
                  </Text>
                ) : null}
              </View>

              {isSubmitted && item.result_id ? (
                <TouchableOpacity
                  style={[styles.viewResultButton, { backgroundColor: theme.accentSoft }]}
                  onPress={() => onOpenResult(item.result_id!)}
                >
                  <Text style={[styles.viewResultText, { color: theme.accent }]}>
                    View / Evaluate →
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        );
      }}
    />
  );
}

// ==========================================
// 3. STUDENT-WISE PERSPECTIVE (LIST OF STUDENTS)
// ==========================================

function StudentWiseList({
  session,
  onSelectStudent,
}: {
  session: Session;
  onSelectStudent: (studentId: string) => void;
}) {
  const theme = themes.teacher;

  const [students, setStudents] = useState<TeacherStudentItem[]>([]);
  const [classrooms, setClassrooms] = useState<ClassroomTeacherView[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStudents = useCallback(async () => {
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
    loadStudents();
  }, [loadStudents]);

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Classroom Filter Chips */}
      <View style={styles.chipScrollContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[{ id: "all", name: "All Classes" }, ...classrooms]}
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

      <FlatList
        data={students}
        keyExtractor={(item) => item.student_id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadStudents();
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={48} color={theme.subtext} />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No students</Text>
            <Text style={[styles.emptySubtitle, { color: theme.subtext }]}>
              Students enrolled in your classrooms will appear here.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const scoreColor =
            item.average_percentage >= 70
              ? "#2e7d32"
              : item.average_percentage >= 40
              ? "#b45309"
              : theme.danger;

          return (
            <TouchableOpacity
              style={[
                styles.card,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
              onPress={() => onSelectStudent(item.student_id)}
              activeOpacity={0.7}
            >
              <View style={styles.cardHeader}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.studentItemEmail, { color: theme.subtext }]}>
                    {item.email}
                  </Text>
                  <View style={styles.classroomRow}>
                    <Ionicons name="school-outline" size={12} color={theme.subtext} />
                    <Text style={{ color: theme.subtext, fontSize: 12 }}>
                      {item.classroom_name}
                    </Text>
                  </View>
                </View>

                <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
              </View>

              <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                <Text style={{ color: theme.subtext, fontSize: 12 }}>
                  Tests:{" "}
                  <Text style={{ color: theme.text, fontWeight: "700" }}>
                    {item.tests_attempted}
                  </Text>
                </Text>
                <Text style={{ color: scoreColor, fontSize: 12, fontWeight: "700" }}>
                  Avg: {item.average_percentage}%
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

// ==========================================
// 4. STUDENT RESULTS VIEW (STUDENT PROFILE + TEST HISTORY)
// ==========================================

function StudentResultsView({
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

  const loadData = useCallback(async () => {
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
    loadData();
  }, [loadData]);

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

          <Text style={[styles.screenHeading, { color: theme.text }]}>{detail.name}</Text>
          <Text style={[styles.screenSubheading, { color: theme.subtext }]}>{detail.email}</Text>

          {/* Metrics summary */}
          <View style={styles.statsCardGrid}>
            <View
              style={[
                styles.metricBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.metricVal, { color: theme.text }]}>
                {detail.total_tests_attempted}
              </Text>
              <Text style={[styles.metricLbl, { color: theme.subtext }]}>Attempted</Text>
            </View>

            <View
              style={[
                styles.metricBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.metricVal, { color: "#2e7d32" }]}>
                {detail.average_score}%
              </Text>
              <Text style={[styles.metricLbl, { color: theme.subtext }]}>Avg Score</Text>
            </View>

            <View
              style={[
                styles.metricBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.metricVal, { color: "#15803d" }]}>
                {detail.passed_count}
              </Text>
              <Text style={[styles.metricLbl, { color: theme.subtext }]}>Passed</Text>
            </View>

            <View
              style={[
                styles.metricBox,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.metricVal, { color: theme.danger }]}>
                {detail.failed_count}
              </Text>
              <Text style={[styles.metricLbl, { color: theme.subtext }]}>Failed</Text>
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
            No test results found for this student.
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
          <View style={styles.studentItemRow}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>
                {item.test_title}
              </Text>
              <Text style={[styles.studentItemEmail, { color: theme.subtext }]}>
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

          <View style={[styles.studentItemFooter, { borderTopColor: theme.border }]}>
            <View>
              <Text style={{ color: theme.text, fontWeight: "700", fontSize: 15 }}>
                {item.obtained_marks} / {item.total_marks}{" "}
                <Text style={{ color: item.passed ? "#2e7d32" : theme.danger }}>
                  ({item.percentage}%)
                </Text>
              </Text>
              {item.submitted_at ? (
                <Text style={{ color: theme.subtext, fontSize: 11, marginTop: 2 }}>
                  {new Date(item.submitted_at).toLocaleDateString()}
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

// ==========================================
// 5. UNIFIED RESULT DETAIL & EVALUATION SCREEN
// ==========================================

export function ResultDetailScreen({
  session,
  resultId,
  onBack,
}: {
  session: Session;
  resultId: string;
  onBack: () => void;
}) {
  const theme = themes.teacher;

  const [result, setResult] = useState<TeacherResultDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [evaluating, setEvaluating] = useState<{
    questionId: string;
    aiMarks: number | null;
    aiFeedback: string | null;
    maxMarks: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    teacherResultsApi
      .resultDetail(session.token, resultId)
      .then(({ result }) => setResult(result))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [session.token, resultId]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.bg }]}>
        <TouchableOpacity onPress={onBack} style={{ marginBottom: 12 }}>
          <Text style={{ color: theme.accent, fontWeight: "700" }}>← Back</Text>
        </TouchableOpacity>
        <Text style={{ color: theme.danger }}>{error}</Text>
      </View>
    );
  }

  if (!result) {
    return (
      <View style={[styles.centerContainer, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  const saveEvaluation = async (marks: number, feedback: string) => {
    if (!evaluating) return;
    setBusy(true);
    try {
      await teacherResultsApi.evaluateAnswer(
        session.token,
        resultId,
        evaluating.questionId,
        marks,
        feedback || null
      );
      setEvaluating(null);
      load();
    } catch (e) {
      Alert.alert("Save failed", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const finalizeAndPublish = () => {
    Alert.alert(
      "Publish result",
      "Recompute totals from approved marks and publish to the student?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Publish",
          onPress: async () => {
            try {
              await teacherResultsApi.publishResult(session.token, resultId);
              Alert.alert("Published", "The student can now see their finalized result.");
              load();
            } catch (e) {
              Alert.alert("Publish failed", e instanceof Error ? e.message : String(e));
            }
          },
        },
      ]
    );
  };

  const unanswered = result.answers.filter((a) => a.needs_review).length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={[styles.detailContent, { paddingTop: TOP_PADDING }]}
    >
      <TouchableOpacity onPress={onBack} style={styles.backButton}>
        <Ionicons name="arrow-back" size={20} color={theme.accent} />
        <Text style={[styles.backText, { color: theme.accent }]}>Back</Text>
      </TouchableOpacity>

      <Text style={[styles.screenHeading, { color: theme.text }]}>
        {result.student_name}
      </Text>
      <Text style={[styles.screenSubheading, { color: theme.subtext, marginBottom: 14 }]}>
        {result.test_title}
      </Text>

      {/* Score Summary Card */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            alignItems: "center",
            paddingVertical: 20,
          },
        ]}
      >
        <Text style={{ color: theme.text, fontSize: 36, fontWeight: "800" }}>
          {result.obtained_marks}
          <Text style={{ color: theme.subtext, fontSize: 18 }}> / {result.total_marks}</Text>
        </Text>
        <Text
          style={{
            color: result.passed ? "#2e7d32" : theme.danger,
            fontWeight: "700",
            fontSize: 16,
            marginTop: 4,
          }}
        >
          {result.percentage}% · {result.passed ? "Passed" : "Not passed"}
        </Text>
        {result.time_taken_seconds != null ? (
          <Text style={{ color: theme.subtext, fontSize: 12, marginTop: 6 }}>
            ⏱ Time taken: {Math.round(result.time_taken_seconds / 60)} min
          </Text>
        ) : null}
        <Text style={{ color: theme.subtext, fontSize: 12, marginTop: 6 }}>
          {result.review_status === "published"
            ? "✅ Published"
            : result.review_status === "reviewed"
            ? "✎ Reviewed"
            : "⏳ Awaiting review"}
          {unanswered > 0
            ? ` · ${unanswered} descriptive answer(s) need review`
            : ""}
        </Text>
      </View>

      {result.review_status !== "published" ? (
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.accent, marginBottom: 16 }]}
          onPress={finalizeAndPublish}
        >
          <Text style={styles.actionButtonText}>Finalize & publish result</Text>
        </TouchableOpacity>
      ) : null}

      <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 4 }]}>
        Answers & Feedback
      </Text>

      {result.answers.map((a, i) => (
        <View
          key={a.question_id}
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: a.needs_review ? theme.danger : theme.border,
              padding: 14,
            },
          ]}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginBottom: 4,
            }}
          >
            <Text style={{ color: theme.subtext, fontWeight: "700", fontSize: 12 }}>
              Q{i + 1} · {TYPE_LABELS[a.type] ?? a.type} · {a.marks} mark(s)
            </Text>
            <Text style={{ color: theme.text, fontWeight: "700" }}>
              {a.effective_marks ?? "—"} / {a.marks}
            </Text>
          </View>
          <Text style={{ color: theme.text, fontSize: 14, marginBottom: 6 }}>
            {a.question}
          </Text>
          <Text style={{ color: theme.subtext, fontSize: 13 }}>
            Student: {String(a.student_answer ?? "—")}
          </Text>
          {a.type !== "descriptive" ? (
            <Text style={{ color: theme.subtext, fontSize: 13, marginTop: 2 }}>
              Correct: {String(a.correct_answer ?? "—")} {a.is_correct ? "✓" : "✗"}
            </Text>
          ) : (
            <>
              <Text style={{ color: theme.subtext, fontSize: 13, marginTop: 4 }}>
                🤖 AI marks: {a.ai_marks ?? "—"}{" "}
                {a.ai_feedback ? `· 💬 ${a.ai_feedback}` : ""}
              </Text>
              {a.teacher_marks != null ? (
                <Text style={{ color: theme.accent, fontSize: 13, marginTop: 2 }}>
                  ✎ You: {a.teacher_marks}
                  {a.teacher_feedback ? ` · ${a.teacher_feedback}` : ""}
                </Text>
              ) : null}
              <TouchableOpacity
                style={[
                  styles.evaluateButton,
                  { backgroundColor: theme.accentSoft, marginTop: 10 },
                ]}
                onPress={() =>
                  setEvaluating({
                    questionId: a.question_id,
                    aiMarks: a.ai_marks,
                    aiFeedback: a.ai_feedback,
                    maxMarks: a.marks,
                  })
                }
              >
                <Text
                  style={{
                    color: theme.accent,
                    fontWeight: "700",
                    textAlign: "center",
                  }}
                >
                  {a.teacher_marks != null ? "Adjust marks" : "Evaluate this answer"}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      ))}

      {/* Manual evaluation modal */}
      <Modal
        visible={!!evaluating}
        transparent
        animationType="fade"
        onRequestClose={() => setEvaluating(null)}
      >
        <View style={styles.modalBg}>
          <EvaluationModal
            theme={theme}
            evaluating={evaluating}
            busy={busy}
            onCancel={() => setEvaluating(null)}
            onSave={saveEvaluation}
          />
        </View>
      </Modal>
    </ScrollView>
  );
}

function EvaluationModal({
  theme,
  evaluating,
  busy,
  onCancel,
  onSave,
}: {
  theme: Theme;
  evaluating: {
    questionId: string;
    aiMarks: number | null;
    aiFeedback: string | null;
    maxMarks: number;
  } | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (marks: number, feedback: string) => void;
}) {
  const [marks, setMarks] = useState(String(evaluating?.aiMarks ?? 0));
  const [feedback, setFeedback] = useState(evaluating?.aiFeedback ?? "");

  return (
    <View style={[styles.paletteCard, { backgroundColor: theme.surface }]}>
      <Text style={{ color: theme.text, fontWeight: "800", fontSize: 16, marginBottom: 10 }}>
        Manual evaluation
      </Text>
      {evaluating ? (
        <Text style={{ color: theme.subtext, fontSize: 13, marginBottom: 10 }}>
          AI suggested {evaluating.aiMarks}/{evaluating.maxMarks}. Max {evaluating.maxMarks}{" "}
          marks. Your marks never overwrite AI evaluation.
        </Text>
      ) : null}
      <Text style={{ color: theme.subtext, fontSize: 12, marginBottom: 4 }}>Marks</Text>
      <TextInput
        style={[
          styles.input,
          { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg },
        ]}
        keyboardType="number-pad"
        value={marks}
        onChangeText={(t) => setMarks(t.replace(/[^0-9]/g, ""))}
      />
      <Text style={{ color: theme.subtext, fontSize: 12, marginTop: 10, marginBottom: 4 }}>
        Teacher comment
      </Text>
      <TextInput
        style={[
          styles.input,
          {
            color: theme.text,
            borderColor: theme.border,
            backgroundColor: theme.bg,
            minHeight: 70,
            textAlignVertical: "top",
          },
        ]}
        placeholder="Feedback for the student…"
        placeholderTextColor={theme.subtext}
        multiline
        value={feedback}
        onChangeText={setFeedback}
      />
      <TouchableOpacity
        style={[
          styles.actionButton,
          { backgroundColor: theme.accent, marginTop: 14, opacity: busy ? 0.6 : 1 },
        ]}
        disabled={busy}
        onPress={() => onSave(parseInt(marks || "0", 10), feedback)}
      >
        <Text style={styles.actionButtonText}>
          {busy ? "Saving…" : "Save evaluation"}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onCancel} style={{ marginTop: 10 }}>
        <Text style={{ color: theme.subtext, textAlign: "center" }}>Cancel</Text>
      </TouchableOpacity>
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
    marginBottom: 14,
  },
  segmentContainer: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
  },
  segmentButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: 9,
    gap: 6,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "700",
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
  detailContent: {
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
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  classroomName: {
    fontSize: 12,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 6,
  },
  backText: {
    fontSize: 15,
    fontWeight: "700",
  },
  screenHeading: {
    fontSize: 22,
    fontWeight: "800",
  },
  screenSubheading: {
    fontSize: 13,
    marginTop: 2,
    marginBottom: 14,
  },
  statsCardGrid: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 16,
  },
  metricBox: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  metricVal: {
    fontSize: 16,
    fontWeight: "800",
  },
  metricLbl: {
    fontSize: 11,
    marginTop: 2,
  },
  attemptFilterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 16,
  },
  attemptFilterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  attemptFilterText: {
    fontSize: 11,
    fontWeight: "700",
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 10,
  },
  studentItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  studentItemName: {
    fontSize: 15,
    fontWeight: "700",
  },
  studentItemEmail: {
    fontSize: 12,
    marginTop: 2,
  },
  studentItemFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "700",
  },
  viewResultButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewResultText: {
    fontSize: 12,
    fontWeight: "700",
  },
  classroomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  actionButton: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  actionButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  evaluateButton: {
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  paletteCard: {
    borderRadius: 16,
    padding: 20,
    width: "100%",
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
});
