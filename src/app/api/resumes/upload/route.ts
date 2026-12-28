import { randomUUID } from "node:crypto";
import { AI_CONFIG } from "@/lib/ai/config";
import { classifyResumeWithAi, ResumeClassifierError } from "@/lib/ai/resume-classifier";
import { RESUME_UPLOAD_CONFIG } from "@/lib/config/resume";
import { classifyResume } from "@/lib/resume/classification";
import { allowRequest } from "@/lib/security/rate-limit";
import { logEvent } from "@/lib/observability/log";

import {
  getResumeFileType,
  getResumeFileValidationError,
  RESUME_FILE_DEFINITIONS,
  SUPPORTED_RESUME_FORMATS_LABEL,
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
  return Response.json({ error }, { status });
}

function createSafeFileName(fileName: string) {
  const cleaned = fileName
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .slice(-100);

  return cleaned || "resume";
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

    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > RESUME_UPLOAD_CONFIG.maxFileSizeBytes + 128 * 1024) {
      return jsonError("This upload is too large.", 413);
    }

    const formData = await request.formData();
    const uploadedFile = formData.get("file");

    if (!(uploadedFile instanceof File)) {
      return jsonError("Choose a resume file before uploading.", 400);
    }

    const validationError = getResumeFileValidationError(
      uploadedFile.name,
      uploadedFile.size,
      uploadedFile.type,
    );

    if (validationError) {
      return jsonError(validationError, 400);
    }

    const fileType = getResumeFileType(uploadedFile.name);

    if (!fileType) {
      return jsonError(`Supported formats: ${SUPPORTED_RESUME_FORMATS_LABEL}.`, 400);
    }

    const buffer = Buffer.from(await uploadedFile.arrayBuffer());
    validateResumeFileContent(fileType, buffer);

    const { rawText, metrics } = await extractResumeDocument(fileType, buffer);
    const threshold = RESUME_UPLOAD_CONFIG.resumeConfidenceThreshold;
    const classification = classifyResume(rawText, threshold);
    if (!classification.is_resume || classification.confidence < threshold) {
      return jsonError("This document does not appear to be a resume. Please upload a resume with sections such as education, skills, projects, or experience.", 422);
    }
    const aiClassification = AI_CONFIG.classifierEnabled ? await classifyResumeWithAi(rawText) : null;
    if (aiClassification && (!aiClassification.is_resume || aiClassification.confidence < threshold)) {
      return jsonError("This document could not be verified as a resume. Please upload your resume.", 422);
    }
    logEvent("resume.extracted", { requestId, fileType, ...metrics });

    const safeFileName = createSafeFileName(uploadedFile.name);
    const storagePath = `${user.id}/${randomUUID()}-${safeFileName}`;

    const contentType = RESUME_FILE_DEFINITIONS[fileType].mimeType;

    const { error: storageError } = await supabase.storage
      .from("resumes")
      .upload(storagePath, buffer, {
        contentType,
        upsert: false,
      });

    if (storageError) {
      return jsonError(
        "Your file could not be saved securely. Please try again.",
        500,
      );
    }

    const { data: resume, error: databaseError } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        file_name: uploadedFile.name,
        file_url: storagePath,
        file_type: contentType,
        file_size_bytes: uploadedFile.size,
        raw_text: rawText,
        parsed_data: { extraction: metrics, classification, ai_classification: aiClassification },
        processing_status: "completed",
      })
      .select("id, file_name, file_type, file_size_bytes, processing_status, created_at")
      .single();

    if (databaseError) {
      console.error("Resume database insert failed", { code: databaseError.code });
      await supabase.storage.from("resumes").remove([storagePath]);
      return jsonError(
        "The uploaded file was removed because its resume record could not be created.",
        500,
      );
    }

    return Response.json({ resume }, { status: 201 });
  } catch (error) {
    if (error instanceof ResumeContentValidationError) {
      return jsonError(error.message, 400);
    }

    if (error instanceof ResumeExtractionError) {
      return jsonError(error.message, 422);
    }

    if (error instanceof ResumeClassifierError) return jsonError(error.message, 503);

    console.error("Resume upload failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return jsonError("Something went wrong while uploading your resume.", 500);
  }
}
