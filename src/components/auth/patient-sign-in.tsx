import Link from "next/link";
import { PATIENT_PATH, PUBLIC_PATH } from "@/utils/constant";
import PhoneCodeScreen from "./ui/phone-code-screen";

export default function PatientSignIn() {
  return (
    <PhoneCodeScreen
      title="Sign in"
      intro="Use the mobile number your clinic has. We'll send you a 6-digit code on WhatsApp."
      submitLabel="Sign in"
      submitHref={PATIENT_PATH.HOME}
      alternate={
        <>
          First time here? <Link href={PUBLIC_PATH.SIGNUP}>Sign up</Link>
        </>
      }
      notice="After you sign in, you stay signed in on this phone for 30 days."
    />
  );
}
