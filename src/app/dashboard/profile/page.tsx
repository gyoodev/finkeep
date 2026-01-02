import { ProfileForm } from "./components/profile-form";
import { SecuritySettings } from "./components/security-settings";

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-muted-foreground">
          Manage your account and financial settings.
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
            <ProfileForm />
        </div>
        <div>
            <SecuritySettings />
        </div>
      </div>
    </div>
  );
}
