import { localRepository } from "./local.repository";
import { createSupabaseRepository } from "./supabase.repository";
import { createClient } from "@/lib/supabase/client";
import { tripToDb, expenseGroupToDb, itemToDb } from "./mappers";
import type { ITripsRepository } from "./repository.interface";
import type { Trip } from "@/types";

// Debounce map to prevent overlapping pushes per trip
const pushTimers = new Map<string, ReturnType<typeof setTimeout>>();
// Track in-flight pushes to prevent overlapping requests
const pushInFlight = new Set<string>();

function emitSyncEvent(type: "start" | "done" | "error", detail?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("bg-sync", { detail: { type, detail } }));
}

async function backgroundPush(tripId: string, userId: string): Promise<void> {
  const existing = pushTimers.get(tripId);
  if (existing) clearTimeout(existing);

  pushTimers.set(
    tripId,
    setTimeout(async () => {
      pushTimers.delete(tripId);
      if (typeof navigator === "undefined" || !navigator.onLine) return;
      if (pushInFlight.has(tripId)) return;

      pushInFlight.add(tripId);
      emitSyncEvent("start");
      try {
        const supabase = createClient();
        const trip = (await localRepository.getById(tripId)) as Trip | undefined;
        if (!trip) {
          await supabase.from("trips").delete().eq("id", tripId);
          return;
        }

        // Step 1: Upsert trip row
        const { error: tripError } = await supabase.from("trips").upsert(
          {
            ...tripToDb(trip, userId),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );
        if (tripError) {
          console.error("[Sync:bg] Trip upsert failed:", tripError.message);
          emitSyncEvent("error", tripError.message);
          return;
        }

        // Step 2: Upsert all groups and items FIRST (so remote is never empty)
        const currentGroupIds: string[] = [];
        const currentItemIds: string[] = [];
        let upsertFailed = false;

        for (let gi = 0; gi < trip.subTopics.length; gi++) {
          const group = trip.subTopics[gi];
          currentGroupIds.push(group.id);

          const { error: groupError } = await supabase
            .from("expense_groups")
            .upsert(expenseGroupToDb(group, tripId, gi), { onConflict: "id" });
          if (groupError) {
            console.error("[Sync:bg] Group upsert failed:", groupError.message);
            upsertFailed = true;
            break;
          }

          for (let ii = 0; ii < group.items.length; ii++) {
            currentItemIds.push(group.items[ii].id);
          }

          if (group.items.length > 0) {
            const itemRows = group.items.map((item, ii) =>
              itemToDb(item, group.id, tripId, ii)
            );
            const { error: itemsError } = await supabase
              .from("items")
              .upsert(itemRows, { onConflict: "id" });
            if (itemsError) {
              console.error("[Sync:bg] Items upsert failed:", itemsError.message);
              upsertFailed = true;
              break;
            }
          }
        }

        if (upsertFailed) {
          emitSyncEvent("error", "Failed to upsert groups/items");
          return;
        }

        // Step 3: NOW prune orphaned items and groups that no longer exist locally
        if (currentItemIds.length > 0) {
          await supabase
            .from("items")
            .delete()
            .eq("trip_id", tripId)
            .not("id", "in", `(${currentItemIds.join(",")})`);
        } else {
          await supabase.from("items").delete().eq("trip_id", tripId);
        }

        if (currentGroupIds.length > 0) {
          await supabase
            .from("expense_groups")
            .delete()
            .eq("trip_id", tripId)
            .not("id", "in", `(${currentGroupIds.join(",")})`);
        } else {
          await supabase.from("expense_groups").delete().eq("trip_id", tripId);
        }

        await localRepository.markSynced(tripId);
        emitSyncEvent("done");
      } catch (err) {
        console.error("[Sync:bg] Push failed for trip:", tripId, err);
        emitSyncEvent("error", String(err));
      } finally {
        pushInFlight.delete(tripId);
      }
    }, 1000)
  );
}

export function createUnifiedRepository(
  userId: string | null
): ITripsRepository {
  return {
    async getAll() {
      return localRepository.getAll();
    },

    async getById(id) {
      return localRepository.getById(id);
    },

    async create(data) {
      const trip = await localRepository.create(data);
      if (userId) backgroundPush(trip.id, userId);
      return trip;
    },

    async update(id, updates) {
      const trip = await localRepository.update(id, updates);
      if (userId) backgroundPush(id, userId);
      return trip;
    },

    async delete(id) {
      await localRepository.delete(id);
      if (userId) {
        try {
          const supabase = createClient();
          await supabase.from("trips").delete().eq("id", id);
        } catch {
          // Will be cleaned up on next sync
        }
      }
    },

    async import(trip) {
      const imported = await localRepository.import(trip);
      if (userId) backgroundPush(imported.id, userId);
      return imported;
    },

    async addExpenseGroup(tripId, data) {
      const group = await localRepository.addExpenseGroup(tripId, data);
      if (userId) backgroundPush(tripId, userId);
      return group;
    },

    async updateExpenseGroup(tripId, expenseGroupId, updates) {
      const group = await localRepository.updateExpenseGroup(
        tripId,
        expenseGroupId,
        updates
      );
      if (userId) backgroundPush(tripId, userId);
      return group;
    },

    async deleteExpenseGroup(tripId, expenseGroupId) {
      await localRepository.deleteExpenseGroup(tripId, expenseGroupId);
      if (userId) backgroundPush(tripId, userId);
    },

    async addItem(tripId, expenseGroupId, data) {
      const item = await localRepository.addItem(
        tripId,
        expenseGroupId,
        data
      );
      if (userId) backgroundPush(tripId, userId);
      return item;
    },

    async updateItem(tripId, expenseGroupId, itemId, updates) {
      const item = await localRepository.updateItem(
        tripId,
        expenseGroupId,
        itemId,
        updates
      );
      if (userId) backgroundPush(tripId, userId);
      return item;
    },

    async deleteItem(tripId, expenseGroupId, itemId) {
      await localRepository.deleteItem(tripId, expenseGroupId, itemId);
      if (userId) backgroundPush(tripId, userId);
    },

    async moveItem(tripId, sourceExpenseGroupId, targetExpenseGroupId, itemId) {
      const item = await localRepository.moveItem(
        tripId,
        sourceExpenseGroupId,
        targetExpenseGroupId,
        itemId
      );
      if (userId) backgroundPush(tripId, userId);
      return item;
    },

    async splitExpenseGroup(tripId, sourceExpenseGroupId, newGroupName, itemIds) {
      const group = await localRepository.splitExpenseGroup(
        tripId,
        sourceExpenseGroupId,
        newGroupName,
        itemIds
      );
      if (userId) backgroundPush(tripId, userId);
      return group;
    },

    async replaceExpenseGroupFromTemplate(tripId, expenseGroupId, templateText, items, updates) {
      const group = await localRepository.replaceExpenseGroupFromTemplate(
        tripId,
        expenseGroupId,
        templateText,
        items,
        updates
      );
      if (userId) backgroundPush(tripId, userId);
      return group;
    },
  };
}
