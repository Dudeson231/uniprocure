"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { api } from "@/lib/api";

interface RequisitionItemInput {
  description: string;
  quantity: number;
  unit: string;
}

export default function EngineerDashboard() {
  const router = useRouter();
  const { user, token, logout } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  // Loaded data
  const [assignedSites, setAssignedSites] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [requisitions, setRequisitions] = useState<any[]>([]);

  // Password Change State
  const [showPasswordModal, setShowPasswordModal] = useState(user?.requiresPasswordChange || false);
  const [newPassword, setNewPassword] = useState("");
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Form state (Document title removed — auto-generated from category + site)
  const [selectedSiteId, setSelectedSiteId] = useState("");
  const [selectedStageId, setSelectedStageId] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [customCategoryName, setCustomCategoryName] = useState("");
  const [purposeOfUse, setPurposeOfUse] = useState("");
  const [items, setItems] = useState<RequisitionItemInput[]>([
    { description: "", quantity: 1, unit: "tons" },
  ]);

  // Delivery Issue Reporting Modal State
  const [issueModalReq, setIssueModalReq] = useState<any>(null);
  const [issueText, setIssueText] = useState("");
  const [isSubmittingReception, setIsSubmittingReception] = useState(false);

  // Partly Received Modal State
  const [partlyModalReq, setPartlyModalReq] = useState<any>(null);
  const [partlyQuantities, setPartlyQuantities] = useState<Record<string, number>>({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<"new" | "history" | "complaints" | "profile">("new");
  const [complaintReqId, setComplaintReqId] = useState("");
  const [complaintText, setComplaintText] = useState("");
  const [deletedNotices, setDeletedNotices] = useState<any[]>([]);
  const [siteStopNotices, setSiteStopNotices] = useState<any[]>([]);
  const [profileName, setProfileName] = useState(user?.name || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!token) {
      router.push("/login");
    }
  }, [token, router]);

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await api.patch("/auth/change-password", {
        userId: user?.id,
        newPassword,
      });
      alert("Password secured! Welcome to your dashboard.");
      setShowPasswordModal(false);
      useAuthStore.getState().updateUser({ requiresPasswordChange: false });
    } catch {
      alert("Failed to update password. Please try again.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleLogout = () => {
    router.replace("/");
    setTimeout(() => {
      logout();
    }, 50);
  };

  const fetchDashboardData = async () => {
    if (!token) return;
    try {
      const [sitesData, categoriesData, reqsData, deletedData, siteNoticesData] = await Promise.all([
        api.get("/procurement/sites"),
        api.get("/procurement/categories"),
        api.get("/procurement/requisitions"),
        api.get("/procurement/deleted-notices"),
        api.get("/procurement/site-notices"),
      ]);
      setAssignedSites(sitesData);
      setCategories(categoriesData);
      setRequisitions(reqsData);
      setDeletedNotices(deletedData || []);
      setSiteStopNotices(siteNoticesData || []);
    } catch (error) {
      console.error("Failed to load engineer dashboard data", error);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  // Derived Site, Stage & Auto-Generated PO Title Preview
  const selectedSite = assignedSites.find((s) => s.id === selectedSiteId);
  const availableStages = selectedSite?.stages || [];
  const selectedStage = availableStages.find((st: any) => st.id === selectedStageId);

  const isCustomCategory = selectedCategoryId === "__OTHER__";
  const selectedCategory = isCustomCategory
    ? null
    : categories.find((c) => c.id === selectedCategoryId);
  const primaryCategoryLabel = isCustomCategory
    ? customCategoryName.trim()
    : selectedCategory?.name || "";
  const generatedTitlePreview =
    primaryCategoryLabel && selectedSite
      ? `${primaryCategoryLabel} PO - ${selectedSite.name}`
      : primaryCategoryLabel
      ? `${primaryCategoryLabel} PO`
      : "Select a category and site to auto-generate PO title";

  // Calculate cumulative ordered quantity per category for the selected stage
  const getStageUsedQuantity = (stageId: string, categoryId: string) => {
    return requisitions
      .filter((r) => r.stageId === stageId && r.status !== "REJECTED")
      .reduce((sum, r) => {
        const catTotal = (r.items || [])
          .filter((it: any) => it.categoryId === categoryId)
          .reduce((s: number, it: any) => s + Number(it.quantity || 0), 0);
        return sum + catTotal;
      }, 0);
  };

  // Dynamic row handling for material items
  const handleAddItemRow = () => {
    setItems([...items, { description: "", quantity: 1, unit: "tons" }]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof RequisitionItemInput, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  // Submit Requisition
  const handleSubmitRequisition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId || !purposeOfUse.trim()) {
      alert("Please select a site and enter the purpose of use.");
      return;
    }

    if (!selectedCategoryId || (isCustomCategory && !customCategoryName.trim())) {
      alert("Please select a category for this LPO (or choose Optional Category and type its name).");
      return;
    }

    for (const item of items) {
      if (!item.description.trim() || !item.unit.trim()) {
        alert("Please enter the material specification and unit for every row.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await api.post("/procurement/requisitions", {
        siteId: selectedSiteId,
        stageId: selectedStageId || undefined,
        purposeOfUse,
        items: items.map((item) => ({
          ...item,
          categoryId: isCustomCategory ? undefined : selectedCategoryId,
          categoryName: isCustomCategory ? customCategoryName.trim() : undefined,
        })),
      });

      alert(`Requisition "${generatedTitlePreview}" submitted to Officer!`);
      setPurposeOfUse("");
      setSelectedCategoryId("");
      setCustomCategoryName("");
      setItems([{ description: "", quantity: 1, unit: "tons" }]);
      setActiveTab("history");
      fetchDashboardData();
    } catch (error: any) {
      alert(error.message || "Submission failed. Please check stage quantity limits or inputs.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Pending Requisition
  const handleDeleteRequisition = async (reqId: string) => {
    if (!confirm("Are you sure you want to delete this pending request?")) return;

    try {
      await api.delete(`/procurement/requisitions/${reqId}`);
      setRequisitions(requisitions.filter((r) => r.id !== reqId));
    } catch {
      alert("Could not delete requisition. Only pending requests can be deleted.");
    }
  };

  // Confirm Site Reception
  const handleConfirmReceived = async (reqId: string) => {
    if (!confirm("Confirm that all materials arrived on-site in good condition? This will archive the PO.")) {
      return;
    }
    setIsSubmittingReception(true);
    try {
      await api.patch(`/procurement/requisitions/${reqId}/receive`, {
        isReceived: true,
      });
      alert("Materials confirmed received! PO has been updated across all portals and archived.");
      fetchDashboardData();
    } catch (err: any) {
      alert(err.message || "Failed to confirm reception.");
    } finally {
      setIsSubmittingReception(false);
    }
  };

  // Submit Delivery Issue Report
  const handleSubmitIssueReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueModalReq || !issueText.trim()) return;
    setIsSubmittingReception(true);
    try {
      await api.patch(`/procurement/requisitions/${issueModalReq.id}/receive`, {
        isReceived: false,
        issueReport: issueText.trim(),
      });
      alert("Delivery issue reported! The Officer and Admin dashboards have been notified.");
      setIssueModalReq(null);
      setIssueText("");
      fetchDashboardData();
    } catch (err: any) {
      alert(err.message || "Failed to report delivery issue.");
    } finally {
      setIsSubmittingReception(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      PENDING: "bg-yellow-100 text-yellow-800 border-yellow-300",
      PENDING_ADMIN_APPROVAL: "bg-indigo-100 text-indigo-800 border-indigo-300",
      APPROVED: "bg-blue-100 text-blue-800 border-blue-300",
      PARTLY_RECEIVED: "bg-teal-100 text-teal-800 border-teal-300",
      ON_HOLD: "bg-orange-100 text-orange-800 border-orange-300",
      ORDERED: "bg-purple-100 text-purple-800 border-purple-300",
      RECEIVED: "bg-green-100 text-green-800 border-green-300",
      REJECTED: "bg-red-100 text-red-800 border-red-300",
      DELETED: "bg-red-100 text-red-800 border-red-300",
    };
    return (
      <span
        className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
          styles[status] || "bg-gray-100"
        }`}
      >
        {status}
      </span>
    );
  };

  if (!mounted || !token) return null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navigation */}
      <header className="bg-slate-900 text-white px-8 py-4 flex justify-between items-center shadow-md">
        <div>
          <h1 className="text-xl font-bold text-blue-400">UniProcure Field Portal</h1>
          <p className="text-xs text-slate-400">Engineer: {user?.email}</p>
        </div>
        <button
          onClick={handleLogout}
          className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded text-sm font-medium transition-colors"
        >
          Sign Out
        </button>
      </header>

      {/* Mandatory Password Change Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-8 shadow-2xl text-black">
            <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4 text-2xl mx-auto">
              🔒
            </div>
            <h2 className="text-2xl font-bold text-center text-slate-900 mb-2">Secure Your Account</h2>
            <p className="text-sm text-slate-600 text-center mb-6">
              Your account was created with a temporary password. Please set a new private password to continue.
            </p>

            <form onSubmit={handlePasswordUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full border rounded-lg p-3 focus:ring-2 focus:ring-blue-500 outline-none bg-slate-50"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
              >
                {isUpdatingPassword ? "Saving..." : "Update Password & Continue"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PARTLY RECEIVED MODAL */}
      {partlyModalReq && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const receivedItems = (partlyModalReq.items || []).map((it: any) => ({
                itemId: it.id,
                quantityReceived: Number(partlyQuantities[it.id] || 0),
              }));
              if (!receivedItems.some((r: any) => r.quantityReceived > 0)) {
                alert("Please enter a received quantity greater than 0 for at least one item.");
                return;
              }
              setIsSubmittingReception(true);
              try {
                await api.patch(`/procurement/requisitions/${partlyModalReq.id}/receive`, {
                  isPartlyReceived: true,
                  receivedItems,
                });
                alert("Partial delivery recorded! You can log more batches or mark as received completely later.");
                setPartlyModalReq(null);
                setPartlyQuantities({});
                fetchDashboardData();
              } catch (err: any) {
                alert(err.message || "Failed to record partial reception.");
              } finally {
                setIsSubmittingReception(false);
              }
            }}
            className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-black"
          >
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Record Partial Delivery</h3>
              <button
                type="button"
                onClick={() => setPartlyModalReq(null)}
                className="text-slate-400 hover:text-black font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Enter the quantity received in this batch for <strong>{partlyModalReq.title}</strong>:
            </p>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {(partlyModalReq.items || []).map((item: any) => {
                const already = Number(item.receivedQuantity || 0);
                const remaining = Math.max(0, Number(item.quantity) - already);
                return (
                  <div key={item.id} className="bg-slate-50 border rounded-lg p-3 space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-900">{item.description}</span>
                      <span className="text-slate-500">
                        Received: {already} / {item.quantity} {item.unit}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max={remaining}
                        step="any"
                        value={partlyQuantities[item.id] ?? ""}
                        onChange={(e) =>
                          setPartlyQuantities({
                            ...partlyQuantities,
                            [item.id]: parseFloat(e.target.value) || 0,
                          })
                        }
                        placeholder={`Qty received now (max ${remaining})`}
                        className="w-full border rounded px-3 py-1.5 text-sm bg-white"
                      />
                      <span className="text-xs text-slate-600 shrink-0">{item.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPartlyModalReq(null)}
                className="px-4 py-2 border rounded text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingReception}
                className="bg-teal-600 hover:bg-teal-700 text-white px-5 py-2 rounded text-sm font-semibold disabled:opacity-50"
              >
                {isSubmittingReception ? "Saving..." : "Save Partial Delivery"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Delivery Issue Modal */}
      {issueModalReq && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl text-black">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-red-700">Report Delivery Issue</h3>
              <button
                onClick={() => setIssueModalReq(null)}
                className="text-slate-400 hover:text-black font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Logging an issue for <strong>{issueModalReq.title}</strong> will place this order ON HOLD and notify the Procurement Officer and Higher Admin.
            </p>
            <form onSubmit={handleSubmitIssueReport} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Describe What Is Wrong / Missing *
                </label>
                <textarea
                  rows={4}
                  required
                  value={issueText}
                  onChange={(e) => setIssueText(e.target.value)}
                  placeholder="e.g., Delivered 15 bags of cement instead of 20; 2 bags damaged by moisture."
                  className="w-full border rounded-lg p-3 text-sm bg-slate-50 outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIssueModalReq(null)}
                  className="px-4 py-2 rounded text-sm border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReception}
                  className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded text-sm font-semibold disabled:opacity-50"
                >
                  {isSubmittingReception ? "Submitting..." : "Submit Issue Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <main className="max-w-6xl w-full mx-auto p-6 flex-1 text-black">
        {siteStopNotices.length > 0 && (
          <div className="mb-6 bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-orange-900">
                ⛔ PO Orders Stopped by Procurement Officer
              </h3>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await Promise.all(
                      siteStopNotices.map((s) =>
                        api.patch(`/procurement/sites/${s.id}/acknowledge-notice`, {})
                      )
                    );
                  } catch {
                    // ignore
                  }
                  setSiteStopNotices([]);
                }}
                className="text-xs font-semibold text-orange-800 hover:underline"
              >
                Dismiss
              </button>
            </div>
            {siteStopNotices.map((s) => (
              <p key={s.id} className="text-xs text-orange-900">
                PO orders for <strong>{s.name}</strong> have been stopped. You cannot submit new POs for this site.
              </p>
            ))}
          </div>
        )}

        {deletedNotices.length > 0 && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-red-900">
                🔔 PO(s) Deleted by Procurement Officer
              </h3>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await Promise.all(
                      deletedNotices.map((d) =>
                        api.patch(`/procurement/requisitions/${d.id}/acknowledge-delete-notice`, {})
                      )
                    );
                  } catch {
                    // ignore
                  }
                  setDeletedNotices([]);
                }}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Dismiss
              </button>
            </div>
            {deletedNotices.map((d) => (
              <div key={d.id} className="bg-white border border-red-100 rounded p-2.5 text-xs">
                <p className="font-bold text-slate-900">
                  {d.title} ({d.site?.name})
                </p>
                <p className="text-red-800 mt-0.5">
                  <strong>Reason:</strong> {d.deletionReason}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b mb-6 bg-white rounded-t-lg border-x border-t overflow-hidden">
          <button
            onClick={() => setActiveTab("new")}
            className={`px-6 py-3 font-semibold text-sm transition-colors ${
              activeTab === "new" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            + Create New Requisition
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-6 py-3 font-semibold text-sm transition-colors ${
              activeTab === "history" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            My Submissions ({requisitions.length})
          </button>
          <button
            onClick={() => setActiveTab("complaints")}
            className={`px-6 py-3 font-semibold text-sm transition-colors ${
              activeTab === "complaints" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Complaints ({requisitions.filter((r) => r.issueReport).length})
          </button>
          <button
            onClick={() => {
              setProfileName(user?.name || "");
              setActiveTab("profile");
            }}
            className={`px-6 py-3 font-semibold text-sm transition-colors ${
              activeTab === "profile" ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Profile
          </button>
        </div>

        {/* Create Requisition Form */}
        {activeTab === "new" && (
          <div className="bg-white rounded-b-lg rounded-tr-lg border p-6 shadow-sm">
            <div className="flex flex-col md:flex-row md:justify-between md:items-center border-b pb-3 mb-6 gap-2">
              <h2 className="text-xl font-bold text-slate-800">Material Purchase Request Form</h2>
              <div className="bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg text-xs">
                <span className="text-slate-500 font-semibold">Auto-Generated PO Name: </span>
                <span className="font-bold text-blue-800">{generatedTitlePreview}</span>
              </div>
            </div>

            {assignedSites.length === 0 ? (
              <div className="p-6 bg-amber-50 border border-amber-200 rounded-lg text-amber-800">
                <p className="font-medium">No site assigned yet.</p>
                <p className="text-sm mt-1">
                  Please contact your Procurement Officer to assign your account to an active construction site before submitting requisitions.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitRequisition} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Select Site *
                    </label>
                    <select
                      value={selectedSiteId}
                      onChange={(e) => {
                        setSelectedSiteId(e.target.value);
                        setSelectedStageId("");
                      }}
                      className="w-full border rounded-md p-2.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                    >
                      <option value="">-- Choose Assigned Site --</option>
                      {assignedSites.map((site) => (
                        <option key={site.id} value={site.id} disabled={site.isOrdersStopped}>
                          {site.name} {site.isOrdersStopped ? "(PO Orders Stopped)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(!selectedSite || selectedSite.usesStages || availableStages.length > 0) && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Construction Stage (Optional Quota Tracking)
                    </label>
                    <select
                      value={selectedStageId}
                      onChange={(e) => setSelectedStageId(e.target.value)}
                      disabled={!selectedSiteId || availableStages.length === 0}
                      className="w-full border rounded-md p-2.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100"
                    >
                      <option value="">
                        {availableStages.length === 0
                          ? "-- No stages configured for this site --"
                          : "-- Select Construction Stage --"}
                      </option>
                      {availableStages.map((st: any) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  )}
                </div>

                {/* Stage Material Quota Counter Banner */}
                {selectedStage && selectedStage.limits?.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
                    <p className="text-xs font-bold uppercase text-amber-900">
                      📊 {selectedStage.name} — Material Quantity Limits
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {selectedStage.limits.map((lim: any) => {
                        const used = getStageUsedQuantity(selectedStage.id, lim.categoryId);
                        const remaining = Math.max(0, lim.maxQuantity - used);
                        return (
                          <div
                            key={lim.id}
                            className="bg-white border border-amber-300 rounded px-3 py-1.5 text-xs"
                          >
                            <span className="font-bold text-slate-800">{lim.category?.name}: </span>
                            <span className="text-slate-600">
                              Used {used} / {lim.maxQuantity} {lim.unit}
                            </span>
                            <span className="ml-2 font-semibold text-emerald-700">
                              ({remaining} {lim.unit} left)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Single Material Category for this LPO */}
                <div className="bg-slate-50 border rounded-lg p-4 space-y-2">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <label className="block text-xs font-bold text-slate-700 uppercase">
                      LPO Material Category * (One category per LPO)
                    </label>
                    <span className="text-xs text-slate-500">
                      Need another category? Submit a separate LPO for it.
                    </span>
                  </div>
                  <select
                    value={selectedCategoryId}
                    onChange={(e) => {
                      setSelectedCategoryId(e.target.value);
                      if (e.target.value !== "__OTHER__") {
                        setCustomCategoryName("");
                      }
                    }}
                    className="w-full border rounded-md p-2.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                  >
                    <option value="">-- Select Material Category --</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                    <option value="__OTHER__">
                      + Optional Category (not listed by Officer)
                    </option>
                  </select>

                  {selectedCategory?.description && (
                    <p className="text-xs text-slate-700 bg-blue-50 border border-blue-200 rounded px-3 py-2">
                      <strong>Officer Notes:</strong> {selectedCategory.description}
                    </p>
                  )}

                  {isCustomCategory && (
                    <div className="pt-1">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Custom Category Name * (for this LPO only)
                      </label>
                      <input
                        type="text"
                        value={customCategoryName}
                        onChange={(e) => setCustomCategoryName(e.target.value)}
                        placeholder="e.g., Waterproofing, Roofing Sheets, Timber"
                        className="w-full border border-dashed rounded-md p-2.5 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Purpose of Use *
                  </label>
                  <textarea
                    rows={2}
                    value={purposeOfUse}
                    onChange={(e) => setPurposeOfUse(e.target.value)}
                    placeholder="e.g., Required for foundation casting on Block B ground floor"
                    className="w-full border rounded-md p-2.5 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                  />
                </div>

                {/* Materials Table — unlocked once a category is chosen */}
                {!primaryCategoryLabel ? (
                  <div className="bg-slate-50 border border-dashed rounded-lg p-5 text-center text-sm text-slate-500">
                    Select an <strong>LPO Material Category</strong> above (or enter an optional custom category) to fill in the material rows.
                  </div>
                ) : (
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b pb-2">
                    <h3 className="text-md font-bold text-slate-700">
                      Requested Material Items — <span className="text-blue-600">{primaryCategoryLabel}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddItemRow}
                      className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 border font-semibold px-3 py-1.5 rounded transition-colors"
                    >
                      + Add Material Row
                    </button>
                  </div>

                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-3 items-end bg-slate-50 p-3 rounded-lg border"
                    >
                      <div className="col-span-12 md:col-span-6">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Material Specification *
                        </label>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => handleItemChange(idx, "description", e.target.value)}
                          placeholder="e.g., Dangote 42.5N 50kg Bag"
                          className="w-full border rounded px-3 py-1.5 text-sm bg-white"
                        />
                      </div>

                      <div className="col-span-4 md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Quantity *
                        </label>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(idx, "quantity", parseFloat(e.target.value) || 0)
                          }
                          className="w-full border rounded px-3 py-1.5 text-sm bg-white"
                        />
                      </div>

                      <div className="col-span-4 md:col-span-3">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Unit *
                        </label>
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => handleItemChange(idx, "unit", e.target.value)}
                          placeholder="e.g., tons, bags"
                          className="w-full border rounded px-3 py-1.5 text-sm bg-white"
                        />
                      </div>

                      <div className="col-span-4 md:col-span-1 text-right">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            className="text-red-600 hover:text-red-800 text-xs font-bold p-1"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                )}

                <div className="pt-4 border-t flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-2.5 rounded shadow transition-colors disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting Request..." : "Submit Requisition to Officer"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Submissions History & Site Reception */}
        {activeTab === "history" && (
          <div className="bg-white rounded-b-lg rounded-tr-lg border p-6 shadow-sm">
            <h2 className="text-xl font-bold mb-6 text-slate-800 border-b pb-3">
              Submitted Purchase Orders
            </h2>

            {requisitions.length === 0 ? (
              <p className="text-slate-500 py-8 text-center">No requisitions submitted yet.</p>
            ) : (
              <div className="space-y-4">
                {requisitions.map((req) => {
                  const canConfirmDelivery =
                    req.approvalStatus === "APPROVED" &&
                    !req.isReceived &&
                    (req.status === "APPROVED" ||
                      req.status === "ORDERED" ||
                      req.status === "PARTLY_RECEIVED" ||
                      req.status === "ON_HOLD");

                  return (
                    <div
                      key={req.id}
                      className="border rounded-lg p-5 bg-white shadow-sm hover:border-slate-300 space-y-3"
                    >
                      <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-bold text-lg text-slate-900">{req.title}</h3>
                            {getStatusBadge(req.status)}
                            {req.isArchived && (
                              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-200 text-slate-700">
                                Archived
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Site: <span className="font-semibold text-slate-700">{req.site?.name}</span>
                            {req.stage ? ` • Stage: ${req.stage.name}` : ""} • Date:{" "}
                            {new Date(req.createdAt).toLocaleDateString()}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {req.status === "PENDING" && (
                            <button
                              onClick={() => handleDeleteRequisition(req.id)}
                              className="bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 text-xs font-semibold px-3 py-1.5 rounded transition-colors"
                            >
                              Delete Order
                            </button>
                          )}

                          {canConfirmDelivery && (
                            <>
                              <button
                                onClick={() => {
                                  setPartlyModalReq(req);
                                  setPartlyQuantities({});
                                }}
                                disabled={isSubmittingReception}
                                className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded shadow-sm transition-colors"
                              >
                                📦 Mark Partly Received
                              </button>
                              <button
                                onClick={() => handleConfirmReceived(req.id)}
                                disabled={isSubmittingReception}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded shadow-sm transition-colors"
                              >
                                ✓ Received Completely
                              </button>
                            </>
                          )}

                          {req.approvalStatus === "APPROVED" && (
                            <button
                              onClick={() => {
                                setIssueModalReq(req);
                                setIssueText(req.issueReport || "");
                              }}
                              className="bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded shadow-sm transition-colors"
                            >
                              ⚠ File Complaint
                            </button>
                          )}
                        </div>
                      </div>

                      {(req.approvalStatus === "APPROVED" ||
                        ["APPROVED", "ORDERED", "RECEIVED"].includes(req.status)) &&
                        req.engineerChangeNotice && (
                          <div className="bg-blue-50 border border-blue-200 text-blue-900 p-3 rounded text-xs">
                            <strong>PO Update Notice:</strong> {req.engineerChangeNotice}
                          </div>
                        )}

                      {req.rejectionReason && (
                        <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded text-xs">
                          <strong>Admin Rejection Reason:</strong> {req.rejectionReason}
                        </div>
                      )}

                      {req.issueReport && (
                        <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded text-xs">
                          <strong>Reported Delivery Issue:</strong> {req.issueReport}
                        </div>
                      )}

                      <div className="bg-slate-50 p-3 rounded text-xs text-slate-700">
                        <strong>Purpose of Use:</strong> {req.purposeOfUse}
                      </div>

                      {/* Material items preview */}
                      <table className="w-full text-xs text-left border-t pt-2">
                        <thead>
                          <tr className="text-slate-500 uppercase">
                            <th className="py-1">Material</th>
                            <th className="py-1">Category</th>
                            <th className="py-1">Quantity</th>
                            <th className="py-1">Received</th>
                            <th className="py-1">Unit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {req.items?.map((item: any) => (
                            <tr key={item.id}>
                              <td className="py-1.5 font-medium">{item.description}</td>
                              <td className="py-1.5">{item.category?.name || "General"}</td>
                              <td className="py-1.5">{item.quantity}</td>
                              <td className="py-1.5 text-teal-700 font-medium">
                                {item.receivedQuantity || 0} / {item.quantity}
                              </td>
                              <td className="py-1.5">{item.unit}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Complaints Tab */}
        {activeTab === "complaints" && (
          <div className="bg-white rounded-b-lg rounded-tr-lg border p-6 shadow-sm space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-800">Supplier &amp; Delivery Complaints</h2>
              <p className="text-xs text-slate-500 mt-1">
                Report missing pieces, damaged materials, or delivery discrepancies so the Procurement Officer and Higher Admin are notified.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!complaintReqId || !complaintText.trim()) return;
                setIsSubmittingReception(true);
                try {
                  await api.patch(`/procurement/requisitions/${complaintReqId}/receive`, {
                    isReceived: false,
                    issueReport: complaintText.trim(),
                  });
                  alert("Complaint submitted! Officer and Admin have been notified.");
                  setComplaintReqId("");
                  setComplaintText("");
                  fetchDashboardData();
                } catch (err: any) {
                  alert(err.message || "Failed to submit complaint.");
                } finally {
                  setIsSubmittingReception(false);
                }
              }}
              className="bg-slate-50 border rounded-lg p-4 space-y-3"
            >
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Select Approved / Delivered PO *
                </label>
                <select
                  required
                  value={complaintReqId}
                  onChange={(e) => setComplaintReqId(e.target.value)}
                  className="w-full border rounded-md p-2.5 text-sm bg-white"
                >
                  <option value="">-- Choose PO --</option>
                  {requisitions
                    .filter((r) => r.approvalStatus === "APPROVED")
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.site?.name})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Complaint Details (e.g., missing pieces, damaged items) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={complaintText}
                  onChange={(e) => setComplaintText(e.target.value)}
                  placeholder="Describe what is missing or wrong with the delivered materials..."
                  className="w-full border rounded-md p-2.5 text-sm bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingReception}
                className="bg-orange-600 hover:bg-orange-700 text-white px-5 py-2 rounded-md text-sm font-semibold disabled:opacity-50"
              >
                {isSubmittingReception ? "Submitting..." : "Submit Complaint"}
              </button>
            </form>

            <div className="space-y-3">
              <h3 className="text-sm font-bold uppercase text-slate-600">Filed Complaints</h3>
              {requisitions.filter((r) => r.issueReport).length === 0 ? (
                <p className="text-sm text-slate-500">No complaints filed yet.</p>
              ) : (
                requisitions
                  .filter((r) => r.issueReport)
                  .map((r) => (
                    <div key={r.id} className="border border-red-200 bg-red-50 rounded-lg p-4 text-sm space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-slate-900">{r.title}</span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-orange-100 text-orange-800">
                          {r.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">Site: {r.site?.name}</p>
                      <p className="text-red-800 pt-1">{r.issueReport}</p>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === "profile" && (
          <div className="bg-white rounded-b-lg rounded-tr-lg border p-6 shadow-sm max-w-lg space-y-4">
            <h2 className="text-xl font-bold text-slate-800">Your Profile</h2>
            <p className="text-xs text-slate-500">
              Your name appears on Purchase Orders you submit when printed.
            </p>
            <div className="text-sm text-slate-600">
              <strong>Email:</strong> {user?.email}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingProfile(true);
                try {
                  const updated = await api.patch("/auth/profile", { name: profileName });
                  useAuthStore.getState().updateUser({ name: updated.name });
                  alert("Profile name updated!");
                } catch (err: any) {
                  alert(err.message || "Failed to update profile.");
                } finally {
                  setIsSavingProfile(false);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-sm font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full border rounded-lg px-4 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingProfile}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {isSavingProfile ? "Saving..." : "Save Name"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}