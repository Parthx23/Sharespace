import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  users: defineTable({
    name: v.string(),
    lastSeen: v.number(),
    isActive: v.optional(v.boolean()),
    // Legacy fields for backward compatibility
    isAdmin: v.optional(v.boolean()),
    role: v.optional(v.union(v.literal("admin"), v.literal("user"))),
  }).index("by_lastSeen", ["lastSeen"]),

  sharedItems: defineTable({
    type: v.union(v.literal("file"), v.literal("note"), v.literal("link")),
    content: v.string(),
    fileName: v.optional(v.string()),
    fileId: v.optional(v.id("_storage")),
    ownerId: v.id("users"),
  }).index("by_owner", ["ownerId"]),

  usage: defineTable({
    itemId: v.id("sharedItems"),
    userId: v.id("users"),
    action: v.union(v.literal("view"), v.literal("download")),
    timestamp: v.number(),
  }).index("by_item", ["itemId"])
    .index("by_user", ["userId"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
