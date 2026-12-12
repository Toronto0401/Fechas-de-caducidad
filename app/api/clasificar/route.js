import { NextResponse } from "next/server";

function sinAcentos(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function clasificarLocal(nombre) {
  const n = sinAcentos(nombre);
  if (/(pollo|pechuga|carne|ternera|cerdo|lomo|hamburguesa|jamon|chorizo|pavo|solomillo|picada|salchicha|salchichon|morcilla|bacon|beicon|costilla|entrecot|chuleta|cordero|conejo|pato|filete|albondiga|escalope|butifarra|longaniza)/.test(n)) {
    return {
      categoria: "Carnes",
      dias_verde: 0,
      dias_amarillo: 1,
      consejo_ia: "Carne fresca muy perecedera. Descartar si presenta olor ácido, tono grisáceo o textura viscosa.",
    };
  }
  if (/(pescado|salmon|merluza|atun|bacalao|gamba|langostino|calamar|lubina|dorada|sardina|trucha|mejillon|almeja|berberecho|pulpo|sepia|rape|lenguado|rodaballo|caballa|boqueron|anchoa|bonito|pez|marisco|bacaladilla|jurel|palometa|corvina|mero|pargo|besugo|chipiron|navaja|vieira|ostra|percebe|bogavante|centollo|necora|cangrejo)/.test(n)) {
    return {
      categoria: "Pescados",
      dias_verde: 0,
      dias_amarillo: 1,
      consejo_ia: "El pescado fresco se deteriora rápido. No consumir si huele fuerte a amoníaco.",
    };
  }
  if (/(leche|yogur|yogurt|queso|nata|mantequilla|kefir|cuajada|flan|natillas|requeson|mascarpone|mozzarella|parmesano|cheddar|emmental|brie|camembert|manchego|tetilla|batido)/.test(n)) {
    const esYogurOQueso = /(yogur|yogurt|queso|curado)/.test(n);
    return {
      categoria: "Lácteos",
      dias_verde: esYogurOQueso ? 5 : 1,
      dias_amarillo: esYogurOQueso ? 12 : 3,
      consejo_ia: esYogurOQueso
        ? "Suele tener consumo preferente; apto varios días si el envase está intacto y sin moho."
        : "Revisar olor y textura antes de consumir tras la fecha indicada.",
    };
  }
  if (/(lechuga|espinaca|tomate|zanahoria|calabacin|pimiento|cebolla|patata|brocoli|coliflor|pepino|berenjena|champinon|seta|apio|puerro|ajo|judia|guisante|maiz|calabaza|remolacha|rabano|esparrago|alcachofa|verdura|fruta|manzana|platano|fresa|aguacate|naranja|limon|pera|uva|melon|sandia|kiwi|mango|pina|cereza|melocoton|albaricoque|ciruela|higo|granada|mandarina|pomelo|endibia|rucula|canonigo|acelga|repollo|col|lombarda|nabo|chirivia|boniato|yuca)/.test(n)) {
    return {
      categoria: "Verduras",
      dias_verde: 3,
      dias_amarillo: 6,
      consejo_ia: "Consumible mientras mantenga firmeza y no tenga zonas blandas o moho.",
    };
  }
  return {
    categoria: "Otros",
    dias_verde: 7,
    dias_amarillo: 20,
    consejo_ia: "Producto no perecedero o de consumo preferente amplio; comprobar estado del envase.",
  };
}

export async function POST(request) {
  let nombre = "";
  try {
    const body = await request.json();
    nombre = body?.nombre || "";
    if (!nombre || !nombre.trim()) {
      return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(clasificarLocal(nombre));
    }

    const prompt = `Analiza el alimento "${nombre}" para una app de caducidad en casa. Responde SOLO con un JSON válido (sin markdown ni texto extra) con estas 4 claves exactas:
- "categoria": elige exactamente una entre ["Carnes", "Pescados", "Verduras", "Lácteos", "Otros"]
- "dias_verde": número entero de días tras vencer en los que sigue siendo seguro comerlo (0 si es carne/pescado fresco)
- "dias_amarillo": número entero de días límite de precaución tras vencer (debe ser mayor que dias_verde)
- "consejo_ia": frase breve (máximo 120 caracteres) en español explicando cómo revisar si sigue apto tras caducar.
Ejemplos que no debes fallar: el salmón, la merluza, el atún, el bacalao, la lubina, la dorada, la sardina y la trucha son "Pescados"; el pollo, la ternera, el cerdo y el jamón son "Carnes"; la leche, el yogur y el queso son "Lácteos"; la lechuga, el tomate, la zanahoria y la manzana son "Verduras".`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(clasificarLocal(nombre));
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleanJson = rawText.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleanJson);

    const categoriasValidas = ["Carnes", "Pescados", "Verduras", "Lácteos", "Otros"];
    return NextResponse.json({
      categoria: categoriasValidas.includes(parsed.categoria) ? parsed.categoria : "Otros",
      dias_verde: Number.isInteger(parsed.dias_verde) ? parsed.dias_verde : 2,
      dias_amarillo: Number.isInteger(parsed.dias_amarillo) ? parsed.dias_amarillo : 5,
      consejo_ia: parsed.consejo_ia || "Revisar aspecto, olor y envase antes de consumir.",
    });
  } catch {
    if (nombre && nombre.trim()) {
      return NextResponse.json(clasificarLocal(nombre));
    }
    return NextResponse.json({
      categoria: "Otros",
      dias_verde: 3,
      dias_amarillo: 7,
      consejo_ia: "Revisar olor, color y estado del envase antes de consumir.",
    });
  }
}
