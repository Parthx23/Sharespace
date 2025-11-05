import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const getAllUsers = query({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    return users.map(user => ({
      ...user,
      isActive: user.isActive ?? true,
    }));
  },
});

export const getUsageStats = query({
  args: {},
  handler: async (ctx) => {
    const usage = await ctx.db.query("usage").collect();
    const items = await ctx.db.query("sharedItems").collect();
    
    return {
      totalUsage: usage.length,
      totalItems: items.length,
      itemsByType: {
        file: items.filter(i => i.type === "file").length,
        note: items.filter(i => i.type === "note").length,
        link: items.filter(i => i.type === "link").length,
      },
      recentUsage: usage
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 10)
    };
  },
});

export const getAllItems = query({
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

export const toggleUserStatus = mutation({
  args: { 
    targetUserId: v.id("users"),
    isActive: v.boolean()
  },
  handler: async (ctx, args) => {
    const targetUser = await ctx.db.get(args.targetUserId);
    if (!targetUser) {
      throw new Error("User not found");
    }

    await ctx.db.patch(args.targetUserId, { isActive: args.isActive });
    return { success: true };
  },
});

export const deleteAnyItem = mutation({
  args: {
    itemId: v.id("sharedItems"),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.itemId);
    
    if (!item) {
      throw new Error("Item not found");
    }
    
    if (item.fileId) {
      await ctx.storage.delete(item.fileId);
    }
    await ctx.db.delete(args.itemId);
    
    return { success: true };
  },
});
