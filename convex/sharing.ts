import { action, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const shareItem = mutation({
  args: {
    type: v.union(v.literal("file"), v.literal("note"), v.literal("link")),
    content: v.string(),
    fileName: v.optional(v.string()),
    fileId: v.optional(v.id("_storage")),
    ownerId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.ownerId);
    if (!user || !(user.isActive ?? true)) {
      throw new Error("User account is inactive");
    }
    
    return await ctx.db.insert("sharedItems", args);
  },
});

export const deleteItem = mutation({
  args: {
    itemId: v.id("sharedItems"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.itemId);
    const user = await ctx.db.get(args.userId);
    
    if (!item) {
      throw new Error("Item not found");
    }
    
    if (!user || !(user.isActive ?? true)) {
      throw new Error("User account is inactive");
    }
    
    // Only allow deletion if user owns the item
    if (item.ownerId !== args.userId) {
      throw new Error("Not authorized to delete this item");
    }
    
    if (item.fileId) {
      await ctx.storage.delete(item.fileId);
    }
    await ctx.db.delete(args.itemId);
  },
});

export const trackUsage = mutation({
  args: {
    itemId: v.id("sharedItems"),
    userId: v.id("users"),
    action: v.union(v.literal("view"), v.literal("download")),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("usage", {
      ...args,
      timestamp: Date.now(),
    });
  },
});

export const listItems = query({
  args: {},
  handler: async (ctx) => {
    const items = await ctx.db.query("sharedItems").collect();
    return await Promise.all(
      items.map(async (item) => ({
        ...item,
        url: item.fileId ? await ctx.storage.getUrl(item.fileId) : null,
        owner: await ctx.db.get(item.ownerId),
      }))
    );
  },
});
