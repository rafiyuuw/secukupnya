"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Check, Pencil, X, MessageSquareHeart } from "lucide-react";
import {
  INITIAL_AI_MESSAGES,
  SUGGESTED_AI_PROMPTS,
} from "@/data/mockData";
import { useSecukupnya } from "@/context/SecukupnyaContext";
import { formatRupiah, formatNumber, getStockStatus } from "@/lib/format";

let idSequence = 0;
function nextId(prefix) {
  idSequence += 1;
  return `${prefix}-${idSequence}`;
}

function getCurrentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
}

function buildDummyReply(
  promptText,
  { ingredients, todayRevenue, todayPortions, salesCount, businessName }
) {
  const q = promptText.toLowerCase();

  if (q.includes("hampir habis") || q.includes("stok")) {
    const lowItems = ingredients.filter((i) => {
      const st = getStockStatus(i.stock, i.minStock);
      return st === "Menipis" || st === "Habis";
    });

    if (lowItems.length === 0) {
      return {
        text: "Semua stok bahan baku Anda saat ini masih di atas batas aman. Belum ada bahan yang mendesak untuk dibeli hari ini.",
      };
    }

    const listText = lowItems
      .map(
        (i) =>
          `- ${i.name}: sisa ${formatNumber(i.stock)} ${i.unit} (${getStockStatus(
            i.stock,
            i.minStock
          )})`
      )
      .join("\n");

    return {
      text: `Saat ini ada ${lowItems.length} bahan yang perlu segera diperhatikan:\n\n${listText}\n\nApakah Anda ingin menyetujui draft belanja tambahan untuk bahan tersebut?`,
      plan: {
        id: nextId("plan"),
        title: "Draft Belanja Bahan Menipis",
        status: "pending",
        items: lowItems.map((i) => ({
          name: i.name,
          qty: Math.max(1, Number((i.minStock * 1.5 - i.stock).toFixed(1))),
          unit: i.unit,
        })),
      },
    };
  }

  if (q.includes("ayam")) {
    const ayam = ingredients.find((i) =>
      i.name.toLowerCase().includes("ayam")
    );
    const currentAyam = ayam ? ayam.stock : 2.5;
    const needed = Math.max(1, Number((5 - currentAyam).toFixed(1)));
    return {
      text: `Dengan stok Ayam Potong saat ini (${formatNumber(
        currentAyam
      )} kg) dan proyeksi 25 porsi Ayam Geprek serta 10 porsi Ayam Bakar besok, Anda membutuhkan total sekitar 5 kg ayam.\n\nCukup beli tambahan ${formatNumber(
        needed
      )} kg saja agar daging tetap segar dan tidak tersisa di kulkas.`,
      plan: {
        id: nextId("plan"),
        title: "Rekomendasi Belanja Ayam",
        status: "pending",
        items: [{ name: "Ayam Potong Segar", qty: needed, unit: "kg" }],
      },
    };
  }

  if (
    q.includes("analisis") ||
    q.includes("minggu ini") ||
    q.includes("penjualan")
  ) {
    return {
      text: `Ringkasan penjualan ${businessName}:\n\n- Hari ini tercatat ${salesCount} transaksi (${todayPortions} porsi) dengan omzet ${formatRupiah(
        todayRevenue
      )}.\n- Menu terlaris minggu ini adalah Ayam Geprek Sambal Bawang dan Nasi Goreng Kampung.\n- Hari Jumat dan Sabtu menunjukkan lonjakan porsi sekitar 30% dibanding awal pekan.`,
    };
  }

  return {
    text: "Berdasarkan penjualan beberapa hari terakhir, permintaan Ayam Geprek diperkirakan meningkat besok. Menyiapkan bahan secukupnya membantu menekan sisa bahan di dapur.",
    plan: {
      id: nextId("plan"),
      title: "Rekomendasi Persiapan Besok",
      status: "pending",
      items: [
        { name: "Ayam Potong Segar", qty: 5, unit: "kg" },
        { name: "Beras Pandan Wangi", qty: 8, unit: "kg" },
        { name: "Cabai Merah Keriting", qty: 1.5, unit: "kg" },
      ],
    },
  };
}

export default function AsistenAIPage() {
  const {
    ingredients,
    businessName,
    todayRevenue,
    todayPortions,
    sales,
    showToast,
    logActivity,
  } = useSecukupnya();

  const [messages, setMessages] = useState(INITIAL_AI_MESSAGES);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // Track inline editing for a plan card
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [editedItems, setEditedItems] = useState([]);

  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  function handleSend(textToSend) {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isTyping) return;

    const userMsg = {
      id: nextId("user"),
      role: "user",
      time: getCurrentTime(),
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (textToSend === undefined) setInput("");
    setIsTyping(true);

    setTimeout(() => {
      const reply = buildDummyReply(trimmed, {
        ingredients,
        todayRevenue,
        todayPortions,
        salesCount: sales.length,
        businessName,
      });
      const aiMsg = {
        id: nextId("ai"),
        role: "assistant",
        time: getCurrentTime(),
        text: reply.text,
        plan: reply.plan || null,
      };
      setMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, 650);
  }

  function updatePlanStatus(msgId, nextStatus) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.plan
          ? { ...m, plan: { ...m.plan, status: nextStatus } }
          : m
      )
    );
    if (nextStatus === "approved") {
      logActivity(
        "Rencana belanja disetujui",
        "Draft rekomendasi dari Asisten AI ditandai siap belanja",
        "info"
      );
      showToast("Rencana belanja disetujui");
    } else if (nextStatus === "rejected") {
      showToast("Rencana belanja ditolak", "info");
    }
  }

  function startEditPlan(msg) {
    setEditingPlanId(msg.id);
    setEditedItems(msg.plan.items.map((item) => ({ ...item })));
  }

  function saveEditedPlan(msgId) {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.plan
          ? {
              ...m,
              plan: {
                ...m.plan,
                items: editedItems,
                status: "approved",
              },
            }
          : m
      )
    );
    setEditingPlanId(null);
    showToast("Perubahan rencana belanja disimpan dan disetujui");
  }

  return (
    <div className="flex h-[calc(100vh-11rem)] flex-col gap-4 md:h-[calc(100vh-5rem)]">
      {/* Header */}
      <header className="shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#405D46] text-[#F3D98B]">
            <MessageSquareHeart className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#26352A] sm:text-2xl">
              Asisten Operasional AI
            </h1>
            <p className="text-xs text-[#566659] sm:text-sm">
              Tanya perkiraan porsi masak, kebutuhan belanja, atau evaluasi penjualan warung.
            </p>
            <span className="mt-1.5 inline-flex items-center rounded-lg bg-[#F3D98B]/45 px-2 py-0.5 text-[11px] font-semibold text-[#5A4407]">
              Mode simulasi - belum terhubung ke model AI
            </span>
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#E3E7DE] bg-white">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                    isUser
                      ? "bg-[#405D46] text-white"
                      : "border border-[#E3E7DE] bg-[#F8F8F3] text-[#26352A]"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {/* Structured Plan Card */}
                  {msg.plan && (
                    <div className="mt-3 rounded-xl border border-[#E3E7DE] bg-white p-3.5 text-[#26352A]">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-bold tracking-wide text-[#405D46] uppercase">
                          {msg.plan.title}
                        </h2>
                        {msg.plan.status === "approved" && (
                          <span className="rounded-md bg-[#64866A]/15 px-2 py-0.5 text-[11px] font-semibold text-[#2E4833]">
                            Disetujui
                          </span>
                        )}
                        {msg.plan.status === "rejected" && (
                          <span className="rounded-md bg-[#D97970]/20 px-2 py-0.5 text-[11px] font-semibold text-[#8A2C24]">
                            Ditolak
                          </span>
                        )}
                      </div>

                      {editingPlanId === msg.id ? (
                        <div className="mt-3 space-y-2">
                          {editedItems.map((item, idx) => (
                            <div
                              key={item.name}
                              className="flex items-center justify-between gap-2 text-sm"
                            >
                              <span className="font-medium text-[#26352A]">
                                {item.name}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0.1"
                                  value={item.qty}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) || 0;
                                    setEditedItems((prev) =>
                                      prev.map((it, i) =>
                                        i === idx ? { ...it, qty: val } : it
                                      )
                                    );
                                  }}
                                  aria-label={`Jumlah ${item.name}`}
                                  className="w-20 rounded-lg border border-[#E3E7DE] px-2 py-1 text-right text-sm font-semibold focus:border-[#405D46] focus:outline-none"
                                />
                                <span className="w-8 text-xs text-[#566659]">
                                  {item.unit}
                                </span>
                              </div>
                            </div>
                          ))}
                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => setEditingPlanId(null)}
                              className="min-h-[38px] rounded-lg border border-[#E3E7DE] px-3 py-1.5 text-xs font-medium text-[#26352A]"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditedPlan(msg.id)}
                              className="min-h-[38px] rounded-lg bg-[#405D46] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Simpan &amp; Setujui
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <ul className="mt-2.5 space-y-1.5 text-sm">
                            {msg.plan.items.map((item) => (
                              <li
                                key={item.name}
                                className="flex items-center justify-between border-b border-[#F8F8F3] pb-1 last:border-b-0 last:pb-0"
                              >
                                <span>{item.name}</span>
                                <span className="font-semibold text-[#26352A]">
                                  {formatNumber(item.qty)} {item.unit}
                                </span>
                              </li>
                            ))}
                          </ul>

                          {msg.plan.status === "pending" && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => updatePlanStatus(msg.id, "approved")}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#405D46] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#334B38]"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Setujui
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditPlan(msg)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E3E7DE] bg-[#F8F8F3] px-3 py-1.5 text-xs font-semibold text-[#26352A] hover:bg-[#E3E7DE]/60"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => updatePlanStatus(msg.id, "rejected")}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D97970]/40 px-3 py-1.5 text-xs font-semibold text-[#8A2C24] hover:bg-[#D97970]/12"
                              >
                                <X className="h-3.5 w-3.5" />
                                Tolak
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
                <span className="mt-1 px-1 text-[11px] text-[#566659]">
                  {isUser ? "Anda" : "Asisten Secukupnya"} · {msg.time}
                </span>
              </div>
            );
          })}

          {isTyping && (
            <div className="flex items-start">
              <div className="flex items-center gap-1.5 rounded-2xl border border-[#E3E7DE] bg-[#F8F8F3] px-4 py-3">
                <span className="h-2 w-2 animate-bounce rounded-full bg-[#64866A] [animation-delay:-0.2s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-[#64866A] [animation-delay:-0.1s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-[#64866A]" />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Suggested Prompts & Input */}
        <div className="border-t border-[#E3E7DE] bg-[#F8F8F3]/70 p-3 sm:p-4">
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {SUGGESTED_AI_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSend(prompt)}
                disabled={isTyping}
                className="shrink-0 rounded-xl border border-[#E3E7DE] bg-white px-3 py-2 text-xs font-medium text-[#26352A] transition-colors hover:border-[#64866A] hover:bg-[#F8F8F3] disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan untuk Asisten Secukupnya..."
              aria-label="Tulis pesan untuk Asisten AI"
              className="min-h-[46px] flex-1 rounded-xl border border-[#E3E7DE] bg-white px-4 py-2.5 text-sm text-[#26352A] placeholder:text-[#566659]/70 focus:border-[#405D46] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              aria-label="Kirim pesan"
              className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center gap-2 rounded-xl bg-[#405D46] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#334B38] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
