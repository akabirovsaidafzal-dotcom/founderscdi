import fs from "node:fs";
import path from "node:path";
import { Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

// Geist (SIL Open Font License) — covers Latin + Cyrillic for Uzbek/Russian translations.
let fontReady = false;
export function ensureFonts() {
  if (fontReady) return;
  Font.register({ family: "Geist", src: path.join(process.cwd(), "assets", "fonts", "Geist-Regular.ttf") });
  Font.registerHyphenationCallback((w) => [w]);
  fontReady = true;
}
/** Text for the Geist font: keep Cyrillic, map the Uzbek okina to a supported quote. */
export const uniText = (s: string | null | undefined) => (s ?? "").replace(/[ʻʼ]/g, "‘");

export const C = { ink: "#1F2023", red: "#ED1515", muted: "#6B6A70", line: "#e2dfdb", paper: "#F7F6F4", green: "#15803D", greenBg: "#DCFCE7", redBg: "#FDE4E4", amber: "#A16207", amberBg: "#FEF9C3" };

let logoCache: Buffer | null = null;
export function logoPng() {
  if (!logoCache) logoCache = fs.readFileSync(path.join(process.cwd(), "public", "brand", "logo-red.png"));
  return logoCache;
}

/** Built-in PDF fonts are Latin-1 only — map the few characters that fall outside it. */
export function pdfText(s: string | null | undefined) {
  return (s ?? "")
    .replace(/[ʻʼ‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x00-\xFF]/g, "");
}

export const s = StyleSheet.create({
  page: { paddingTop: 58, paddingBottom: 56, paddingHorizontal: 48, fontSize: 10.5, fontFamily: "Helvetica", color: C.ink, lineHeight: 1.4 },
  h1: { fontSize: 18, fontFamily: "Helvetica-Bold", marginBottom: 8 },
  h2: { fontSize: 13, fontFamily: "Helvetica-Bold", marginBottom: 6, marginTop: 10 },
  small: { fontSize: 8.5, color: C.muted },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: C.muted },
});

let markCache: Buffer | null = null;
export function markPng() {
  if (!markCache) markCache = fs.readFileSync(path.join(process.cwd(), "public", "brand", "mark-red.png"));
  return markCache;
}

/**
 * Balanced cover: logo, title, student, and either a score or a document label
 * (e.g. "Practice paper", "Study sheet") — never a stray "Clean" tag.
 */
export function Cover({
  title,
  subtitle,
  name,
  studentId,
  score,
  scoreLabel = "SCORE",
  date,
}: {
  title: string;
  subtitle: string;
  name: string;
  studentId: string;
  score: string;
  scoreLabel?: string;
  date: string;
}) {
  const bars = [0, 1, 2, 3, 4, 5, 6];
  const numeric = /^[\d.\s/-]+$/.test(score);
  return (
    <Page size="A4" style={{ padding: 0, fontFamily: "Helvetica", color: C.ink }}>
      {bars.map((i) => (
        <View key={`t${i}`} style={{ position: "absolute", top: i * 22, right: 0, width: 150 - i * 12, height: 12, backgroundColor: C.red, opacity: 0.07 + i * 0.012 }} />
      ))}
      {bars.map((i) => (
        <View key={`b${i}`} style={{ position: "absolute", bottom: 14 + i * 22, left: 0, width: 180 - i * 18, height: 12, backgroundColor: C.red, opacity: 0.05 + i * 0.01 }} />
      ))}
      <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 8, backgroundColor: C.red }} />
      <View style={{ position: "absolute", top: 560, left: 48, width: 499, height: 1, backgroundColor: C.line }} />
      <View style={{ position: "absolute", top: 120, left: 0, right: 0, alignItems: "center" }}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={logoPng()} style={{ width: 170 }} />
      </View>
      <View style={{ position: "absolute", top: 360, left: 48, right: 48, alignItems: "center" }}>
        <Text style={{ fontSize: 9, letterSpacing: 3, color: C.red, fontFamily: "Helvetica-Bold" }}>{pdfText(subtitle.toUpperCase())}</Text>
        <Text style={{ fontSize: 30, fontFamily: "Helvetica-Bold", marginTop: 10, textAlign: "center" }}>{pdfText(title)}</Text>
      </View>
      <View style={{ position: "absolute", top: 600, left: 48, right: 48, flexDirection: "row" }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 8.5, color: C.muted, letterSpacing: 1.5 }}>NAME</Text>
          <Text style={{ fontSize: 16, fontFamily: "Helvetica-Bold", marginTop: 4 }}>{pdfText(name)}</Text>
          <Text style={{ fontSize: 9, color: C.muted, marginTop: 2 }}>Student ID {studentId}</Text>
        </View>
        <View style={{ width: 200, alignItems: "flex-end" }}>
          <Text style={{ fontSize: 8.5, color: C.muted, letterSpacing: 1.5 }}>{pdfText(scoreLabel)}</Text>
          <Text style={{ fontSize: numeric ? (score.length > 6 ? 22 : 34) : 17, fontFamily: "Helvetica-Bold", marginTop: numeric ? 2 : 6, color: numeric ? C.red : C.ink }}>{pdfText(score)}</Text>
        </View>
      </View>
      <Text style={{ position: "absolute", bottom: 40, left: 48, fontSize: 8, color: C.muted }}>Founders English School · founderscdi.uz · +998 71 205 03 33</Text>
      <Text style={{ position: "absolute", bottom: 40, right: 48, fontSize: 8, color: C.muted }}>{date}</Text>
    </Page>
  );
}

/** Running header on content pages: brand mark, document title, section. */
export function Header({ title, section }: { title: string; section?: string }) {
  return (
    <View fixed style={{ position: "absolute", top: 20, left: 48, right: 48, flexDirection: "row", alignItems: "center", borderBottomWidth: 0.8, borderColor: C.line, paddingBottom: 7 }}>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image src={markPng()} style={{ width: 11, height: 12, marginRight: 7 }} />
      <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold", letterSpacing: 1.2, color: C.ink }}>FOUNDERS CDI</Text>
      <Text style={{ fontSize: 8, color: C.muted, marginLeft: 8, flex: 1 }}>{pdfText(title)}</Text>
      {section ? <Text style={{ fontSize: 8, color: C.red, fontFamily: "Helvetica-Bold", letterSpacing: 1 }}>{pdfText(section.toUpperCase())}</Text> : null}
    </View>
  );
}

export function Footer({ label }: { label: string }) {
  return (
    <View style={s.footer} fixed>
      <Text>{pdfText(label)}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}
