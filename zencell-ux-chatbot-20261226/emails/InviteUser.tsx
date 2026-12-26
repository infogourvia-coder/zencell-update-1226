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

interface VercelInviteUserEmailProps {
  username: string;
  invitedByUsername: string;
  userLanguage: string;
}

export const InviteUserEmail = ({
  username,
  invitedByUsername,
  userLanguage,
}: VercelInviteUserEmailProps) => {
  const isHindi = userLanguage === "hi";
  const previewText = isHindi
    ? `${invitedByUsername} ने आपको ${process.env.NEXT_PUBLIC_APP_NAME} में आमंत्रित किया है`
    : `You have been invited by ${invitedByUsername} to ${process.env.NEXT_PUBLIC_APP_NAME}`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-white my-auto mx-auto font-sans">
          <Container className="border border-solid border-slate-300 rounded-md my-[40px] mx-auto p-[20px] w-[465px]">
            <Heading className="text-black text-2xl font-normal text-center p-0 my-[30px] mx-0">
              {isHindi
                ? "आपको एक विशेष सहयोग के लिए आमंत्रित किया गया है"
                : "You have been invited to cooperate on something special"}
            </Heading>
            <Text className="text-black text-sm leading-[24px]">
              {isHindi ? `नमस्ते ${username},` : `Hello ${username},`}
            </Text>
            <Text className="text-black text-sm leading-[24px]">
              <strong>{invitedByUsername}</strong>
              {isHindi ? " ने आपको इसमें शामिल होने के लिए आमंत्रित किया है:" : " has invited you to collaborate on"}
            </Text>
            <Text>
              <strong>{process.env.NEXT_PUBLIC_APP_NAME}</strong> app:{" "}
              <strong>{process.env.NEXT_PUBLIC_APP_URL}</strong>.
            </Text>
            <Text className="text-black text-sm leading-[24px]">
              {isHindi
                ? "इस आमंत्रण को स्वीकार करने के लिए नीचे दिए गए बटन पर क्लिक करें और अपने ईमेल पते से साइन इन करें।"
                : "To accept this invitation, click the button below and sign in with your email address."}
            </Text>

            <Section className="text-center mt-[32px] mb-[32px]">
              <Button
                className="bg-slate-800 rounded-md text-white  py-3 px-4 text-xs font-semibold no-underline text-center"
                href={process.env.NEXT_PUBLIC_APP_URL}
              >
                {isHindi ? "टीम से जुड़ें" : "Join the team"}
              </Button>
            </Section>
            <Text className="text-black text-sm leading-[24px]">
              {isHindi
                ? "या इस URL को कॉपी करके अपने ब्राउज़र में पेस्ट करें: "
                : "or copy and paste this URL into your browser: "}
              <Link
                href={process.env.NEXT_PUBLIC_APP_URL}
                className="text-blue-600 no-underline"
              >
                {process.env.NEXT_PUBLIC_APP_URL}
              </Link>
            </Text>
            <Hr className="border border-solid border-[#eaeaea] my-[26px] mx-0 w-full" />
            <Text className="text-slate-500 text-muted-foreground text-xs leading-[24px]">
              {isHindi ? "यह आमंत्रण " : "This invitation was intended for "}
              <span className="text-black">{username}</span>
              {isHindi
                ? " के लिए था। यदि आप इस आमंत्रण की अपेक्षा नहीं कर रहे थे, तो इस ईमेल को अनदेखा करें। यदि आपको अपने खाते की सुरक्षा को लेकर चिंता है, तो हमसे संपर्क करने के लिए इस ईमेल का उत्तर दें।"
                : ". If you were not expecting this invitation, you can ignore this email. If you are concerned about your account's safety, please reply to this email to get in touch with us."}
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default InviteUserEmail;
