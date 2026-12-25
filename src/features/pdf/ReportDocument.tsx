import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { GOAL_FIELDS, PARTS, PROJECT_FIELDS } from "../../content/questionnaire";
import { asList, asText, cleanSteps } from "../../lib/format";
import type { Goal, Project, SubmissionData } from "../../lib/types";

const NAVY = "#0b1f5e";
const GOLD = "#ffc400";
const MUTED = "#56608a";
const LINE = "#d9deec";

export interface ReportProps {
  name: string;
  data: SubmissionData;
  /** False falls back to built-in fonts if the brand fonts cannot load. */
  customFonts: boolean;
}

function makeStyles(custom: boolean) {
  const head = custom ? "Oswald" : "Helvetica-Bold";
  const body = custom ? "DM Sans" : "Helvetica";
  const bold = custom ? "DM Sans" : "Helvetica-Bold";
  const w = custom ? { fontWeight: 600 as const } : {};
  return StyleSheet.create({
    cover: { backgroundColor: NAVY, color: "#fff", padding: 56, justifyContent: "space-between", fontFamily: body },
    coverTop: { fontFamily: body, fontSize: 10, letterSpacing: 2.5, color: "#fff" },
    coverTitle: { fontFamily: head, fontWeight: custom ? 700 : undefined, fontSize: 44, lineHeight: 1.05, color: "#fff" },
    coverGold: { color: GOLD },
    coverName: { fontFamily: head, fontSize: 22, marginTop: 28, color: GOLD },
    coverQuote: { fontSize: 11, lineHeight: 1.5, color: "#dfe4f5", maxWidth: 360 },
    page: { paddingTop: 56, paddingBottom: 64, paddingHorizontal: 56, fontFamily: body, fontSize: 10.5, color: NAVY, lineHeight: 1.5 },
    h1: { fontFamily: head, fontWeight: custom ? 700 : undefined, fontSize: 24, color: NAVY, marginBottom: 4 },
    sub: { color: MUTED, fontSize: 10, marginBottom: 14 },
    rule: { height: 2, width: 40, backgroundColor: GOLD, marginBottom: 16 },
    q: { fontFamily: bold, ...w, fontSize: 10.5, marginTop: 10, marginBottom: 2 },
    a: { marginBottom: 4 },
    blank: { color: MUTED, fontStyle: "italic" },
    card: { borderWidth: 1, borderColor: LINE, borderRadius: 6, padding: 12, marginBottom: 12 },
    cardTitle: { fontFamily: head, fontSize: 13, marginBottom: 4 },
    li: { flexDirection: "row", marginTop: 2 },
    bullet: { width: 12 },
    box: { width: 9, height: 9, borderWidth: 1, borderColor: NAVY, marginRight: 8, marginTop: 2 },
    footer: { position: "absolute", bottom: 28, left: 56, right: 56, flexDirection: "row", justifyContent: "space-between", fontSize: 8.5, color: MUTED },
  });
}

type Styles = ReturnType<typeof makeStyles>;

function Answer({ s, text }: { s: Styles; text: string }) {
  return text.trim() ? <Text style={s.a}>{text}</Text> : <Text style={[s.a, s.blank]}>Left blank</Text>;
}

function ItemCard({ s, label, n, item, fields }: { s: Styles; label: string; n: number; item: Goal | Project; fields: readonly { key: string; label: string }[] }) {
  const rec = item as unknown as Record<string, unknown>;
  const steps = cleanSteps(item.steps);
  return (
    <View style={s.card} wrap={false}>
      <Text style={s.cardTitle}>{`${label} ${n}`.toUpperCase()}</Text>
      {fields.map((f) => (
        <View key={f.key}>
          <Text style={s.q}>{f.label}</Text>
          <Answer s={s} text={asText(rec[f.key])} />
        </View>
      ))}
      <Text style={s.q}>First steps</Text>
      {steps.length === 0 ? <Text style={[s.a, s.blank]}>Left blank</Text> : steps.map((t, i) => (
        <View style={s.li} key={i}><Text style={s.bullet}>•</Text><Text>{t}</Text></View>
      ))}
    </View>
  );
}

const hasContent = (rec: Record<string, unknown>, keys: readonly string[], steps: string[]) =>
  keys.some((k) => asText(rec[k]).trim()) || cleanSteps(steps).length > 0;

export function ReportDocument({ name, data, customFonts }: ReportProps) {
  const s = makeStyles(customFonts);
  const goals = data.goals.filter((g) => hasContent(g as unknown as Record<string, unknown>, GOAL_FIELDS.map((f) => f.key), g.steps));
  const projects = data.projects.filter((p) => hasContent(p as unknown as Record<string, unknown>, PROJECT_FIELDS.map((f) => f.key), p.steps));
  const checklist = [
    ...goals.map((g, i) => ({ title: `Goal ${i + 1}: ${g.title.trim() || "Untitled"}`, steps: cleanSteps(g.steps) })),
    ...projects.map((p, i) => ({ title: `Project ${i + 1}: ${p.name.trim() || "Untitled"}`, steps: cleanSteps(p.steps) })),
  ].filter((c) => c.steps.length > 0);

  const Footer = () => (
    <View style={s.footer} fixed>
      <Text>The Inner World Project</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );

  return (
    <Document title={`The Inner World Project: ${name}`} author="The Victor Olubodun (TVO)">
      <Page size="A4" style={s.cover}>
        <Text style={s.coverTop}>THE VICTOR OLUBODUN</Text>
        <View>
          <Text style={s.coverTitle}>THE INNER</Text>
          <Text style={s.coverTitle}>WORLD <Text style={s.coverGold}>PROJECT</Text></Text>
          <Text style={s.coverName}>{`${name}’s 2027 Reflection & Plan`.toUpperCase()}</Text>
        </View>
        <Text style={s.coverQuote}>
          “My inner world is my greatest project, and I refuse to build on an unstable foundation.”
        </Text>
      </Page>

      {PARTS.map((P) => {
        if (P.kind === "questions") {
          return (
            <Page key={P.title} size="A4" style={s.page}>
              <Text style={s.h1}>{P.title.toUpperCase()}</Text>
              <Text style={s.sub}>{P.subtitle}</Text>
              <View style={s.rule} />
              {P.values && (
                <View>
                  <Text style={s.q}>Your values</Text>
                  <Answer s={s} text={[...asList(data.answers.vals), asText(data.answers.valsOwn)].filter((x) => x.trim()).join(", ")} />
                </View>
              )}
              {P.questions?.map((q) => (
                <View key={q.key} wrap={false}>
                  <Text style={s.q}>{q.key === "msg" ? "A message to TVO" : q.label}</Text>
                  <Answer s={s} text={asText(data.answers[q.key])} />
                </View>
              ))}
              <Footer />
            </Page>
          );
        }
        const isGoals = P.kind === "goals";
        return (
          <Page key={P.title} size="A4" style={s.page}>
            <Text style={s.h1}>{P.title.toUpperCase()}</Text>
            <Text style={s.sub}>{P.subtitle}</Text>
            <View style={s.rule} />
            {isGoals
              ? (goals.length === 0 ? <Text style={s.blank}>No goals added</Text> : goals.map((g, i) => <ItemCard key={g.id} s={s} label="Goal" n={i + 1} item={g} fields={GOAL_FIELDS} />))
              : (projects.length === 0 ? <Text style={s.blank}>No projects added</Text> : projects.map((p, i) => <ItemCard key={p.id} s={s} label="Project" n={i + 1} item={p} fields={PROJECT_FIELDS} />))}
            <Footer />
          </Page>
        );
      })}

      {checklist.length > 0 && (
        <Page size="A4" style={s.page}>
          <Text style={s.h1}>KEEP YOURSELF ON TRACK</Text>
          <Text style={s.sub}>Tick each step as you take it.</Text>
          <View style={s.rule} />
          {checklist.map((c) => (
            <View key={c.title} style={{ marginBottom: 14 }} wrap={false}>
              <Text style={s.q}>{c.title}</Text>
              {c.steps.map((t, i) => (
                <View style={s.li} key={i}><View style={s.box} /><Text>{t}</Text></View>
              ))}
            </View>
          ))}
          <Footer />
        </Page>
      )}
    </Document>
  );
}
