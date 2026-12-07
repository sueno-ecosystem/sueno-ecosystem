import { redirect } from "next/navigation";

export default function VideosRedirectPage() {
  redirect("/posts?type=video");
}
