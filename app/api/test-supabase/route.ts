import { createAdminClient } from "@/lib/supabase/admin"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    console.log("[v0] Testing Supabase connection...")

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY

    return NextResponse.json({
      urlSet: !!url,
      urlValue: url ? url.substring(0, 20) + "..." : "NOT SET",
      keySet: !!key,
      keyLength: key ? key.length : 0,
    })
  } catch (err) {
    console.error("[v0] Test error:", err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}
