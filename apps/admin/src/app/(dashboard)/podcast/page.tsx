import { redirect } from "next/navigation";

export default function PodcastRedirectPage() {
  redirect("/posts?type=episode");
}
