import Link from "next/link";
import { PUBLIC_PATH } from "@/utils/constant";
import PatientAuthScreen from "./ui/patient-auth-screen";

export default function PatientSignIn() {
  return (
    <PatientAuthScreen
      mode="signin"
      title="Sign in"
      intro="Use your email and password."
      submitLabel="Sign in"
      alternate={
        <>
          First time here? <Link href={PUBLIC_PATH.SIGNUP}>Sign up</Link>
        </>
      }
      notice="After you sign in, you stay signed in on this device for 30 days."
    />
  );
}
