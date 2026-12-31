import { notFound } from "next/navigation";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function ClassesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await prisma.storeSetting
    .findUnique({ where: { id: 1 }, select: { classesPageVisible: true } })
    .catch(() => null);

  if (settings && !settings.classesPageVisible) {
    notFound();
  }

  return <>{children}</>;
}
