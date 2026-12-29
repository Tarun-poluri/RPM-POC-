import Link from "next/link";
import { PATIENT_PATH, PUBLIC_PATH } from "@/utils/constant";
import PhoneCodeScreen from "./ui/phone-code-screen";

export default function PatientSignUp() {
  return (
    <PhoneCodeScreen
      title="Sign up"
      intro="Use the mobile number your clinic has. We'll send you a 6-digit code on WhatsApp."
      submitLabel="Sign up"
      submitHref={PATIENT_PATH.CONSENT}
      alternate={
        <>
          Already signed up? <Link href={PUBLIC_PATH.LOGIN}>Sign in</Link>
        </>
      }
      notice="Next you'll give consent, check your details and link your watch. Your nurse can help you."
    />
  );
}
