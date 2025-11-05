import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const generateRandomUsername = mutation({
  args: {},
  handler: async (ctx) => {
    const adjectives = ["Happy", "Clever", "Bright", "Swift", "Cool", "Smart", "Quick", "Bold", "Calm", "Kind"];
    const nouns = ["Tiger", "Eagle", "Dolphin", "Lion", "Fox", "Wolf", "Bear", "Hawk", "Owl", "Shark"];
    
    let username: string;
    let attempts = 0;
    do {
      const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
      const noun = nouns[Math.floor(Math.random() * nouns.length)];
      const num = Math.floor(Math.random() * 1000);
      username = `${adj}${noun}${num}`;
      
      const existing = await ctx.db
        .query("users")
        .filter((q) => q.eq(q.field("name"), username))
        .unique();
      
      if (!existing) break;
      attempts++;
    } while (attempts < 10);

    const userId = await ctx.db.insert("users", {
      name: username,
      lastSeen: Date.now(),
      isActive: true,
    });
    
    return { userId, username };
  },
});

export const updateLastSeen = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.userId, { lastSeen: Date.now() });
  },
});

export const getActiveUsers = query({
  args: {},
  handler: async (ctx) => {
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    const users = await ctx.db
      .query("users")
      .withIndex("by_lastSeen")
      .filter((q) => q.gt(q.field("lastSeen"), fiveMinutesAgo))
      .collect();
    
    return users.filter(user => (user.isActive ?? true));
  },
});
