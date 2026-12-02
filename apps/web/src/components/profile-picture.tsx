"use client";

import { useRef, useTransition } from "react";
import { removePicture, uploadPicture } from "@/app/dashboard/(settings)/account/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { toast } from "@/lib/toast";

/** What a person may pick: what a browser's canvas reads everywhere. */
const ACCEPT = ["image/png", "image/jpeg", "image/webp"];
/** The most a picked file may weigh, before it's read at all. */
const MAX_SOURCE_BYTES = 1024 * 1024;
/** The side of the stored square, in pixels. */
const SIDE = 256;
/** convex/avatars.ts PICTURE_MAX_BYTES. */
const MAX_STORED_BYTES = 100 * 1024;

const encode = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));

/**
 * The picture as it's kept: its centred square, at most 256×256, as WebP
 * (JPEG where the browser can't write WebP), ~20–40 KB.
 */
async function squared(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const out = Math.min(SIDE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx || side === 0) throw new Error("no canvas");
  // White under a transparent picture, as JPEG would show it anyway.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, out, out);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    out,
    out,
  );
  image.close();
  for (const quality of [0.85, 0.7, 0.5]) {
    // A browser that can't write WebP hands back a PNG: JPEG then.
    const webp = await encode(canvas, "image/webp", quality);
    const blob = webp?.type === "image/webp" ? webp : await encode(canvas, "image/jpeg", quality);
    if (blob && blob.size <= MAX_STORED_BYTES) return blob;
  }
  throw new Error("too big");
}

/**
 * Settings › Account's Picture: your avatar as teammates see it, Upload,
 * and Remove once there is one. Your initials show without one.
 */
export function ProfilePicture({
  email,
  name,
  picture,
}: {
  email: string;
  name: string;
  picture: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const shown = name.trim() || email;

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPT.includes(file.type)) {
      toast.error("Choose a PNG, JPEG or WebP picture.");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      toast.error("Choose a picture of 1 MB or less.");
      return;
    }
    start(async () => {
      let blob: Blob;
      try {
        blob = await squared(file);
      } catch {
        toast.error("That picture couldn't be read. Try another.");
        return;
      }
      const form = new FormData();
      form.set("picture", blob, blob.type === "image/webp" ? "picture.webp" : "picture.jpg");
      const { error } = await uploadPicture(form);
      if (error) toast.error(error);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Avatar size="lg">
        {picture && <AvatarImage src={picture} alt="" />}
        <AvatarFallback>{(shown[0] ?? "?").toUpperCase()}</AvatarFallback>
      </Avatar>
      <input
        ref={input}
        type="file"
        accept={ACCEPT.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          // The same file again, after a failure, still counts as a change.
          e.target.value = "";
        }}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => input.current?.click()}
        {...agentMark("account.picture")}
      >
        {pending && <Spinner />}
        Upload
      </Button>
      {picture && (
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const { error } = await removePicture();
              if (error) toast.error(error);
            })
          }
          {...agentMark("account.picture-remove")}
        >
          Remove
        </Button>
      )}
    </div>
  );
}
