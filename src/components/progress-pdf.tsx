import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from "@react-pdf/renderer";
import type { ProgressResult } from "@/lib/progress";

const styles = StyleSheet.create({
  page: {
    padding: 36,
    paddingBottom: 48,
    fontSize: 10,
    color: "#193332",
    fontFamily: "Helvetica",
  },
  title: { fontSize: 22, marginBottom: 6 },
  meta: { marginBottom: 7, color: "#4d6765" },
  totals: { backgroundColor: "#ebf6f5", padding: 9, marginBottom: 12 },
  row: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#cbdfdc",
    paddingVertical: 6,
  },
  header: { fontFamily: "Helvetica-Bold" },
  name: { width: "43%", paddingRight: 8 },
  cell: { width: "19%", paddingRight: 5 },
  footer: {
    position: "absolute",
    right: 36,
    bottom: 24,
    fontSize: 8,
    color: "#4d6765",
  },
});

export function renderProgressPdf(name: string, results: ProgressResult[]) {
  const read = results.filter((row) => row.readStatus === "Completed").length;
  const answered = results.reduce((total, row) => total + row.answered, 0);
  const questions = results.reduce((total, row) => total + row.questions, 0);
  const quizzes = results.filter(
    (row) => row.quizStatus === "Completed",
  ).length;

  return pdf(
    <Document title="Curriculum progress">
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>Curriculum progress</Text>
        <Text style={styles.meta}>{name}</Text>
        <Text style={styles.meta}>
          {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
            new Date(),
          )}
        </Text>
        <View style={styles.totals}>
          <Text>
            {read} of {results.length} lessons complete
          </Text>
          <Text>
            {quizzes} quizzes complete · {answered} of {questions} questions
            answered
          </Text>
          <Text>Open-response quizzes are tracked by completion.</Text>
        </View>
        <View style={[styles.row, styles.header]} fixed>
          <Text style={styles.name}>Lesson</Text>
          <Text style={styles.cell}>Reading</Text>
          <Text style={styles.cell}>Quiz</Text>
          <Text style={styles.cell}>Concepts</Text>
        </View>
        {results.map((row) => (
          <View key={row.path} style={styles.row} wrap={false}>
            <Text style={styles.name}>{row.title.slice(0, 180)}</Text>
            <Text style={styles.cell}>{row.readStatus}</Text>
            <Text style={styles.cell}>
              {row.quizStatus}
              {row.questions > 0
                ? " (" + row.answered + "/" + row.questions + ")"
                : ""}
            </Text>
            <Text style={styles.cell}>
              {row.conceptsCompleted}/{row.concepts}
            </Text>
          </View>
        ))}
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            pageNumber + " / " + totalPages
          }
        />
      </Page>
    </Document>,
  ).toBlob();
}
