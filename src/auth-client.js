import { createAuthClient } from "better-auth/react";
import { HUB_URL } from "./site.js";

// Module apps sign in against the hub; the hub itself uses its own origin.
export const authClient = createAuthClient(HUB_URL ? { baseURL: HUB_URL, fetchOptions: { credentials: "include" } } : {});
export const { useSession, signIn, signUp, signOut } = authClient;
