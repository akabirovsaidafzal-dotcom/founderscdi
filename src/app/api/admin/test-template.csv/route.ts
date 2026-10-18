import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";

export async function GET() {
  const u = await apiUser(["admin", "content_manager"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const base = { test_title: "Reading Test 21", skill: "reading", duration: 60, part: 1, passage_title: "", passage_text: "", audio_url: "", group: "", type: "", instruction: "", options: "", options_label: "", question_number: "", question_text: "", answer: "", alternatives: "", word_limit: "", explanation: "", image_url: "" };
  const rows = [
    { ...base, passage_title: "The History of Glass", passage_text: "Paste the whole passage here (first row of the part only).", group: "A", type: "TFNG", instruction: "Do the following statements agree with the information given in the passage? Write TRUE, FALSE or NOT GIVEN.", question_number: 1, question_text: "Glass was first made in Egypt.", answer: "NOT GIVEN", explanation: "The passage names Mesopotamia, not Egypt." },
    { ...base, group: "A", type: "TFNG", question_number: 2, question_text: "Early glass was clear.", answer: "FALSE" },
    { ...base, group: "B", type: "SUMMARY", instruction: "Complete the summary. Choose ONE WORD ONLY from the passage.", question_number: 3, question_text: "Roman glassmakers used a technique called [BLANK].", answer: "blowing", alternatives: "glassblowing", word_limit: 1 },
    { ...base, group: "C", type: "MCQ", instruction: "Choose the correct letter, A, B, C or D.", question_number: 4, question_text: "Why did Venice ban glassmakers from leaving?", options: "A) to protect secrets | B) to raise taxes | C) to prevent fires | D) to train apprentices", answer: "A" },
    { ...base, group: "D", type: "HEADINGS", instruction: "Choose the correct heading for each paragraph.", options: "i) An accidental discovery | ii) A closely guarded industry | iii) Glass in modern buildings", options_label: "List of Headings", question_number: 5, question_text: "Paragraph A", answer: "i" },
  ];
  return new NextResponse(toCsv(rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="founders-test-template.csv"' } });
}
