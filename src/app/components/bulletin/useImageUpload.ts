"use client";
import { useState } from "react";
import { upload } from "@vercel/blob/client";
import type { UploadKind } from "@/app/contracts/bulletin";
import { imageProblem, uploadFolder } from "@/lib/bulletin/uploadRules";
import { useRegisterUpload } from "@/lib/query/bulletin";
import { useSessionUserId } from "@/lib/query/queries";
import { ApiError } from "@/lib/query/unwrap";

async function pixelSize(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const bmp = await createImageBitmap(file);
    const out = { width: bmp.width, height: bmp.height };
    bmp.close();
    return out;
  } catch {
    return null;
  }
}

/**
 * FEAT-16: put one sticker or background into storage and record it. Checks the file first in the browser
 * (type, size, pixels) so a wrong file fails at once; the website checks it again from storage.
 */
export function useImageUpload(onError: (message: string) => void) {
  const userId = useSessionUserId();
  const register = useRegisterUpload();
  const [busy, setBusy] = useState<UploadKind | null>(null);

  async function send(kind: UploadKind, file: File) {
    if (!userId || busy) return null;
    const dims = await pixelSize(file);
    const problem = dims
      ? imageProblem(kind, { type: file.type, bytes: file.size, ...dims })
      : "That file isn't an image this browser can open.";
    if (problem) {
      onError(problem);
      return null;
    }
    setBusy(kind);
    try {
      const ext = file.type === "image/png" ? "png" : "jpg";
      const blob = await upload(`${uploadFolder(userId)}${kind}.${ext}`, file, {
        access: "public",
        handleUploadUrl: "/api/uploads/token",
        clientPayload: JSON.stringify({ kind }),
        contentType: file.type,
      });
      return await register.mutateAsync({ kind, url: blob.url });
    } catch (e) {
      // The website's own refusals (limit, wrong file) come back as ApiError; storage errors stay generic.
      onError(e instanceof ApiError ? e.message : "Couldn't upload that image. Try again in a minute.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  return { send, busy };
}
