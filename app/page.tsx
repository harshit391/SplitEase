"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  Plus,
  Receipt,
  MapPin,
  Upload,
  Bookmark,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TripCard, CreateTripDialog } from "@/features/trips/components";
import {
  useTrips,
  useCreateTrip,
  useDeleteTrip,
  useImportTrip,
} from "@/features/trips/hooks/useTrips";
import { useUIStore } from "@/store";
import { useAuth } from "@/components/auth-provider";
import { createClient } from "@/lib/supabase/client";
import { createSavedTripsRepository } from "@/database/supabase.repository";
import type { Trip } from "@/types";
import { fadeInUp, staggerContainer } from "@/lib/animations";
import { UserMenu } from "@/components/user-menu";
import { SyncStatusBadge } from "@/components/sync-status-badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { useConfirm } from "@/components/confirm-dialog";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { KeyboardShortcutHint } from "@/components/keyboard-shortcut-hint";

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { alert: showAlert } = useConfirm();

  const { data: trips = [], isLoading } = useTrips();
  const createTrip = useCreateTrip();
  const deleteTrip = useDeleteTrip();
  const importTrip = useImportTrip();

  const { user } = useAuth();
  const [savedTrips, setSavedTrips] = useState<Trip[]>([]);

  const [activeTab, setActiveTab] = useState<"my" | "saved">("my");

  const { createTripDialogOpen, openCreateTripDialog, closeCreateTripDialog } =
    useUIStore();

  useKeyboardShortcuts([
    { key: "?", shift: true, label: "?", description: "Shortcuts", action: () => router.push("/shortcuts") },
    { key: "n", label: "N", description: "New trip", action: () => openCreateTripDialog() },
    { key: "i", label: "I", description: "Import trip", action: () => fileInputRef.current?.click() },
  ]);

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    const savedRepo = createSavedTripsRepository(supabase, user.id);
    savedRepo.getSavedTrips().then(setSavedTrips).catch(() => {});
  }, [user]);

  const hasSavedTrips = savedTrips.length > 0;
  const displayTrips = activeTab === "my" ? trips : savedTrips;

  const handleCreateTrip = async (data: { name: string; friends: string[] }) => {
    const newTrip = await createTrip.mutateAsync(data);
    closeCreateTripDialog();
    router.push(`/${newTrip.id}`);
  };

  const handleDeleteTrip = (id: string) => {
    deleteTrip.mutate(id);
  };

  const handleImportTrip = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const jsonString = event.target?.result;
      if (typeof jsonString === "string") {
        try {
          const tripData = JSON.parse(jsonString) as Trip;
          const importedTrip = await importTrip.mutateAsync(tripData);
          showAlert("Import Successful", `Trip "${importedTrip.name}" imported.`);
          router.push(`/${importedTrip.id}`);
        } catch {
          showAlert("Import Failed", "Please check the file format.");
        }
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-muted-foreground"
        >
          Loading...
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Ambient background blobs */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute -left-[180px] -top-[160px] h-[430px] w-[430px] rounded-full bg-sky-300/30 dark:bg-[#0A84FF]/15 blur-3xl" />
        <div className="absolute -right-[130px] top-[80px] h-[480px] w-[480px] rounded-full bg-emerald-300/25 dark:bg-[#30D158]/10 blur-3xl" />
        <div className="absolute bottom-[-210px] left-[35%] h-[440px] w-[440px] rounded-full bg-fuchsia-200/20 dark:bg-[#BF5AF2]/8 blur-3xl" />
      </div>

      {/* Header / Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="Split Solve"
              width={36}
              height={36}
              className="w-9 h-9 rounded-xl"
            />
            <span className="font-extrabold text-foreground text-lg tracking-tight hidden sm:inline">Split Solve</span>
          </div>
          <div className="flex items-center gap-2">
            <SyncStatusBadge />
            <ThemeToggle />
            <Button
              onClick={openCreateTripDialog}
              size="sm"
              className="rounded-full"
            >
              <Plus className="w-4 h-4" />
              New Trip
            </Button>
            <UserMenu />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="relative hero-glow pt-16">
        <motion.div
          className="relative z-10 max-w-6xl mx-auto px-6 pt-20 pb-24 md:pt-28 md:pb-32"
          initial="initial"
          animate="animate"
          variants={staggerContainer}
        >
          <div className="text-center max-w-3xl mx-auto">
            {/* Badge */}
            <motion.div
              variants={fadeInUp}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-border bg-secondary/80 dark:bg-white/[0.06] text-sm font-medium text-secondary-foreground mb-8"
            >
              <span className="h-2 w-2 rounded-full bg-accent" />
              Bill Splitting Made Easy
            </motion.div>

            {/* Hero Headline */}
            <motion.h1
              variants={fadeInUp}
              className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-foreground mb-6 tracking-tight leading-[1.1]"
            >
              Split bills,{" "}
              <span className="gradient-text italic">not friendships</span>
            </motion.h1>

            {/* Hero Subtext */}
            <motion.p
              variants={fadeInUp}
              className="text-muted-foreground text-base md:text-lg max-w-xl mx-auto mb-10 leading-relaxed"
            >
              Track shared expenses, split bills fairly, and settle up with
              friends — all stored locally on your device.
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              variants={fadeInUp}
              className="flex flex-wrap items-center justify-center gap-4"
            >
              <Button
                onClick={openCreateTripDialog}
                size="lg"
                variant="glow"
                className="rounded-full"
              >
                <Plus className="w-5 h-5" />
                Create New Trip
              </Button>
              <Button
                onClick={handleImportTrip}
                size="lg"
                variant="outline"
                className="rounded-full"
              >
                <Upload className="w-5 h-5" />
                Import Trip
              </Button>
            </motion.div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </motion.div>
      </div>

      {/* Trips Section with Tabs */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 py-16 md:py-24">
        {/* Tab Bar */}
        {(trips.length > 0 || hasSavedTrips) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between mb-10"
          >
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-full bg-secondary/80 dark:bg-white/[0.06] p-1 ring-1 ring-border">
                <button
                  type="button"
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                    activeTab === "my"
                      ? "bg-foreground text-background shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                  onClick={() => setActiveTab("my")}
                >
                  <MapPin className="w-4 h-4" />
                  Your Trips
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full ${
                      activeTab === "my"
                        ? "bg-background/20 text-background"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {trips.length}
                  </span>
                </button>
                {hasSavedTrips && (
                  <button
                    type="button"
                    className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                      activeTab === "saved"
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                    onClick={() => setActiveTab("saved")}
                  >
                    <Bookmark className="w-4 h-4" />
                    Saved
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded-full ${
                        activeTab === "saved"
                          ? "bg-background/20 text-background"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {savedTrips.length}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Content */}
        {displayTrips.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-card border border-border flex items-center justify-center shadow-soft-sm">
              <Receipt className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-foreground mb-3">
              {activeTab === "my" ? "No trips yet" : "No saved trips"}
            </h3>
            <p className="text-muted-foreground mb-8 max-w-sm mx-auto">
              {activeTab === "my"
                ? "Create your first trip to start tracking expenses with friends."
                : "Save trips shared with you and they'll appear here."}
            </p>
            {activeTab === "my" && (
              <Button onClick={openCreateTripDialog} variant="glow" className="rounded-full">
                <Plus className="w-5 h-5" />
                Create Trip
              </Button>
            )}
          </motion.div>
        ) : (
          <motion.div
            key={activeTab}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            initial="initial"
            animate="animate"
            variants={staggerContainer}
          >
            {displayTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onDelete={activeTab === "my" ? handleDeleteTrip : () => {}}
                linkPrefix={activeTab === "saved" ? "/shared" : undefined}
                savedView={activeTab === "saved"}
              />
            ))}
          </motion.div>
        )}
      </div>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border py-8">
        <div className="max-w-6xl mx-auto px-6 text-center">
          <p className="text-sm text-muted-foreground">
            Built with care. All data stored locally on your device.
          </p>
        </div>
      </footer>

      <CreateTripDialog
        open={createTripDialogOpen}
        onOpenChange={(open) =>
          open ? openCreateTripDialog() : closeCreateTripDialog()
        }
        onSubmit={handleCreateTrip}
      />

      <KeyboardShortcutHint />
    </div>
  );
}
