import { redirect } from "next/navigation";

export default function PodcastRedirectPage() {
  redirect("/pages?section=podcast");
}
