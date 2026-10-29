import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import AccountClient from "@/components/account/AccountClient";

export const metadata: Metadata = { title: "My Account" };

export default function AccountPage() {
  return (
    <>
      <PageBanner title="My Account" />
      <AccountClient />
    </>
  );
}
