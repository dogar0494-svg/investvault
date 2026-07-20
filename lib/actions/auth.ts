"use server"

import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { redirect } from "next/navigation"

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}

type SignUpInput = {
  name: string
  email: string
  username: string
  phone: string
  country: string
  password: string
  referred_by: string | null
}

export async function registerUser(input: SignUpInput): Promise<{ error?: string }> {
  try {
    console.log("[v0] registerUser called with email:", input.email)
    
    // Validate environment variables are set
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error("[v0] Missing Supabase environment variables")
      return { error: "Server configuration error. Please contact support." }
    }

    const admin = createAdminClient()
    console.log("[v0] Admin client created")

    // Create the user already-confirmed so no email verification is required.
    const { error } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        name: input.name,
        username: input.username,
        phone: input.phone,
        country: input.country,
        referred_by: input.referred_by ? input.referred_by.trim().toUpperCase() : null,
        role: "user",
      },
    })

    if (error) {
      console.error("[v0] Supabase error:", error.message)
      return { error: error.message }
    }

    console.log("[v0] User created successfully")
    return { error: undefined }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Registration failed"
    console.error("[v0] Registration error:", message)
    return { error: message }
  }
}
