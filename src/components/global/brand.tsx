import Link from "next/link";
import { Layers2 } from "lucide-react";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href} aria-label="FileStore home">
      <span className="brand-mark"><Layers2 aria-hidden="true" size={19} /></span>
      <span>FileStore</span>
    </Link>
  );
}
