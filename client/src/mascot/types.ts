export type Mood = "happy" | "normal" | "sleepy" | "shy" | "smirk" | "flustered";

export type Reaction = "happy" | "shy" | "weight";

export type ReactionDetail = { kg?: number; level?: number; dialogue?: { text: string; mood: Mood } };
