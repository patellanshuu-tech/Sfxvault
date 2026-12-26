import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";

// Issues short-lived tokens so the browser can upload audio files directly
// to Vercel Blob. This is what makes bulk ZIP uploads fast and reliable:
// the ZIP is opened in the browser and each sound goes straight to storage
// in parallel, instead of squeezing through a serverless function body.
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: [
          "audio/mpeg",
          "audio/mp3",
          "audio/wav",
          "audio/x-wav",
          "audio/wave",
          "audio/mp4",
          "audio/x-m4a",
          "audio/ogg",
          "audio/opus",
          "audio/flac",
          "audio/x-flac",
          "audio/aac",
          "audio/webm",
          "audio/aiff",
          "audio/x-aiff",
          "audio/x-ms-wma",
        ],
        addRandomSuffix: true,
        maximumSizeInBytes: 25 * 1024 * 1024,
      }),
      onUploadCompleted: async () => {
        // Metadata is saved by the client in batches via /api/sounds.
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error("Blob upload token failed", error);
    return NextResponse.json(
      { error: "Could not start the upload. Please try again." },
      { status: 400 },
    );
  }
}
