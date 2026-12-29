import { randomUUID } from "node:crypto";
import { AI_CONFIG } from "@/lib/ai/config";
import { classifyResumeWithAi, ResumeClassifierError } from "@/lib/ai/resume-classifier";
import { detectResume, decideResumeUpload } from "@/lib/resume/classification";
import { RESUME_DETECTION_CONFIG } from "@/lib/resume/detection-config";
import { InvalidUploadBodyError, readUploadForm, UploadBodyTooLargeError } from "@/lib/resume/read-upload-form";
import { allowRequest } from "@/lib/security/rate-limit";
import { logEvent } from "@/lib/observability/log";

import {
  getResumeFileType,
  validateNewResumeUpload,
  RESUME_FILE_DEFINITIONS,
  NEW_RESUME_UPLOAD_FORMATS_LABEL,
} from "@/lib/resume/file-validation";
import {
  extractResumeDocument,
  ResumeContentValidationError,
  ResumeExtractionError,
  validateResumeFileContent,
} from "@/lib/resume/extract-text";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(error: string, status: number) {
  return Response.json({ error, message: error }, { status });
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonError("You must be signed in to upload a resume.", 401);
    }

    const limit = allowRequest(`upload:${user.id}`, { limit: 5, windowMs: 60_000 });
    if (!limit.allowed) return Response.json({ error: "Too many uploads. Please wait and try again." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });

    const formData = await readUploadForm(request, RESUME_DETECTION_CONFIG.maxUploadBytes + 128 * 1024);
    const uploadedFile = formData.get("file");

    if (!(uploadedFile instanceof File)) {
      return jsonError("Choose a resume file before uploading.", 400);
    }

    const validationError = validateNewResumeUpload(
      uploadedFile.name,
      uploadedFile.size,
      uploadedFile.type,
    );

    if (validationError) {
      return jsonError(validationError, 400);
    }

    const fileType = getResumeFileType(uploadedFile.name);

    if (!fileType) {
      return jsonError(`Supported formats: ${NEW_RESUME_UPLOAD_FORMATS_LABEL}.`, 400);
    }

    const buffer = Buffer.from(await uploadedFile.arrayBuffer());
    validateResumeFileContent(fileType, buffer);

    const { rawText, metrics } = await extractResumeDocument(fileType, buffer);
    const detection = detectResume(rawText);
    const decision = await decideResumeUpload(detection, () => {
      if (!AI_CONFIG.classifierEnabled) throw new ResumeClassifierError();
      return classifyResumeWithAi(rawText);
    }, formData.get("confirm") === "true");
    logEvent("resume.classification", { decision: decision.status, score: detection.score, timestamp: new Date().toISOString() });

    if (decision.status !== "accepted") {
      const error_code = decision.status === "confirmation" ? "NEEDS_CONFIRMATION" : "NOT_A_RESUME";
      const displayType = decision.documentType?.replaceAll("_", " ");
      const message = decision.status === "confirmation"
        ? "We're not sure this is a resume. Analyze anyway?"
        : decision.source === "ai" && displayType
          ? `This looks like ${/^[aeiou]/i.test(displayType) ? "an" : "a"} ${displayType}, not a resume. Upload your resume (PDF or DOCX) to get your analysis.`
          : "We couldn't detect a resume in this file. Resumes usually include sections such as Experience, Education, and Skills.";
      return Response.json({ error_code, error: message, message, score: detection.score,
        document_type: decision.documentType, signals: detection.signals }, { status: 422 });
    }

    // Files are processed in memory and never stored. This sentinel satisfies
    // the existing non-null column while distinguishing old stored originals.
    const storagePath = `extracted-only:${requestId}`;

    const contentType = RESUME_FILE_DEFINITIONS[fileType].mimeType;

    const { data: resume, error: databaseError } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        file_name: uploadedFile.name,
        file_url: storagePath,
        file_type: contentType,
        file_size_bytes: uploadedFile.size,
        raw_text: rawText,
        parsed_data: { extraction: metrics, document_gate: {
          accepted: true, user_confirmed: decision.userConfirmed, detection_score: detection.score,
          signals: detection.signals, negative_signals: detection.negative_signals,
          source: decision.source, document_type: decision.documentType,
        } },
        processing_status: "completed",
      })
      .select("id, file_name, file_type, file_size_bytes, processing_status, created_at")
      .single();

    if (databaseError) {
      console.error("Resume database insert failed", { code: databaseError.code });
      return jsonError(
        "Your resume record could not be created. Please try again.",
        500,
      );
    }

    return Response.json({ resume, detection: { ...detection, user_confirmed: decision.userConfirmed } }, { status: 201 });
  } catch (error) {
    if (error instanceof UploadBodyTooLargeError) {
      return jsonError("This upload is too large.", 413);
    }

    if (error instanceof InvalidUploadBodyError) {
      return jsonError("The upload could not be read. Please choose a file and try again.", 400);
    }

    if (error instanceof ResumeContentValidationError) {
      return jsonError(error.message, 400);
    }

    if (error instanceof ResumeExtractionError) {
      return jsonError(error.message.includes("OCR is required")
        ? "This PDF looks like a scanned image. Please upload a text-based PDF or DOCX."
        : error.message, 422);
    }

    console.error("Resume upload failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return jsonError("Something went wrong while uploading your resume.", 500);
  }
}
