import companyLogo from "@/assets/tc-services-logo.png.asset.json";

export function BrandMark({ className = "size-9" }: { className?: string }) {
  return (
    <img src={companyLogo.url} alt="T.C Services" className={`shrink-0 object-contain ${className}`} />
  );
}
