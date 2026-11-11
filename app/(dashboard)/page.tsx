import { auth } from "@/auth";
import { HomeIntro } from "@/components/layout/HomeIntro";
import { HomeBoard } from "@/features/home/components/HomeBoard";
import { shellContent } from "@/lib/content/shell";
import { getHome } from "@/lib/services/homeService";

export const metadata = {
  title: shellContent.inicioPage.metaTitle,
  description: shellContent.inicioPage.metaDescription,
  robots: { index: false, follow: false },
};

/** Home: active objectives with health, or the empty start when there are none. */
export default async function InicioPage() {
  const session = await auth();
  const name = session?.user?.name?.trim();
  const greeting = name
    ? `${shellContent.inicioPage.greeting}, ${name}.`
    : `${shellContent.inicioPage.greeting}.`;
  const home = session?.user?.id ? await getHome(session.user.id) : null;

  return (
    <main className="flex flex-1 flex-col">
      {home?.hasAny ? <HomeBoard greeting={greeting} home={home} /> : <HomeIntro greeting={greeting} />}
    </main>
  );
}
