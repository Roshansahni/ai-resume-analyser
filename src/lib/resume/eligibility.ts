import { classifyResume } from "./classification";
import { RESUME_UPLOAD_CONFIG } from "../config/resume";

/** Honor the upload decision; older records fall back to the pre-existing heuristic. */
export function isEligibleResume(rawText: string, parsedData: unknown) {
  if (!rawText.trim()) return false;
  if (!parsedData || typeof parsedData !== "object" || Array.isArray(parsedData)) {
    return classifyResume(rawText, RESUME_UPLOAD_CONFIG.resumeConfidenceThreshold).is_resume;
  }
  const gate = (parsedData as Record<string, unknown>).document_gate;
  if (!gate || typeof gate !== "object" || Array.isArray(gate)) {
    return classifyResume(rawText, RESUME_UPLOAD_CONFIG.resumeConfidenceThreshold).is_resume;
  }
  const record = gate as Record<string, unknown>;
  if (record.accepted !== true || typeof record.detection_score !== "number" || !Number.isFinite(record.detection_score) || record.detection_score < 30 || record.detection_score > 100) return false;
  return record.source === "heuristic" && record.detection_score >= 70 ||
    record.source === "ai" && record.detection_score < 70 ||
    record.source === "confirmed" && record.detection_score < 70 && record.user_confirmed === true;
}
