import Link from "next/link";
import { PUBLIC_PATH } from "@/utils/constant";
import PatientAuthScreen from "./ui/patient-auth-screen";

export default function PatientSignUp() {
  return (
    <PatientAuthScreen
      mode="signup"
      title="Sign up"
      intro="Use the email address your clinic has, and choose a password."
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
