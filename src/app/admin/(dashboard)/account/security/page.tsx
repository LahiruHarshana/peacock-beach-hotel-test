import { AdminPage } from "@/components/admin/admin-page";
import { AccountSecurityWorkspace } from "@/components/admin-v2/modules/staff/account-security-workspace";

export default function AccountSecurityPage() {
  return (
    <AdminPage title="Account security" lede="View your access and change your password. Role changes require an administrator.">
      <AccountSecurityWorkspace />
    </AdminPage>
  );
}