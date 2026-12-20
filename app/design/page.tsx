import { SiteHeader } from "@/components/site-header";
import { DesignEditor } from "@/components/design-editor";

export const metadata = {
  title: "Overlay designer · QuizCast",
};

export default function DesignPage() {
  return (
    <>
      <SiteHeader />
      <DesignEditor />
    </>
  );
}
