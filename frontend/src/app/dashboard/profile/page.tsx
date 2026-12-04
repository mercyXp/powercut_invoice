"use client";

import React, { useEffect, useState } from "react";
import { User as UserIcon, KeyRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/components/providers";

export default function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [passwords, setPasswords] = useState({ current_password: "", new_password: "" });

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone_number);
    }
  }, [user]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ full_name: fullName, phone_number: phone }),
      });
      await refreshUser();
      toast({ title: "Profile updated", variant: "success" });
    } catch (err) {
      toast({
        title: "Failed to update profile",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(passwords),
      });
      setPasswords({ current_password: "", new_password: "" });
      toast({ title: "Password changed successfully", variant: "success" });
    } catch (err) {
      toast({
        title: "Password change failed",
        description: err instanceof ApiError ? err.detail : "Error",
        variant: "error",
      });
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
          <UserIcon className="h-6 w-6 text-brand-blue" />
          Profile &amp; Security Settings
        </h1>
        <p className="text-sm text-ink-muted">
          Manage your personal contact information and account password.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Personal Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-4">
            <div>
              <Label>Full Name</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div>
              <Label>Email Address</Label>
              <Input value={user?.email || ""} disabled />
            </div>
            <div>
              <Label>Phone Number</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <Button type="submit">Save Profile</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-brand-orange" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={updatePassword} className="space-y-4">
            <div>
              <Label>Current Password</Label>
              <Input
                type="password"
                required
                value={passwords.current_password}
                onChange={(e) =>
                  setPasswords({ ...passwords, current_password: e.target.value })
                }
              />
            </div>
            <div>
              <Label>New Password (min 8 chars)</Label>
              <Input
                type="password"
                required
                minLength={8}
                value={passwords.new_password}
                onChange={(e) =>
                  setPasswords({ ...passwords, new_password: e.target.value })
                }
              />
            </div>
            <Button type="submit" variant="navy">
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
