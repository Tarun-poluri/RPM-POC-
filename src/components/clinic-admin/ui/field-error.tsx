/** How `simple-react-validator` shows a message on the clinic admin's forms. */
export default function fieldError(text: string) {
  return (
    <span role="alert" className="mt-1.5 block text-sm font-medium text-urgent-dark">
      {text.charAt(0).toUpperCase() + text.slice(1)}
    </span>
  );
}
