import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import * as React from "react";
import type { EnquiryType } from "@/lib/enquiries";

type Props = {
  name: string;
  refId: string;
  enquiryType: EnquiryType;
  trackingUrl: string;
  catalogueUrl: string;
  locale: "en" | "hi";
};

const TYPE_COPY: Record<EnquiryType, { en: string; hi: string }> = {
  PCD_FRANCHISE: {
    en: "Thank you for your interest in a Zencell PCD franchise partnership. Our team will review your details and contact you about territory availability, documentation, and next steps.",
    hi: "Zencell PCD \u092B\u094D\u0930\u0948\u0902\u091A\u093E\u0907\u091C\u0940 \u092A\u093E\u0930\u094D\u091F\u0928\u0930\u0936\u093F\u092A \u092E\u0947\u0902 \u0906\u092A\u0915\u0940 \u0930\u0941\u091A\u093F \u0915\u0947 \u0932\u093F\u090F \u0927\u0928\u094D\u092F\u0935\u093E\u0926\u0964 \u0939\u092E\u093E\u0930\u0940 \u091F\u0940\u092E \u0906\u092A\u0915\u0947 \u0935\u093F\u0935\u0930\u0923 \u0915\u0940 \u0938\u092E\u0940\u0915\u094D\u0937\u093E \u0915\u0930\u0947\u0917\u0940 \u0914\u0930 \u0915\u094D\u0937\u0947\u0924\u094D\u0930 \u0909\u092A\u0932\u092C\u094D\u0927\u0924\u093E, \u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C\u094B\u0902 \u0914\u0930 \u0905\u0917\u0932\u0947 \u0915\u0926\u092E\u094B\u0902 \u0915\u0947 \u092C\u093E\u0930\u0947 \u092E\u0947\u0902 \u0938\u0902\u092A\u0930\u094D\u0915 \u0915\u0930\u0947\u0917\u0940\u0964",
  },
  BRAND_OWNER: {
    en: "Thank you for your third-party / brand-owner enquiry. Our team will review your requirements and get back to you with the right manufacturing and quotation support.",
    hi: "\u0906\u092A\u0915\u0940 \u0925\u0930\u094D\u0921-\u092A\u093E\u0930\u094D\u091F\u0940 / \u092C\u094D\u0930\u093E\u0902\u0921-\u0913\u0928\u0930 enquiry \u0915\u0947 \u0932\u093F\u090F \u0927\u0928\u094D\u092F\u0935\u093E\u0926\u0964 \u0939\u092E\u093E\u0930\u0940 \u091F\u0940\u092E \u0906\u092A\u0915\u0940 \u0906\u0935\u0936\u094D\u092F\u0915\u0924\u093E\u0913\u0902 \u0915\u0940 \u0938\u092E\u0940\u0915\u094D\u0937\u093E \u0915\u0930\u0947\u0917\u0940 \u0914\u0930 \u0909\u091A\u093F\u0924 \u0928\u093F\u0930\u094D\u092E\u093E\u0923 \u0935 \u0915\u094B\u091F\u0947\u0936\u0928 \u0938\u0939\u093E\u092F\u0924\u093E \u0915\u0947 \u0938\u093E\u0925 \u0938\u0902\u092A\u0930\u094D\u0915 \u0915\u0930\u0947\u0917\u0940\u0964",
  },
  EXPORT: {
    en: "Thank you for your export enquiry. Our team will review your market requirements and respond with product, documentation, and shipment support details.",
    hi: "\u0906\u092A\u0915\u0940 export enquiry \u0915\u0947 \u0932\u093F\u090F \u0927\u0928\u094D\u092F\u0935\u093E\u0926\u0964 \u0939\u092E\u093E\u0930\u0940 \u091F\u0940\u092E \u0906\u092A\u0915\u0940 \u092C\u093E\u091C\u093C\u093E\u0930 \u0906\u0935\u0936\u094D\u092F\u0915\u0924\u093E\u0913\u0902 \u0915\u0940 \u0938\u092E\u0940\u0915\u094D\u0937\u093E \u0915\u0930\u0947\u0917\u0940 \u0914\u0930 \u0909\u0924\u094D\u092A\u093E\u0926, \u0926\u0938\u094D\u0924\u093E\u0935\u0947\u091C\u093C\u094B\u0902 \u0935 \u0936\u093F\u092A\u092E\u0947\u0902\u091F \u0938\u0939\u093E\u092F\u0924\u093E \u0915\u0947 \u0938\u093E\u0925 \u091C\u0935\u093E\u092C \u0926\u0947\u0917\u0940\u0964",
  },
};

export default function EnquiryConfirmationEmail({
  name,
  refId,
  enquiryType,
  trackingUrl,
  catalogueUrl,
  locale,
}: Props) {
  const isHi = locale === "hi";
  const typeCopy = TYPE_COPY[enquiryType]?.[isHi ? "hi" : "en"] ?? TYPE_COPY.PCD_FRANCHISE.en;
  const preview = isHi
    ? `Zencell \u0928\u0947 \u0906\u092A\u0915\u0940 enquiry ${refId} \u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0915\u0930 \u0932\u0940 \u0939\u0948`
    : `Zencell received your enquiry ${refId}`;

  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body className="bg-white my-auto mx-auto font-sans">
          <Container className="border border-solid border-slate-200 rounded-md my-[40px] mx-auto p-[24px] w-[520px] max-w-full">
            <Text className="text-emerald-700 text-sm font-semibold tracking-wide m-0">ZENCELL BIOLOGICS</Text>
            <Heading className="text-slate-900 text-2xl font-semibold p-0 my-[20px] mx-0">
              {isHi ? "\u0906\u092A\u0915\u0940 enquiry \u092A\u094D\u0930\u093E\u092A\u094D\u0924 \u0939\u094B \u0917\u0908" : "We received your enquiry"}
            </Heading>
            <Text className="text-slate-800 text-sm leading-[24px]">
              {isHi ? `\u0928\u092E\u0938\u094D\u0924\u0947 ${name},` : `Hello ${name},`}
            </Text>
            <Text className="text-slate-700 text-sm leading-[24px]">{typeCopy}</Text>

            <Section className="bg-slate-50 border border-solid border-slate-200 rounded-md p-[16px] my-[20px]">
              <Text className="text-slate-500 text-xs m-0 uppercase tracking-wide">
                {isHi ? "\u0930\u0947\u092B\u0930\u0947\u0902\u0938 ID" : "Reference ID"}
              </Text>
              <Text className="text-slate-900 text-lg font-semibold m-0 mt-[4px]">{refId}</Text>
            </Section>

            <Section className="text-left mt-[24px] mb-[24px]">
              <Button
                className="bg-emerald-700 rounded-md text-white py-3 px-5 text-sm font-semibold no-underline text-center"
                href={trackingUrl}
              >
                {isHi ? "Enquiry \u091F\u094D\u0930\u0948\u0915 \u0915\u0930\u0947\u0902" : "Track your enquiry"}
              </Button>
            </Section>

            <Text className="text-slate-700 text-sm leading-[24px]">
              {isHi ? "\u0906\u092A \u0939\u092E\u093E\u0930\u093E catalogue \u092D\u0940 \u0926\u0947\u0916 \u0938\u0915\u0924\u0947 \u0939\u0948\u0902: " : "You can also explore our catalogue: "}
              <Link href={catalogueUrl} className="text-emerald-700 no-underline">
                {catalogueUrl}
              </Link>
            </Text>
            <Text className="text-slate-700 text-sm leading-[24px]">
              {isHi
                ? "\u0915\u093F\u0938\u0940 \u092D\u0940 \u0938\u0939\u093E\u092F\u0924\u093E \u0915\u0947 \u0932\u093F\u090F \u0939\u092E\u093E\u0930\u0940 \u091F\u0940\u092E \u0938\u0947 \u0938\u0902\u092A\u0930\u094D\u0915 \u0915\u0930\u0947\u0902\u0964"
                : "If you need help, reply to this email or contact our team."}
            </Text>

            <Hr className="border border-solid border-slate-200 my-[24px] mx-0 w-full" />
            <Text className="text-slate-500 text-xs leading-[20px]">
              Zencell Biologics · {isHi ? "\u092F\u0939 \u090F\u0915 \u0938\u094D\u0935\u091A\u093E\u0932\u093F\u0924 \u092A\u0941\u0937\u094D\u091F\u093F \u0938\u0902\u0926\u0947\u0936 \u0939\u0948\u0964" : "This is an automated confirmation message."}
            </Text>
            <Text className="text-slate-400 text-xs leading-[20px] break-all">
              {isHi ? "\u091F\u094D\u0930\u0948\u0915\u093F\u0902\u0917 \u0932\u093F\u0902\u0915: " : "Tracking link: "}
              <Link href={trackingUrl} className="text-slate-500 underline">
                {trackingUrl}
              </Link>
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
