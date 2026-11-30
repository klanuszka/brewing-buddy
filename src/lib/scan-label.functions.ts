import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { scanLabelWithGemini } from "./scan-label.server";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// "scan-label": accepts a base64 JPEG (max 2MB decoded) and asks Gemini to summarise the label.
export const scanLabel = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        image: z
          .string()
          .min(100)
          .regex(/^[A-Za-z0-9+/=]+$/, "Invalid base64")
          .refine((s) => Math.floor((s.length * 3) / 4) <= MAX_IMAGE_BYTES, "Image larger than 2MB"),
      })
      .parse(d),
  )
  .handler(async ({ data }) => scanLabelWithGemini(data.image));
