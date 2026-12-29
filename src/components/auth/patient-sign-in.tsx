import Link from "next/link";
import { PUBLIC_PATH } from "@/utils/constant";
import PhoneCodeScreen from "./ui/phone-code-screen";

export default function PatientSignIn() {
  return (
    <PhoneCodeScreen
      mode="signin"
      title="Sign in"
      intro="Use the mobile number your clinic has. We'll send you a 6-digit code."
      submitLabel="Sign in"
      alternate={
        <>
          First time here? <Link href={PUBLIC_PATH.SIGNUP}>Sign up</Link>
        </>
      }
      notice="After you sign in, you stay signed in on this phone for 30 days."
    />
  );
}
