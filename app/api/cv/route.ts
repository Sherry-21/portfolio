import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { NextRequest } from "next/server";

function getNeonStorageConfig() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION || "ap-southeast-1";
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const bucket = process.env.NEON_STORAGE_BUCKET || "antoportfolio";
  const key = process.env.NEON_CV_KEY || "Resume-Antonio-Ryanlie.pdf";
  const filename = (
    process.env.NEON_CV_FILENAME || "Resume-Antonio-Ryanlie.pdf"
  ).replace(/["\r\n]/g, "");

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    endpoint,
    region,
    accessKeyId,
    secretAccessKey,
    bucket,
    key,
    filename,
  };
}

export async function GET(request: NextRequest) {
  const config = getNeonStorageConfig();

  if (!config) {
    return Response.json(
      {
        error:
          "Neon Object Storage is not configured. Set AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY.",
      },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const isDownload = searchParams.get("download") === "1";

  const s3 = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  try {
    const object = await s3.send(
      new GetObjectCommand({
        Bucket: config.bucket,
        Key: config.key,
      })
    );

    if (!object.Body) {
      return Response.json({ error: "CV file is empty." }, { status: 404 });
    }

    const webStream = object.Body.transformToWebStream();
    const headers = new Headers({
      "Content-Type": object.ContentType || "application/pdf",
      "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${config.filename}"`,
      "Cache-Control": "public, max-age=0, must-revalidate",
    });

    if (object.ContentLength !== undefined) {
      headers.set("Content-Length", String(object.ContentLength));
    }
    if (object.ETag) {
      headers.set("ETag", object.ETag);
    }

    return new Response(webStream, {
      status: 200,
      headers,
    });
  } catch (error: unknown) {
    const err = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };

    if (
      err?.name === "NoSuchKey" ||
      err?.name === "NotFound" ||
      err?.$metadata?.httpStatusCode === 404
    ) {
      return Response.json(
        { error: "CV file not found in Neon Object Storage." },
        { status: 404 }
      );
    }

    console.error("Failed to fetch CV from Neon Object Storage:", error);
    return Response.json(
      { error: "Failed to retrieve CV from Neon Object Storage." },
      { status: 502 }
    );
  }
}
