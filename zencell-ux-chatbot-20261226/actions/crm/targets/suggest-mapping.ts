"use server";

export const suggestMapping = async (headers: string[]) => {
  if (!Array.isArray(headers)) return { error: "Invalid request" };

  const TARGET_FIELDS = [
    "last_name","first_name","email","mobile_phone","office_phone","company","position",
    "company_website","personal_website","social_linkedin","social_x","social_instagram",
    "social_facebook","personal_email","company_email","company_phone","city","country",
    "industry","employees","description",
  ];

  const aliases: Record<string, string> = {
    lastname: "last_name", surname: "last_name", familyname: "last_name",
    firstname: "first_name", givenname: "first_name", name: "first_name",
    mail: "email", emailaddress: "email", phone: "mobile_phone", mobile: "mobile_phone",
    cellphone: "mobile_phone", mobilephone: "mobile_phone", officephone: "office_phone",
    workphone: "office_phone", businessphone: "office_phone", companyname: "company",
    organization: "company", organisation: "company", jobtitle: "position", title: "position",
    role: "position", website: "company_website", companywebsite: "company_website",
    personalwebsite: "personal_website", linkedin: "social_linkedin", linkedinurl: "social_linkedin",
    twitter: "social_x", x: "social_x", "x/twitter": "social_x", instagram: "social_instagram",
    facebook: "social_facebook", personalemail: "personal_email", directemail: "personal_email",
    myemail: "personal_email", companyemail: "company_email", infoemail: "company_email",
    contactemail: "company_email", genericemail: "company_email", companyphone: "company_phone",
    mainphone: "company_phone", switchboard: "company_phone", hqphone: "company_phone",
    hqcity: "city", headquarterscity: "city", hqcountry: "country", nation: "country",
    sector: "industry", vertical: "industry", businesstype: "industry", headcount: "employees",
    numemployees: "employees", teamsize: "employees", companysize: "employees",
    about: "description", bio: "description", summary: "description", companydescription: "description",
  };

  const mapping: Record<string, string | null> = {};
  for (const header of headers) {
    const normalized = header.toLowerCase().replace(/[\s_\-]/g, "");
    const direct = TARGET_FIELDS.find((f) => f.replace(/_/g, "") === normalized) ?? null;
    mapping[header] = direct ?? aliases[normalized] ?? null;
  }
  return { mapping };
};
