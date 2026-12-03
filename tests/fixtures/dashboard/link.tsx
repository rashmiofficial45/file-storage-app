import type { ComponentPropsWithoutRef } from "react";

export default function Link(props: ComponentPropsWithoutRef<"a">) {
  // The fixture uses document navigation so each dashboard route loads independently.
  return <a {...props} />;
}
