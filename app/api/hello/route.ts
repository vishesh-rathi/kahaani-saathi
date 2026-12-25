import { speak } from "@/lib/speech";

export const dynamic = "force-dynamic";

const GREETING = "नमस्ते! मुझे अपने बचपन की एक कहानी सुनाइए।";

// The text is fixed here so the public link cannot be used to speak anything else.
export async function GET() {
  try {
    const audio = await speak(GREETING);
    return new Response(new Uint8Array(audio), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400" },
    });
  } catch (error) {
    console.error("Greeting failed:", error);
    return Response.json({ error: "speech_unavailable" }, { status: 502 });
  }
}
