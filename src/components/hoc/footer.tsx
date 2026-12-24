import { EMERGENCY_NOTICE } from "@/utils/constant";

const Footer = () => (
  <footer className="border-t border-urgent-line bg-urgent-soft px-6 py-3.5 text-center text-[15px] font-semibold text-urgent-dark">
    {EMERGENCY_NOTICE}
  </footer>
);

export default Footer;
