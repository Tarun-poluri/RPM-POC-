interface BrandProps {
  /** Word after "RPM", e.g. "Care". */
  product: string;
}

export default function Brand({ product }: BrandProps) {
  return (
    <div className="text-xl font-bold">
      RPM <span className="font-medium text-accent">{product}</span>
    </div>
  );
}
