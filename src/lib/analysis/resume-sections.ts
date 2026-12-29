/** Extract only text actually present in the document; layouts are not inferred from prose. */
const HEADINGS: Record<string, RegExp> = {
  summary: /^(?:summary|profile|professional summary|objective|career objective)$/i,
  experience: /^(?:experience|work experience|professional experience|employment history|internships?)$/i,
  education: /^(?:education|academic background|qualifications)$/i,
  skills: /^(?:skills|technical skills|core skills|competencies)$/i,
  projects: /^(?:projects|selected projects|personal projects)$/i,
  certifications: /^(?:certifications|certificates|achievements|awards)$/i,
};

const WEAK_BULLET = /^(?:[•*\-–]\s*)?(?:responsible for|duties included|tasked with)\b/i;

export function extractResumeDetails(rawText: string) {
  const sections: Record<string, string[]> = Object.fromEntries(Object.keys(HEADINGS).map((key) => [key, []]));
  let active: string | null = null;
  const lines = rawText.split(/\r?\n/);

  for (const line of lines) {
    const text = line.trim();
    if (!text) continue;
    const match = Object.entries(HEADINGS).find(([, pattern]) => pattern.test(text.replace(/:\s*$/, "")));
    if (match) { active = match[0]; continue; }
    if (active && sections[active].join(" ").length < 5_000) sections[active].push(text.slice(0, 500));
  }

  const email = rawText.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i)?.[0] ?? null;
  const phone = rawText.match(/(?:\+?\d[\d ().-]{7,}\d)/)?.[0] ?? null;
  const weakBullets = lines.map((line) => line.trim()).filter((line) => WEAK_BULLET.test(line)).slice(0, 8).map((original) => ({
    original: original.slice(0, 500),
    suggestion: "Start with a specific action verb and add a truthful outcome or metric if available.",
  }));
  const atsWarnings: string[] = [];
  if (!email) atsWarnings.push("No email address was detected in the extracted text.");
  if (!phone) atsWarnings.push("No phone number was detected in the extracted text.");
  if (Object.values(sections).filter((items) => items.length).length < 2) atsWarnings.push("Some section headings may be missing or may use an unusual layout.");
  atsWarnings.push("Images, tables, and multi-column layouts cannot be reliably assessed from extracted text alone. Review the original document manually.");
  return { contact: { email, phone }, sections, weakBullets, atsWarnings };
}
