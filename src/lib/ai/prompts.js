export const ALLOWED_UNITS = ["kg", "gram", "liter", "ml", "pcs", "ikat"];

export const PARSE_RECIPE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "product_name",
    "description",
    "selling_price",
    "servings",
    "ingredients",
  ],
  properties: {
    product_name: {
      type: "string",
      description: "Nama menu atau produk makanan/minuman.",
    },
    description: {
      type: ["string", "null"],
      description: "Deskripsi singkat menu jika ada, atau null.",
    },
    selling_price: {
      type: ["number", "null"],
      description: "Harga jual dalam Rupiah jika disebut, atau null.",
    },
    servings: {
      type: "integer",
      minimum: 1,
      description: "Jumlah porsi yang dihasilkan resep, default 1.",
    },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "raw_name",
          "matched_material_id",
          "quantity_required",
          "unit",
          "needs_confirmation",
          "note",
        ],
        properties: {
          raw_name: {
            type: "string",
            description: "Nama bahan sesuai teks resep.",
          },
          matched_material_id: {
            type: ["string", "null"],
            description:
              "UUID bahan dari daftar raw_materials yang diberikan, atau null jika tidak ada yang cocok.",
          },
          quantity_required: {
            type: ["number", "null"],
            description:
              "Jumlah numerik positif untuk total servings resep, atau null jika takaran kabur/tidak disebut.",
          },
          unit: {
            type: "string",
            enum: ALLOWED_UNITS,
            description: "Salah satu satuan valid DB.",
          },
          needs_confirmation: {
            type: "boolean",
            description:
              "true jika takaran tidak pasti, satuan perlu dicek, atau belum cocok dengan stok.",
          },
          note: {
            type: ["string", "null"],
            description: "Catatan singkat (mis. 'secukupnya', 'perlu pilih bahan stok'), atau null.",
          },
        },
      },
    },
  },
};

export function buildParseRecipePrompts({ text, materials = [] }) {
  const materialLines =
    materials.length > 0
      ? materials
          .map((m) => `- id: "${m.id}" | name: "${m.name}" | unit: "${m.unit}"`)
          .join("\n")
      : "(Belum ada bahan baku aktif di stok usaha ini)";

  const systemPrompt = [
    "Kamu adalah asisten parser resep kuliner UMKM Indonesia untuk aplikasi Secukupnya.",
    "Tugasmu mengekstrak teks resep bebas menjadi JSON terstruktur sesuai schema.",
    "",
    "ATURAN WAJIB:",
    `1. Satuan (unit) HANYA boleh salah satu dari: ${ALLOWED_UNITS.join(", ")}.`,
    '   Normalisasi alias umum: "g", "gr", "gram" -> "gram"; "l", "liter" -> "liter". Jangan pernah membuat satuan di luar daftar tersebut.',
    '2. Untuk takaran kabur seperti "secukupnya", "sejumput", "sedikit", "sesuai selera", atau jika jumlah tidak disebut: WAJIB set quantity_required = null dan needs_confirmation = true. JANGAN PERNAH mengarang angka.',
    "3. Untuk matched_material_id: cocokkan dengan daftar bahan baku aktif yang diberikan di prompt user.",
    "   HANYA gunakan UUID yang persis ada di daftar tersebut. Jika tidak ada yang cocok atau meragukan, set matched_material_id = null dan needs_confirmation = true.",
    "4. Jika harga jual tidak disebut, set selling_price = null. Jika jumlah porsi tidak disebut, set servings = 1.",
    "5. Jangan mengarang bahan atau angka yang tidak ada di teks.",
  ].join("\n");

  const userPrompt = [
    "Daftar bahan baku aktif di stok usaha:",
    materialLines,
    "",
    "Teks resep dari pengguna:",
    text,
  ].join("\n");

  return { systemPrompt, userPrompt };
}
