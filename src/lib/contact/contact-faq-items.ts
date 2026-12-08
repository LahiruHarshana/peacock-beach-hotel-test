import { getTranslations } from "next-intl/server";

export type ContactFaqEntry = {
  id: string;
  index: string;
  question: string;
  answer: string;
};

export async function loadContactFaqItems(): Promise<ContactFaqEntry[]> {
  const t = await getTranslations("Contact");
  const home = await getTranslations("Home");
  return [
    { id: "availability", index: "01", question: home("questionAvailability"), answer: t("faqAnswerAvailability") },
    { id: "booking", index: "02", question: home("questionBooking"), answer: t("faqAnswerBooking") },
    { id: "restaurant", index: "03", question: home("questionRestaurant"), answer: t("faqAnswerRestaurant") },
    { id: "reviews", index: "04", question: home("questionReviews"), answer: t("faqAnswerReviews") },
    { id: "response", index: "05", question: t("faqQuestionResponse"), answer: t("faqAnswerResponse") },
    { id: "languages", index: "06", question: t("faqQuestionLanguages"), answer: t("faqAnswerLanguages") },
    { id: "payment", index: "07", question: t("faqQuestionPayment"), answer: t("faqAnswerPayment") },
  ];
}