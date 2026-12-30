/** The signed-in staff member, as the side menu shows them. */
export type StaffUser = { name: string; role: string };

/** What the code screen needs to know before asking for a code. */
export type StaffFactor = { email: string; isSetUp: boolean };

/** A new authenticator: the QR picture, and the same secret for typing in by hand. */
export type StaffEnrolment = { qrCode: string; secret: string };
