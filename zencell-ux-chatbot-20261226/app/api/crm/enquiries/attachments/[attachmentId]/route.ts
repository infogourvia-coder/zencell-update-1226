import { NextResponse } from "next/server";
import { prismadb } from "@/lib/prisma";
import {
  requireAuthenticated,
  AuthenticationError,
  AuthorizationError,
  unauthorizedResponse,
  notFoundOrForbiddenResponse,
} from "@/lib/authz";
import { assertCanReadEnquiry } from "@/actions/crm/enquiries/get-enquiries";
import { getSignedDownloadUrl, isValidEnquiryUploadKey } from "@/lib/enquiry-uploads";
import { writeAuditLog } from "@/lib/audit-log";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ attachmentId: string }> }
) {
  let user;
  try {
    user = await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return unauthorizedResponse();
    throw e;
  }

  const { attachmentId } = await params;
  if (!attachmentId) {
    return NextResponse.json({ ok: false, error: "Missing attachment id" }, { status: 400 });
  }

  const attachment = await prismadb.crm_EnquiryAttachments.findUnique({
    where: { id: attachmentId },
    select: {
      id: true,
      enquiry_id: true,
      file_name: true,
      file_key: true,
      mime_type: true,
      size: true,
    },
  });
  if (!attachment) {
    return notFoundOrForbiddenResponse();
  }

  try {
    await assertCanReadEnquiry(user, attachment.enquiry_id);
  } catch (e) {
    if (e instanceof AuthorizationError) return notFoundOrForbiddenResponse();
    throw e;
  }

  if (!isValidEnquiryUploadKey(attachment.file_key)) {
    return NextResponse.json({ ok: false, error: "Invalid attachment key" }, { status: 400 });
  }

  try {
    const url = await getSignedDownloadUrl(attachment.file_key, 120);
    await writeAuditLog({
      entityType: "enquiry_attachment",
      entityId: attachment.id,
      action: "viewed",
      changes: [
        { field: "enquiryId", old: null, new: attachment.enquiry_id },
        { field: "fileKey", old: null, new: attachment.file_key },
      ],
      userId: user.id,
    });
    return NextResponse.json({
      ok: true,
      url,
      expiresInSeconds: 120,
      attachment: {
        id: attachment.id,
        fileName: attachment.file_name,
        mimeType: attachment.mime_type,
        size: attachment.size,
      },
    });
  } catch (error) {
    console.error("[ENQUIRY_ATTACHMENT_SIGNED_URL]", error);
    return NextResponse.json({ ok: false, error: "Failed to generate download link" }, { status: 500 });
  }
}
