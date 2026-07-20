import { createClient } from "@/lib/supabase/server"
import { accrueProfits } from "@/lib/profit"
import type { Profile, Plan, Transaction, Investment, Settings } from "@/lib/types"
import { redirect } from "next/navigation"

/**
 * Loads the current authenticated user's profile after running server-side
 * profit accrual. Redirects to /login if there is no session. Used by every
 * protected page so balances are always up to date on load.
 */
export async function getCurrentUser(): Promise<{ profile: Profile }> {
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (!user || userError) {
    console.error("[v0] Auth error:", userError)
    redirect("/login")
  }

  // Try to get existing profile
  let profile: Profile | null = null
  const { data: existingProfile, error: profileError } = await supabase.from("profiles").select("*").eq("id", user.id).single()

  if (existingProfile) {
    profile = existingProfile as Profile
  } else if (profileError?.code === "PGRST116") {
    // Profile doesn't exist, create it from user metadata
    console.log("[v0] Creating profile for new user:", user.id)
    const userMeta = user.user_metadata || {}
    
    const newProfile = {
      id: user.id,
      name: userMeta.name || "",
      username: userMeta.username || "",
      email: user.email || "",
      phone: userMeta.phone || "",
      country: userMeta.country || "",
      wallet_balance: 0,
      total_invested: 0,
      total_profit: 0,
      role: userMeta.role || "user",
      is_blocked: false,
    }

    const { data: createdProfile, error: createError } = await supabase
      .from("profiles")
      .insert([newProfile])
      .select()
      .single()

    if (createError) {
      console.error("[v0] Failed to create profile:", createError)
      redirect("/login")
    }

    profile = createdProfile as Profile
  } else {
    console.error("[v0] Profile error:", profileError)
    redirect("/login")
  }

  if (!profile) {
    redirect("/login")
  }

  // Accrue any owed profit before reading balances.
  await accrueProfits(supabase, user.id)

  if (profile.is_blocked) redirect("/blocked")

  return { profile }
}

export async function getPlans(): Promise<Plan[]> {
  const supabase = await createClient()
  const { data } = await supabase.from("plans").select("*").order("min_deposit", { ascending: true })
  return (data as Plan[]) ?? []
}

export async function getSettings(): Promise<Settings | null> {
  const supabase = await createClient()
  const { data } = await supabase.from("settings").select("*").eq("id", "global").single()
  return (data as Settings) ?? null
}

export async function getTransactions(userId: string): Promise<Transaction[]> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
    if (error) {
      console.error("[v0] Transactions fetch error:", error)
      return []
    }
    return (data as Transaction[]) ?? []
  } catch (err) {
    console.error("[v0] Transactions exception:", err)
    return []
  }
}

export async function getInvestments(userId: string): Promise<Investment[]> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from("investments")
      .select("*")
      .eq("user_id", userId)
      .order("start_date", { ascending: false })
    if (error) {
      console.error("[v0] Investments fetch error:", error)
      return []
    }
    return (data as Investment[]) ?? []
  } catch (err) {
    console.error("[v0] Investments exception:", err)
    return []
  }
}

export async function getReferrals(referralCode: string): Promise<Profile[]> {
  const supabase = await createClient()
  const { data } = await supabase.from("profiles").select("*").eq("referred_by", referralCode)
  return (data as Profile[]) ?? []
}
