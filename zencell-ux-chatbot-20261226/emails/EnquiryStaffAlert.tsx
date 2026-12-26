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
  refId: string;
  enquiryType: EnquiryType;
  name: string;
  email: string | null;
  mobile: string | null;
  state: string | null;
  message: string | null;
  crmUrl: string;
};

export default function EnquiryStaffAlertEmail({
  refId,
  enquiryType,
  name,
  email,
  mobile,
  state,
  message,
  crmUrl,
}: Props) {
  const preview = `New ${enquiryType} enquiry ${refId}`;

  return (
    <Html>
      <Head />
      <Preview>{preview}</Preview>
      <Tailwind>
        <Body className="bg-white my-auto mx-auto font-sans">
          <Container className="border border-solid border-slate-200 rounded-md my-[40px] mx-auto p-[24px] w-[560px] max-w-full">
            <Text className="text-emerald-700 text-sm font-semibold tracking-wide m-0">ZENCELL CRM</Text>
            <Heading className="text-slate-900 text-xl font-semibold p-0 my-[16px] mx-0">
              New enquiry received
            </Heading>
            <Section className="bg-slate-50 border border-solid border-slate-200 rounded-md p-[16px] my-[12px]">
              <Text className="m-0 text-sm text-slate-700"><strong>Ref:</strong> {refId}</Text>
              <Text className="m-0 mt-[6px] text-sm text-slate-700"><strong>Type:</strong> {enquiryType}</Text>
              <Text className="m-0 mt-[6px] text-sm text-slate-700"><strong>Name:</strong> {name}</Text>
              <Text className="m-0 mt-[6px] text-sm text-slate-700"><strong>Mobile:</strong> {mobile || "-"}</Text>
              <Text className="m-0 mt-[6px] text-sm text-slate-700"><strong>Email:</strong> {email || "-"}</Text>
              <Text className="m-0 mt-[6px] text-sm text-slate-700"><strong>State:</strong> {state || "-"}</Text>
            </Section>
            {message ? (
              <Section className="my-[12px]">
                <Text className="m-0 text-xs uppercase tracking-wide text-slate-500">Message</Text>
                <Text className="m-0 mt-[6px] text-sm text-slate-700 whitespace-pre-wrap">{message}</Text>
              </Section>
            ) : null}
            <Section className="text-left mt-[20px] mb-[20px]">
              <Button
                className="bg-slate-900 rounded-md text-white py-3 px-5 text-sm font-semibold no-underline text-center"
                href={crmUrl}
              >
                Open in CRM
              </Button>
            </Section>
            <Text className="text-slate-500 text-xs leading-[20px] break-all">
              CRM link: <Link href={crmUrl} className="text-slate-500 underline">{crmUrl}</Link>
            </Text>
            <Hr className="border border-solid border-slate-200 my-[20px] mx-0 w-full" />
            <Text className="text-slate-400 text-xs leading-[20px]">
              Automated alert from Zencell enquiry intake.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
