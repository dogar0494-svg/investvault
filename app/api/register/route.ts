import { createAdminClient } from "@/lib/supabase/admin"
import { NextResponse } from "next/server"

type RegisterRequest = {
  name: string
  email: string
  username: string
  phone: string
  country: string
  password: string
  referred_by: string | null
}

export async function POST(request: Request) {
  try {
    let body: RegisterRequest
    try {
      body = await request.json()
    } catch (parseErr) {
      console.error("[v0] Failed to parse JSON:", parseErr)
      return NextResponse.json(
        { error: "Invalid request format" },
        { status: 400 }
      )
    }

    console.log("[v0] Register API called with email:", body.email)

    // Validate environment variables
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!url) {
      console.error("[v0] Missing NEXT_PUBLIC_SUPABASE_URL")
      return NextResponse.json(
        { error: "Server configuration error: Missing URL" },
        { status: 500 }
      )
    }

    if (!key) {
      console.error("[v0] Missing SUPABASE_SERVICE_ROLE_KEY")
      return NextResponse.json(
        { error: "Server configuration error: Missing key" },
        { status: 500 }
      )
    }

    let admin
    try {
      admin = createAdminClient()
      console.log("[v0] Admin client created")
    } catch (adminErr) {
      console.error("[v0] Failed to create admin client:", adminErr)
      return NextResponse.json(
        { error: "Failed to initialize admin client" },
        { status: 500 }
      )
    }

    // Create user via direct REST API call
    try {
      const authUrl = `${url}/auth/v1/admin/users`
      
      console.log("[v0] Calling Supabase admin auth API:", authUrl)
      
      const authResponse = await fetch(authUrl, {
        method: 'POST',
        headers: {
          'apikey': key,
          'Authorization': `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: body.email,
          password: body.password,
          email_confirm: true,
          user_metadata: {
            name: body.name,
            username: body.username,
            phone: body.phone,
            country: body.country,
            referred_by: body.referred_by ? body.referred_by.trim().toUpperCase() : null,
            role: "user",
          },
        }),
      })

      console.log("[v0] Auth API response status:", authResponse.status)
      
      if (!authResponse.ok) {
        const errorText = await authResponse.text()
        console.error("[v0] Auth API error response:", errorText)
        let errorMessage = "Registration failed"
        try {
          const errorData = JSON.parse(errorText)
          errorMessage = errorData.message || errorData.error_description || errorMessage
        } catch (e) {
          errorMessage = errorText || errorMessage
        }
        return NextResponse.json(
          { error: errorMessage },
          { status: authResponse.status }
        )
      }

      const result = await authResponse.json()
      console.log("[v0] User created successfully:", result.id)
    } catch (createErr) {
      console.error("[v0] User creation failed:", createErr)
      return NextResponse.json(
        { error: `User creation failed: ${createErr instanceof Error ? createErr.message : String(createErr)}` },
        { status: 500 }
      )
    }

    console.log("[v0] User registered successfully:", body.email)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[v0] Registration exception:", err)
    const message = err instanceof Error ? err.message : "Registration failed"
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}
