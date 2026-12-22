"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Ban,
  Check,
  Copy,
  Link2,
  PauseCircle,
  PlayCircle,
  QrCode,
  ShieldOff,
  Unlink,
  UserCheck,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { LocationStatusBadge } from "@/components/LocationStatusBadge";
import { formatLocalAndUtc } from "@/lib/i18n";

interface InviteData {
  id: string;
  code: string;
  qr_data_url: string;
  pairing_url: string;
  expires_at: string;
}

interface BlockedEntry {
  id: string;
  blocked_user_id: string;
  full_name: string;
  email: string;
  created_at: string;
}

function ConnectionsContent() {
  const { language, t, connections, refreshData } = useApp();
  const searchParams = useSearchParams();

  const [invite, setInvite] = useState<InviteData | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const [codeInput, setCodeInput] = useState("");
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [blockedList, setBlockedList] = useState<BlockedEntry[]>([]);
  const [confirmDisconnect, setConfirmDisconnect] = useState<{
    id: string;
    name: string;
  } | null>(null);

  useEffect(() => {
    const pairParam = searchParams.get("pair");
    if (pairParam) setCodeInput(pairParam.toUpperCase());
  }, [searchParams]);

  const loadBlocked = async () => {
    const res = await fetch("/api/connections");
    if (res.ok) {
      const data = await res.json();
      setBlockedList(data.blocked || []);
    }
  };

  useEffect(() => {
    loadBlocked();
  }, [connections.length]);

  const handleGenerateInvite = async () => {
    setGenerating(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/connections/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitation_type: "qr", ttl_minutes: 15 }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.code) {
        setInvite(data);
      } else {
        setStatusMsg({
          type: "err",
          text:
            data.error ||
            (res.status === 401
              ? language === "my"
                ? "အကောင့် Session ပြတ်သွားပါသည်။ ကျေးဇူးပြု၍ အကောင့်ပြန်ဝင်ပါ (Vercel တွင် Neon Postgres ချိတ်ထားရန် လိုအပ်ပါသည်)။"
                : "Session expired. Please sign in again (ensure Postgres is connected in Vercel Storage)."
              : "Could not generate invite."),
        });
      }
    } catch {
      setStatusMsg({ type: "err", text: "Network error while generating invite." });
    } finally {
      setGenerating(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await fetch("/api/connections/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitation_code: codeInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCodeInput("");
        setStatusMsg({ type: "ok", text: data.message });
        await refreshData();
      } else {
        setStatusMsg({ type: "err", text: data.error || "Pairing failed." });
      }
    } catch {
      setStatusMsg({ type: "err", text: "Network error while sending pairing request." });
    }
  };

  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const handleApprove = async (connectionId: string) => {
    setActionBusyId(connectionId);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/connections/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connection_id: connectionId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusMsg({ type: "ok", text: data.message || "Connection approved." });
        await refreshData();
      } else {
        setStatusMsg({ type: "err", text: data.error || "Could not approve connection." });
      }
    } catch {
      setStatusMsg({ type: "err", text: "Network error while approving connection." });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReject = async (connectionId: string) => {
    setActionBusyId(connectionId);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/connections/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connection_id: connectionId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await refreshData();
      } else {
        setStatusMsg({ type: "err", text: data.error || "Could not reject request." });
      }
    } catch {
      setStatusMsg({ type: "err", text: "Network error while rejecting request." });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleUpdatePermission = async (
    connectionId: string,
    patch: Record<string, boolean | string>
  ) => {
    await fetch("/api/connections/permissions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection_id: connectionId, ...patch }),
    });
    await refreshData();
  };

  const handleDisconnect = async () => {
    if (!confirmDisconnect) return;
    await fetch("/api/connections/disconnect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connection_id: confirmDisconnect.id }),
    });
    setConfirmDisconnect(null);
    await refreshData();
  };

  const handleBlock = async (userId: string, action: "block" | "unblock") => {
    await fetch("/api/connections/block", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, action }),
    });
    await refreshData();
    await loadBlocked();
  };

  const pending = connections.filter((c) => c.connection_status === "pending");
  const active = connections.filter((c) => c.connection_status === "active");

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.connections.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{t.connections.subtitle}</p>
        </div>

        {statusMsg && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
              statusMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* Pairing Methods: QR / Code Generator & Code Redeemer */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <QrCode className="h-5 w-5 text-teal-700" />
                {t.connections.inviteActive}
              </h2>
              <button
                type="button"
                disabled={generating}
                onClick={handleGenerateInvite}
                className="rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {generating ? "..." : t.connections.generateInvite}
              </button>
            </div>

            {invite ? (
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-teal-100 bg-teal-50/40 p-5 sm:flex-row">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={invite.qr_data_url}
                  alt="Pairing QR Code"
                  className="h-36 w-36 rounded-xl border border-slate-200 bg-white p-1.5"
                />
                <div className="space-y-2 text-center sm:text-left">
                  <p className="text-xs font-semibold text-slate-500">Invitation Code (Single-Use)</p>
                  <p className="font-mono text-2xl font-extrabold tracking-widest text-slate-900">
                    {invite.code}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {t.connections.expiresAt}: {formatLocalAndUtc(invite.expires_at, language)}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(invite.code);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? t.connections.copied : t.connections.copyCode}
                  </button>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-xs text-slate-500">
                {language === "my"
                  ? "၁၅ မိနစ်အတွင်း တစ်ကြိမ်သာ အသုံးပြုနိုင်သော QR ကုဒ်နှင့် ဖိတ်ကြားကုဒ်ထုတ်ရန် ခလုတ်ကိုနှိပ်ပါ။"
                  : "Click Generate to create a single-use QR code and 8-character invitation code valid for 15 minutes."}
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Link2 className="h-5 w-5 text-teal-700" />
              {t.connections.enterCodeTitle}
            </h2>
            <form onSubmit={handleRedeemCode} className="space-y-3">
              <input
                type="text"
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder={t.connections.enterCodePlaceholder}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-base font-bold tracking-widest uppercase focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-slate-900 py-3 text-xs font-bold text-white hover:bg-slate-800"
              >
                {t.connections.sendRequest}
              </button>
            </form>
          </div>
        </div>

        {/* Pending Requests */}
        {pending.length > 0 && (
          <div className="rounded-3xl border border-amber-200 bg-amber-50/50 p-6 space-y-3">
            <h2 className="text-base font-extrabold text-amber-950">
              {t.connections.pendingRequests} ({pending.length})
            </h2>
            {pending.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-bold text-slate-900">{conn.peer.full_name}</p>
                  <p className="text-xs text-slate-500">
                    {conn.peer.email} •{" "}
                    {conn.direction === "incoming"
                      ? t.connections.incomingLabel
                      : t.connections.outgoingLabel}
                  </p>
                </div>
                <div className="flex gap-2">
                  {conn.direction === "incoming" && (
                    <button
                      type="button"
                      disabled={actionBusyId === conn.id}
                      onClick={() => handleApprove(conn.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <UserCheck className="h-4 w-4" />
                      {actionBusyId === conn.id ? "..." : t.connections.approve}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={actionBusyId === conn.id}
                    onClick={() => handleReject(conn.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <X className="h-4 w-4" />
                    {t.connections.reject}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active Connections */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            {t.connections.activeConnections} ({active.length})
          </h2>

          {active.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-6 text-center text-xs text-slate-500">
              {t.dashboard.noConnections}
            </p>
          ) : (
            <div className="space-y-4">
              {active.map((conn) => (
                <div
                  key={conn.id}
                  className="rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900">
                          {conn.peer.full_name}
                        </h3>
                        <LocationStatusBadge
                          status={conn.latest_location?.status ?? "unavailable"}
                        />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {conn.peer.email}
                        {conn.peer.phone_number ? ` • ${conn.peer.phone_number}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdatePermission(conn.id, {
                            sharing_status: conn.sharing_status === "active" ? "paused" : "active",
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {conn.sharing_status === "active" ? (
                          <>
                            <PauseCircle className="h-4 w-4" />
                            {t.connections.pauseThis}
                          </>
                        ) : (
                          <>
                            <PlayCircle className="h-4 w-4 text-teal-700" />
                            {t.connections.resumeThis}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDisconnect({ id: conn.id, name: conn.peer.full_name })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <Unlink className="h-4 w-4" />
                        {t.connections.disconnect}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleBlock(conn.peer.id, "block")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        <Ban className="h-4 w-4" />
                        {t.connections.block}
                      </button>
                    </div>
                  </div>

                  {/* Granular Permissions */}
                  <div className="grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-3 text-xs">
                    <label className="flex items-center gap-2 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={conn.permissions.can_view_location}
                        onChange={(e) =>
                          handleUpdatePermission(conn.id, { can_view_location: e.target.checked })
                        }
                        className="h-4 w-4 rounded text-teal-700"
                      />
                      {t.connections.permLocation}
                    </label>
                    <label className="flex items-center gap-2 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={conn.permissions.can_send_emergency}
                        onChange={(e) =>
                          handleUpdatePermission(conn.id, { can_send_emergency: e.target.checked })
                        }
                        className="h-4 w-4 rounded text-teal-700"
                      />
                      {t.connections.permSos}
                    </label>
                    <label className="flex items-center gap-2 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={conn.permissions.can_view_location_history}
                        onChange={(e) =>
                          handleUpdatePermission(conn.id, {
                            can_view_location_history: e.target.checked,
                          })
                        }
                        className="h-4 w-4 rounded text-teal-700"
                      />
                      {t.connections.permHistory}
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Blocked Users */}
        {blockedList.length > 0 && (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <ShieldOff className="h-4 w-4 text-slate-500" />
              {t.connections.blockedTitle}
            </h2>
            {blockedList.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-slate-900">{b.full_name}</span>
                  <span className="ml-2 text-slate-500">{b.email}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleBlock(b.blocked_user_id, "unblock")}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-bold text-slate-700 hover:bg-slate-100"
                >
                  {t.connections.unblock}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Disconnect Confirmation Modal (SRS Section 12.2) */}
      {confirmDisconnect && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              {t.connections.confirmDisconnectTitle}
            </h3>
            <p className="text-sm text-slate-600">
              <strong className="text-slate-900">{confirmDisconnect.name}</strong> —{" "}
              {t.connections.confirmDisconnectBody}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDisconnect(null)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {t.connections.cancel}
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                {t.connections.confirmDisconnectBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function ConnectionsPage() {
  return (
    <Suspense fallback={null}>
      <ConnectionsContent />
    </Suspense>
  );
}
