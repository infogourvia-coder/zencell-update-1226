/**
 * ZenCell CRM - Gmail Label "PO" -> CRM Ingest (Google Apps Script)
 *
 * Setup:
 * 1. Create a Gmail label named "PO" (and optionally "PO_SENT" to mark processed mails).
 * 2. Open https://script.google.com -> New project -> paste this script.
 * 3. In Project Settings -> Script Properties, add:
 *    - CRM_PO_ENDPOINT = https://www.zencellhealthcare.com/api/crm/po-ingest
 *    - GMAIL_PO_WEBHOOK_SECRET = <same random secret set on Hostinger>
 * 4. Add a Time-driven Trigger running `forwardNewPoEmails` every 5 or 10 minutes.
 *
 * Safety:
 * - Sends plain-text body and PDF/JPG/PNG attachments (<= 10MB each, max 5 files).
 * - Never auto-confirms an order; items land in CRM "PO to Review".
 * - CRM deduplicates by Gmail message ID and by PO number + customer name.
 */
function forwardNewPoEmails() {
  var props = PropertiesService.getScriptProperties();
  var endpoint = props.getProperty("CRM_PO_ENDPOINT");
  var secret = props.getProperty("GMAIL_PO_WEBHOOK_SECRET");
  if (!endpoint || !secret) {
    throw new Error("Missing CRM_PO_ENDPOINT or GMAIL_PO_WEBHOOK_SECRET script properties.");
  }

  var sourceLabel = GmailApp.getUserLabelByName("PO");
  if (!sourceLabel) return;
  var doneLabel = GmailApp.getUserLabelByName("PO_SENT") || GmailApp.createLabel("PO_SENT");

  var allowedTypes = {
    "application/pdf": true,
    "image/jpeg": true,
    "image/png": true
  };
  var maxBytes = 10 * 1024 * 1024;
  var maxAttachments = 5;

  var threads = sourceLabel.getThreads(0, 20);
  for (var i = 0; i < threads.length; i++) {
    var thread = threads[i];
    var messages = thread.getMessages();
    var allSucceeded = true;

    for (var j = 0; j < messages.length; j++) {
      var msg = messages[j];
      var atts = msg.getAttachments({ includeInlineImages: false });
      var payloadAtts = [];

      for (var k = 0; k < atts.length && payloadAtts.length < maxAttachments; k++) {
        var att = atts[k];
        var mime = (att.getContentType() || "").toLowerCase();
        var size = att.getSize();
        if (!allowedTypes[mime] || size <= 0 || size > maxBytes) continue;
        payloadAtts.push({
          fileName: att.getName(),
          mimeType: mime,
          contentBase64: Utilities.base64Encode(att.getBytes())
        });
      }

      var payload = {
        gmailMessageId: msg.getId(),
        gmailThreadId: thread.getId(),
        subject: msg.getSubject() || "",
        fromEmail: msg.getFrom() || "",
        receivedAt: msg.getDate().toISOString(),
        bodyText: (msg.getPlainBody() || "").slice(0, 50000),
        attachments: payloadAtts
      };

      var res = UrlFetchApp.fetch(endpoint, {
        method: "post",
        contentType: "application/json",
        headers: { "x-po-webhook-secret": secret },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });

      var code = res.getResponseCode();
      if (code < 200 || code >= 300) {
        allSucceeded = false;
        Logger.log("PO ingest failed for " + msg.getId() + ": HTTP " + code + " " + res.getContentText());
      }
    }

    if (allSucceeded) {
      thread.addLabel(doneLabel);
      thread.removeLabel(sourceLabel);
    }
  }
}
