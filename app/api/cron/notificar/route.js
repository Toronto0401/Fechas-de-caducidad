import { NextResponse } from "next/server";
import webpush from "web-push";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const publicVapid = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateVapid = process.env.VAPID_PRIVATE_KEY;

    if (!publicVapid || !privateVapid) {
      return NextResponse.json({ error: "Faltan claves VAPID en Vercel" }, { status: 500 });
    }

    webpush.setVapidDetails("mailto:despensa@casa.local", publicVapid, privateVapid);

    const manana = new Date();
    manana.setDate(manana.getDate() + 1);
    const yyyy = manana.getFullYear();
    const mm = String(manana.getMonth() + 1).padStart(2, "0");
    const dd = String(manana.getDate()).padStart(2, "0");
    const fechaManana = `${yyyy}-${mm}-${dd}`;

    const { data: lotesManana, error: lotesError } = await supabase
      .from("lotes")
      .select("id, fecha_caducidad, productos(nombre)")
      .eq("congelado", false)
      .eq("fecha_caducidad", fechaManana);

    if (lotesError) {
      return NextResponse.json({ error: lotesError.message }, { status: 500 });
    }

    if (!lotesManana || lotesManana.length === 0) {
      return NextResponse.json({ ok: true, mensaje: "Nada caduca mañana" });
    }

    const nombresUnicos = [...new Set(lotesManana.map((l) => l.productos?.nombre).filter(Boolean))];
    const payload = JSON.stringify({
      title: "Alimentos con próxima caducidad",
      body: `Caducan mañana: ${nombresUnicos.join(", ")}. Consúmelos o congélalos hoy.`,
    });

    const { data: suscripciones } = await supabase.from("suscripciones_push").select("*");

    let enviados = 0;
    for (const sub of suscripciones || []) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
        enviados++;
      } catch (err) {
        if (err.statusCode === 410 || err.statusCode === 404) {
          await supabase.from("suscripciones_push").delete().eq("id", sub.id);
        }
      }
    }

    return NextResponse.json({ ok: true, productos: nombresUnicos, enviados });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
