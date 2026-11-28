import ScreenClient from "./ScreenClient";

export const metadata = { title: "Big screen" };

export default async function ScreenPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ key?: string }> }) {
  const { code } = await params;
  const { key } = await searchParams;
  return <ScreenClient code={code} screenKey={key ?? ""} />;
}
