import Home from "@/components/patient/home";
import { PATIENT, WEEK_SUMMARY } from "@/utils/mock-data/patient";

const HomePage = () => <Home firstName={PATIENT.firstName} week={WEEK_SUMMARY} />;

export default HomePage;
