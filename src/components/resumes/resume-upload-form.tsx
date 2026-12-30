"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CircleAlert,
  FileText,
  LoaderCircle,
  Upload,
  X,
} from "lucide-react";

import {
  NEW_RESUME_UPLOAD_ACCEPT,
  validateNewResumeUpload,
} from "@/lib/resume/file-validation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { runAtsAnalysis } from "@/app/analysis/actions";

type Feedback =
  | { type: "error"; message: string }
  | { type: "confirmation"; message: string }
  | { type: "success"; message: string; resumeId?: string; confirmed?: boolean }
  | null;

function formatFileSize(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function ResumeUploadForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, startAnalysis] = useTransition();
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<"checking" | "extracting">("checking");
  const [feedback, setFeedback] = useState<Feedback>(null);

  function clearSelectedFile() {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function selectFile(candidate: File | null) {
    setFeedback(null);

    if (!candidate) {
      return;
    }

    const validationError = validateNewResumeUpload(
      candidate.name,
      candidate.size,
      candidate.type,
    );

    if (validationError) {
      clearSelectedFile();
      setFeedback({ type: "error", message: validationError });
      return;
    }

    setFile(candidate);
  }

  function uploadResume(confirmed = false) {
    if (!file) {
      setFeedback({
        type: "error",
        message: "Choose a resume before starting the upload.",
      });
      return;
    }

    setIsUploading(true);
    setProgress(0);
    setStage("checking");
    setFeedback(null);

    const formData = new FormData();
    formData.append("file", file);
    if (confirmed) formData.append("confirm", "true");

    const request = new XMLHttpRequest();
    request.open("POST", "/api/resumes/upload");

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.upload.onload = () => setStage("extracting");

    request.onerror = () => {
      setIsUploading(false);
      setFeedback({
        type: "error",
        message: "The upload connection was interrupted before a response arrived. Check your connection and your resume library before retrying to avoid a duplicate.",
      });
    };

    request.onload = () => {
      setIsUploading(false);

      let response: { error?: string; message?: string; error_code?: string; resume?: { id?: string }; detection?: { user_confirmed?: boolean } } = {};

      try {
        response = JSON.parse(request.responseText) as typeof response;
      } catch {
        response = {};
      }

      if (request.status >= 200 && request.status < 300) {
        setProgress(100);
        clearSelectedFile();
        router.refresh();
        setFeedback({
          type: "success",
          message: "Text extracted successfully. Your original file was not retained.",
          resumeId: response.resume?.id,
          confirmed: response.detection?.user_confirmed,
        });
        if (confirmed && response.resume?.id) {
          const analysisData = new FormData();
          analysisData.set("resumeId", response.resume.id);
          startAnalysis(async () => {
            try { await runAtsAnalysis(analysisData); }
            catch { setFeedback({ type: "success", message: "The document was saved, but analysis did not start. Open the analysis page to try again.", resumeId: response.resume?.id, confirmed: true }); }
          });
        }
        return;
      }

      if (response.error_code === "NEEDS_CONFIRMATION") {
        setFeedback({ type: "confirmation", message: "We’re not sure this is a resume. Analyze anyway?" });
        return;
      }

      if (request.status === 413) {
        setFeedback({ type: "error", message: "This file is too large for the hosting service. Please try a smaller PDF or DOCX." });
        return;
      }

      setFeedback({
        type: "error",
        message: response.message ?? response.error ?? "Upload failed. Please try again.",
      });
    };

    request.send(formData);
  }

  return (
    <div className="upload-form space-y-5">
      <Card className="upload-form-card border-slate-700 bg-slate-900/80">
        <CardContent className="upload-form-content p-6">
          <div className="upload-form-heading">
            <div><p className="upload-card-label">STEP 01 / YOUR RESUME</p><h2>Add your document</h2><p>Choose a file to start your analysis.</p></div>
            <span className="upload-form-counter" aria-hidden="true">01 <span>/</span> 03</span>
          </div>
          <div
            className={`resume-dropzone upload-dropzone rounded-xl border-2 border-dashed p-10 text-center transition ${
              isDragging
                ? "scale-[1.01] border-cyan-300 bg-cyan-300/10 shadow-[0_0_40px_rgba(34,211,238,0.18)] motion-reduce:transform-none"
                : "border-slate-700 bg-slate-950/40"
            }`}
            onDragEnter={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setIsDragging(false);
              selectFile(event.dataTransfer.files.item(0));
            }}
          >
            <span className="upload-drop-icon"><Upload className="size-7" aria-hidden="true" /></span>

            <h3 className="upload-drop-title text-xl font-semibold text-white">
              Upload your resume
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
              Drag a resume file here, or choose one from your computer.
              The original file is discarded after processing; extracted text stays private to your account.
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-slate-400">
              To verify the document, extracted text may be sent to OpenAI. Avoid uploading information you do not want processed by this service.
            </p>

            <p className="mt-2 text-xs text-slate-500">
              Supported: PDF and DOCX · Maximum file size: 5 MB · PDF limit: 5 pages
            </p>

            <input
              ref={inputRef}
              className="hidden"
              type="file"
              accept={NEW_RESUME_UPLOAD_ACCEPT}
              aria-label="Choose a PDF or DOCX resume"
              onChange={(event) => selectFile(event.target.files?.item(0) ?? null)}
            />

            <Button
              className="upload-choose mt-6 bg-cyan-400 text-slate-950 hover:bg-cyan-300"
              type="button"
              onClick={() => inputRef.current?.click()}
            >
              Choose resume
            </Button>
          </div>

          {file ? (
            <div className="resume-selected-file upload-selected mt-5 flex items-center justify-between gap-4 rounded-lg border border-slate-700 bg-slate-950/60 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="size-7 shrink-0 text-cyan-300" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{file.name}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {formatFileSize(file.size)}
                  </p>
                </div>
              </div>

              <Button
                aria-label="Remove selected file"
                className="shrink-0"
                disabled={isUploading || isAnalyzing}
                onClick={() => {
                  clearSelectedFile();
                  setFeedback(null);
                }}
                size="icon"
                type="button"
                variant="ghost"
              >
                <X className="size-5" />
              </Button>
            </div>
          ) : null}

          {isUploading || isAnalyzing ? (
            <div className="mt-5 space-y-2">
              <div className="flex justify-between text-sm text-slate-300">
                <span>{isAnalyzing ? "Analyzing and building report…" : stage === "checking" ? "Checking document…" : "Extracting text and checking resume…"}</span>
                {!isAnalyzing ? <span>{progress}%</span> : null}
              </div>
              {!isAnalyzing ? <Progress value={progress} aria-label="Upload progress" /> : null}
              <p className="text-xs leading-5 text-slate-400" role="status">Checking document → Extracting text → Analyzing → Building report. Analysis begins when you select Analyse resume.</p>
            </div>
          ) : null}

          <Button
            className="upload-submit mt-6 w-full bg-cyan-400 text-slate-950 hover:bg-cyan-300"
            disabled={!file || isUploading || isAnalyzing}
            onClick={() => uploadResume()}
            type="button"
          >
            {isUploading || isAnalyzing ? (
              <>
                <LoaderCircle className="animate-spin motion-reduce:animate-none" />
                Processing resume
              </>
            ) : (
              <>
                <Upload />
                Upload and extract text
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {feedback?.type === "error" ? (
        <Alert className="border-red-500/40 bg-red-500/10 text-red-100">
          <CircleAlert className="text-red-300" />
          <AlertTitle>Upload failed</AlertTitle>
          <AlertDescription>{feedback.message}</AlertDescription>
          <Button type="button" variant="outline" className="mt-3 border-red-300/40 bg-transparent text-red-100" onClick={() => inputRef.current?.click()}>Upload another file</Button>
        </Alert>
      ) : null}

      {feedback?.type === "confirmation" ? (
        <Alert role="alert" className="border-amber-400/40 bg-amber-400/10 text-amber-50">
          <CircleAlert className="text-amber-300" />
          <AlertTitle>Confirm this document</AlertTitle>
          <AlertDescription>{feedback.message} Results may be less accurate.</AlertDescription>
          <div className="mt-4 flex flex-wrap gap-2"><Button type="button" onClick={() => uploadResume(true)} className="bg-cyan-300 text-slate-950">Analyze anyway</Button><Button type="button" variant="outline" className="border-amber-300/40 bg-transparent text-amber-50" onClick={() => inputRef.current?.click()}>Upload another file</Button></div>
        </Alert>
      ) : null}

      {feedback?.type === "success" ? (
        <Alert className="border-emerald-500/40 bg-emerald-500/10 text-emerald-100">
          <CheckCircle2 className="text-emerald-300" />
          <AlertTitle>Resume ready</AlertTitle>
          <AlertDescription>
            {feedback.message}{" "}
            {feedback.confirmed ? "You confirmed this document; results may be less accurate. " : null}
            <Link className="font-medium text-cyan-300 underline" href={feedback.resumeId ? `/analysis?resume=${encodeURIComponent(feedback.resumeId)}` : "/dashboard"}>
              {feedback.resumeId ? "Open resume analysis" : "View dashboard"}
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
