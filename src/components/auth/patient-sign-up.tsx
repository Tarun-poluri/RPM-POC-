import Link from "next/link";
import { PUBLIC_PATH } from "@/utils/constant";
import PhoneCodeScreen from "./ui/phone-code-screen";

export default function PatientSignUp() {
  return (
    <PhoneCodeScreen
      mode="signup"
      title="Sign up"
      intro="Use the mobile number your clinic has. We'll send you a 6-digit code."
      submitLabel="Sign up"
      alternate={
        <>
          Already signed up? <Link href={PUBLIC_PATH.LOGIN}>Sign in</Link>
        </>
      }
      notice="Next you'll give consent, check your details and link your watch. Your nurse can help you."
    />
  );
}
