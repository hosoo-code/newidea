import { NextRequest, NextResponse } from "next/server";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  ListPartsCommand,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import { r2, R2_BUCKET, r2PublicUrl } from "@/lib/r2";

// Том видеог хэсэг хэсгээр (multipart) R2 руу upload хийнэ: хэсэг бүр тусдаа дахин оролдогдох тул
// сүлжээ тасарсан ч эхнээс нь биш зөвхөн тухайн хэсгийг дахин илгээнэ.
// /api/admin/** нь middleware-ээр admin эрхээр хамгаалагдсан.
const ALLOWED: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm" };
const PART_SIZE = 16 * 1024 * 1024; // 16MB (R2 хамгийн багадаа 5MB)
const KEY_RE = /^movies\/[0-9a-f-]{36}\.(mp4|webm)$/;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;

  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_BUCKET || !process.env.R2_PUBLIC_URL) {
    return NextResponse.json({ error: "R2 тохируулаагүй байна" }, { status: 500 });
  }
  const Bucket = R2_BUCKET();

  try {
    if (action === "create") {
      const ext = ALLOWED[body.contentType as string];
      if (!ext) return NextResponse.json({ error: "Зөвхөн MP4 эсвэл WebM (браузер дээр тоглогдоно)" }, { status: 400 });
      const key = `movies/${randomUUID()}.${ext}`;
      const out = await r2().send(new CreateMultipartUploadCommand({ Bucket, Key: key, ContentType: body.contentType }));
      return NextResponse.json({ uploadId: out.UploadId, key, publicUrl: r2PublicUrl(key), partSize: PART_SIZE });
    }

    const key = String(body.key ?? "");
    const uploadId = String(body.uploadId ?? "");
    if (!KEY_RE.test(key) || !uploadId) return NextResponse.json({ error: "Буруу хүсэлт" }, { status: 400 });

    if (action === "sign") {
      const partNumber = Number(body.partNumber);
      if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) {
        return NextResponse.json({ error: "Буруу хэсгийн дугаар" }, { status: 400 });
      }
      const url = await getSignedUrl(
        r2(),
        new UploadPartCommand({ Bucket, Key: key, UploadId: uploadId, PartNumber: partNumber }),
        { expiresIn: 60 * 60 * 6 }
      );
      return NextResponse.json({ url });
    }

    if (action === "complete") {
      // ETag-уудыг серверээс (ListParts) авна, ингэснээр bucket CORS дээр ETag-г expose хийх шаардлагагүй
      const parts: { ETag: string; PartNumber: number }[] = [];
      let marker: string | undefined;
      for (;;) {
        const page = await r2().send(new ListPartsCommand({ Bucket, Key: key, UploadId: uploadId, PartNumberMarker: marker }));
        for (const p of page.Parts ?? []) if (p.ETag && p.PartNumber) parts.push({ ETag: p.ETag, PartNumber: p.PartNumber });
        if (!page.IsTruncated) break;
        marker = page.NextPartNumberMarker;
      }
      parts.sort((a, b) => a.PartNumber - b.PartNumber);
      const expected = Number(body.totalParts);
      if (!parts.length || (expected && parts.length !== expected)) {
        return NextResponse.json({ error: `Хэсэг дутуу байна (${parts.length}/${expected})` }, { status: 409 });
      }
      await r2().send(
        new CompleteMultipartUploadCommand({ Bucket, Key: key, UploadId: uploadId, MultipartUpload: { Parts: parts } })
      );
      return NextResponse.json({ ok: true, publicUrl: r2PublicUrl(key) });
    }

    if (action === "abort") {
      await r2().send(new AbortMultipartUploadCommand({ Bucket, Key: key, UploadId: uploadId }));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Буруу action" }, { status: 400 });
  } catch (e) {
    const err = e as { name?: string; message?: string };
    console.error("[r2] multipart failed:", action, err?.name, err?.message);
    return NextResponse.json({ error: `R2 алдаа: ${err?.name ?? "Error"} — ${err?.message ?? e}` }, { status: 502 });
  }
}
