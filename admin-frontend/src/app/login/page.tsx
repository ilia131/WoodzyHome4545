import { CredentialsForm, RouteGate } from "@/features/auth/customer-auth";
import { Panel } from "@/components/workspace";
import { first } from "@/lib/catalog";
import type { Query } from "@/lib/types";
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const next = first((await searchParams).next);
  return <RouteGate guest admin destination={next}><div className="container auth-screen">
    <Panel title="ورود مدیر"><CredentialsForm admin mode="login" next={next}/></Panel>
  </div></RouteGate>;
}
