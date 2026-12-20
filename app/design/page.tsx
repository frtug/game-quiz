import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { DesignEditor } from "@/components/design-editor";

export const metadata: Metadata = {
  title: "Overlay designer",
  description: "Design your QuizCast OBS overlay: layout, colours, hints, timer and custom template.",
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  return (
    <>
      <SiteHeader />
      <DesignEditor />
    </>
  );
}
